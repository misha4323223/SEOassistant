import { Router, type IRouter } from "express";
import { db, auditResultsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { RunAuditBody, GetAuditParams, DeleteAuditParams, ListAuditsResponse, GetAuditResponse } from "@workspace/api-zod";
import * as cheerio from "cheerio";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

interface TechnicalData {
  url: string;
  isHttps: boolean;
  title: string | null;
  titleLength: number | null;
  metaDescription: string | null;
  metaDescriptionLength: number | null;
  h1Count: number;
  h1Texts: string[];
  h2Count: number;
  wordCount: number;
  totalImages: number;
  imagesWithoutAlt: number;
  internalLinks: number;
  externalLinks: number;
  hasCanonical: boolean;
  canonicalUrl: string | null;
  hasViewport: boolean;
  robotsMeta: string | null;
  isNoIndex: boolean;
  hasFavicon: boolean;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  hasStructuredData: boolean;
  hasTwitterCard: boolean;
}

async function fetchAndParse(url: string): Promise<{ html: string; finalUrl: string; loadTime: number }> {
  const startTime = Date.now();
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; SEOTool/1.0)" },
    signal: AbortSignal.timeout(15000),
    redirect: "follow",
  });
  const html = await response.text();
  return { html, finalUrl: response.url || url, loadTime: Date.now() - startTime };
}

function extractTechnicalData(html: string, finalUrl: string): TechnicalData {
  const $ = cheerio.load(html);

  const title = $("title").first().text().trim() || null;
  const metaDescription = $('meta[name="description"]').attr("content")?.trim() || null;
  const h1Texts = $("h1").map((_, el) => $(el).text().trim()).get().slice(0, 5);
  const h2Count = $("h2").length;
  const totalImages = $("img").length;
  const imagesWithoutAlt = $("img:not([alt]), img[alt='']").length;
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const wordCount = bodyText.split(" ").filter(Boolean).length;

  let internalLinks = 0;
  let externalLinks = 0;
  const parsedHost = (() => { try { return new URL(finalUrl).hostname; } catch { return ""; } })();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    if (href.startsWith("http") || href.startsWith("//")) {
      try {
        const h = new URL(href.startsWith("//") ? `https:${href}` : href).hostname;
        if (h === parsedHost) internalLinks++;
        else externalLinks++;
      } catch { /* skip */ }
    } else if (href && !href.startsWith("#") && !href.startsWith("mailto:") && !href.startsWith("tel:")) {
      internalLinks++;
    }
  });

  return {
    url: finalUrl,
    isHttps: finalUrl.startsWith("https://"),
    title,
    titleLength: title ? title.length : null,
    metaDescription,
    metaDescriptionLength: metaDescription ? metaDescription.length : null,
    h1Count: h1Texts.length,
    h1Texts,
    h2Count,
    wordCount,
    totalImages,
    imagesWithoutAlt,
    internalLinks,
    externalLinks,
    hasCanonical: $('link[rel="canonical"]').length > 0,
    canonicalUrl: $('link[rel="canonical"]').attr("href") || null,
    hasViewport: $('meta[name="viewport"]').length > 0,
    robotsMeta: $('meta[name="robots"]').attr("content") || null,
    isNoIndex: /noindex/i.test($('meta[name="robots"]').attr("content") || ""),
    hasFavicon: $('link[rel~="icon"]').length > 0 || $('link[rel="shortcut icon"]').length > 0,
    ogTitle: $('meta[property="og:title"]').attr("content") || null,
    ogDescription: $('meta[property="og:description"]').attr("content") || null,
    ogImage: $('meta[property="og:image"]').attr("content") || null,
    hasStructuredData: $('script[type="application/ld+json"]').length > 0,
    hasTwitterCard: $('meta[name="twitter:card"]').length > 0,
  };
}

function computeScore(d: TechnicalData): number {
  let score = 100;
  const critical = [!d.title, !d.metaDescription, d.h1Count === 0, d.isNoIndex];
  const moderate = [
    d.h1Count > 1,
    !!(d.titleLength && (d.titleLength < 30 || d.titleLength > 60)),
    !!(d.metaDescriptionLength && (d.metaDescriptionLength < 70 || d.metaDescriptionLength > 160)),
    d.wordCount < 300,
    !d.hasCanonical,
    !d.hasViewport,
    !(d.ogTitle || d.ogDescription || d.ogImage),
    !d.isHttps,
  ];
  const minor = [
    !d.hasStructuredData,
    !d.hasFavicon,
    d.internalLinks === 0 && d.wordCount > 100,
    d.h2Count === 0 && d.wordCount > 300,
  ];
  score -= critical.filter(Boolean).length * 15;
  score -= moderate.filter(Boolean).length * 6;
  score -= minor.filter(Boolean).length * 3;
  score -= Math.min(d.imagesWithoutAlt * 3, 12);
  return Math.max(0, Math.min(100, score));
}

async function generateAIAnalysis(d: TechnicalData, score: number): Promise<{ issues: string[]; recommendations: string[] }> {
  const ogStatus = d.ogTitle && d.ogDescription && d.ogImage ? "полные" :
    (d.ogTitle || d.ogDescription ? "неполные" : "отсутствуют");

  const prompt = `Ты — профессиональный SEO-консультант с опытом продвижения в Яндексе и Google. 
Проанализируй результаты технического аудита сайта и дай развёрнутые объяснения на РУССКОМ языке.

URL: ${d.url}
SEO-балл: ${score}/100
HTTPS: ${d.isHttps ? "да" : "НЕТ — критично!"}
Закрыт от индексации (noindex): ${d.isNoIndex ? "ДА — КРИТИЧНО!" : "нет"}

ТЕГИ:
- Title: ${d.title ? `"${d.title}" (${d.titleLength} симв.)` : "ОТСУТСТВУЕТ"}
- Meta description: ${d.metaDescription ? `"${d.metaDescription}" (${d.metaDescriptionLength} симв.)` : "ОТСУТСТВУЕТ"}
- H1 (${d.h1Count} шт.): ${d.h1Texts.length ? d.h1Texts.map(t => `"${t}"`).join(", ") : "нет"}
- H2: ${d.h2Count} шт.

КОНТЕНТ:
- Слов на странице: ${d.wordCount}
- Изображений: ${d.totalImages} (${d.imagesWithoutAlt} без alt)
- Внутренних ссылок: ${d.internalLinks}, внешних: ${d.externalLinks}

ТЕХНИЧЕСКИЕ:
- Canonical тег: ${d.hasCanonical ? (d.canonicalUrl ? `есть (${d.canonicalUrl})` : "есть") : "отсутствует"}
- Viewport: ${d.hasViewport ? "есть" : "отсутствует"}
- Favicon: ${d.hasFavicon ? "есть" : "отсутствует"}
- Open Graph теги: ${ogStatus}${d.ogTitle ? ` | og:title: "${d.ogTitle}"` : ""}
- JSON-LD структурированные данные: ${d.hasStructuredData ? "есть" : "нет"}
- Twitter Card: ${d.hasTwitterCard ? "есть" : "нет"}
- Robots meta: ${d.robotsMeta || "не задан"}

Верни JSON строго в таком формате (без markdown, только JSON):
{
  "issues": [
    "Детальное описание проблемы 1 — объясни ЧТО не так, ПОЧЕМУ это мешает ранжированию в Яндексе и Google, какой конкретно вред наносит позициям",
    "..."
  ],
  "recommendations": [
    "🎯 ПРИОРИТЕТНЫЙ ПЛАН: [краткое резюме 2-3 предложения: что важнее всего исправить в первую очередь и почему, какой эффект это даст]",
    "Детальная рекомендация 1: объясни КАК именно исправить, дай конкретные шаги, примеры текста или кода где нужно, объясни ожидаемый эффект на позиции",
    "..."
  ]
}

Требования:
- Пиши на русском языке, профессионально но понятно
- Каждая проблема и рекомендация — минимум 2-3 предложения с конкретикой
- Если проблем нет по какому-то пункту — не упоминай его в issues
- Recommendations: первым пунктом всегда пиши приоритетный план, затем рекомендации по каждой найденной проблеме
- Учитывай специфику Яндекса (важен ИКС, Яндекс.Вебмастер) и Google (Core Web Vitals, E-E-A-T)
- Давай практические советы которые реально помогут выйти в топ`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 4096,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content || "{}";
    const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed.issues) && parsed.issues.length > 0) {
      return {
        issues: parsed.issues as string[],
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations as string[] : [],
      };
    }
    throw new Error("Empty AI response");
  } catch (e) {
    console.error("[audit] AI analysis failed, using basic fallback:", e);
    return generateBasicAnalysis(d);
  }
}

function generateBasicAnalysis(d: TechnicalData): { issues: string[]; recommendations: string[] } {
  const issues: string[] = [];
  const recommendations: string[] = [];
  const isSpa = d.wordCount < 50 && d.h1Count === 0;

  if (isSpa) {
    issues.push(`⚠️ Сайт использует JavaScript-рендеринг (SPA/React/Vue). При сканировании обнаружено только ${d.wordCount} слов — это статическая «оболочка» страницы. Поисковые роботы Яндекса и Google могут испытывать трудности с индексацией такого сайта. Проверьте в Яндекс.Вебмастере и Google Search Console как именно выглядит кэшированная версия страницы.`);
    recommendations.push("🎯 ПРИОРИТЕТНЫЙ ПЛАН: Поскольку сайт использует JavaScript, основной контент не виден статическим сканерам. Убедитесь что включён Server-Side Rendering (SSR) или Static Site Generation (SSG). Проверьте рендеринг через Google Search Console → Проверка URL → Просмотр страницы.");
  }

  if (!d.isHttps) {
    issues.push("Сайт работает по незащищённому протоколу HTTP. Google с 2018 года использует HTTPS как фактор ранжирования — сайты без SSL получают пометку «Небезопасно» в браузере и теряют позиции. Немедленно установите SSL-сертификат (бесплатный Let's Encrypt доступен у большинства хостингов).");
    recommendations.push("Установите SSL-сертификат через панель управления хостингом. После установки настройте 301-редирект с http:// на https://. Обновите все внутренние ссылки и укажите HTTPS-адрес в Яндекс.Вебмастере и Google Search Console.");
  }

  if (d.isNoIndex) {
    issues.push(`КРИТИЧНО: Страница закрыта от индексации тегом robots="${d.robotsMeta}". Это означает что поисковики НЕ будут показывать её в результатах поиска. Скорее всего это случайность или ошибка в настройках.`);
    recommendations.push("Немедленно уберите 'noindex' из мета-тега robots в коде страницы. Найдите в <head> тег <meta name=\"robots\" content=\"noindex\"> и удалите его или замените на <meta name=\"robots\" content=\"index, follow\">. После исправления запросите переобход в Яндекс.Вебмастере.");
  }

  if (!d.title) {
    issues.push("Отсутствует тег <title> — это один из самых важных SEO-факторов. Title отображается как заголовок в результатах поиска и напрямую влияет на кликабельность (CTR) и ранжирование. Без него поисковик сам придумает заголовок — обычно некачественный.");
    recommendations.push("Добавьте в <head> страницы уникальный тег <title>. Формула: Ключевое слово + Описание + Бренд. Длина: 50–60 символов. Пример: <title>Купить мерч Гудтаймс — официальный магазин | Booomerangs</title>");
  } else if (d.titleLength && d.titleLength > 60) {
    issues.push(`Title слишком длинный: ${d.titleLength} символов (норма 50–60). Google и Яндекс обрежут его в выдаче после 60 символов, и пользователь увидит неполный заголовок — это снижает CTR. Текущий текст: "${d.title}"`);
    recommendations.push(`Сократите title до 60 символов. Оставьте самое важное: ключевое слово и уникальное торговое предложение. Уберите лишние слова и повторы.`);
  } else if (d.titleLength && d.titleLength < 30) {
    issues.push(`Title слишком короткий: ${d.titleLength} символов (норма 50–60). Короткий заголовок не даёт поисковику достаточно информации о странице и недоиспользует доступное пространство. Текущий: "${d.title}"`);
    recommendations.push("Расширьте title до 50–60 символов: добавьте ключевые слова, город, уникальное преимущество или название бренда.");
  }

  if (!d.metaDescription) {
    issues.push("Отсутствует meta description. Это описание показывается под заголовком в поисковой выдаче — прямо влияет на кликабельность. Без него Google/Яндекс возьмут случайный текст со страницы, что выглядит непрофессионально и снижает CTR на 5–30%.");
    recommendations.push("Добавьте <meta name=\"description\" content=\"...\"> в <head>. Длина: 150–160 символов. Включите ключевое слово, уникальное предложение и призыв к действию. Пример: «Официальный магазин мерча Гудтаймс, Молодость внутри, Драгни. Широкий выбор, быстрая доставка по России. Заказывайте сейчас!»");
  } else if (d.metaDescriptionLength && d.metaDescriptionLength > 160) {
    issues.push(`Meta description слишком длинный: ${d.metaDescriptionLength} символов (норма до 160). Поисковик обрежет его, и пользователь увидит текст с многоточием — это выглядит небрежно.`);
    recommendations.push("Сократите мета-описание до 155–160 символов. Оставьте самую важную информацию и призыв к действию в начале текста.");
  }

  if (d.h1Count === 0 && !isSpa) {
    issues.push("Отсутствует тег H1 — главный заголовок страницы. H1 сообщает поисковику о чём эта страница. Без него алгоритм хуже понимает тематику и релевантность страницы запросам пользователей.");
    recommendations.push("Добавьте один тег H1 с основным ключевым словом в начало основного контента страницы. H1 должен быть один и содержать главный запрос, по которому продвигается страница.");
  } else if (d.h1Count > 1) {
    issues.push(`На странице ${d.h1Count} тега H1 — это нарушение структуры. Поисковик не может определить главный заголовок, что размывает семантику страницы.`);
    recommendations.push("Оставьте только один H1 с главным ключевым словом. Все остальные заголовки переделайте в H2 или H3.");
  }

  if (d.wordCount < 300 && !isSpa) {
    issues.push(`Мало текстового контента: ~${d.wordCount} слов. Google и Яндекс считают страницы с менее чем 300 словами «тонким контентом» (thin content) и понижают их в выдаче. Конкуренты с более подробными страницами будут выше.`);
    recommendations.push("Увеличьте объём полезного текстового контента до 500–1000 слов. Добавьте описания товаров/услуг, FAQ, преимущества, отзывы. Текст должен отвечать на вопросы пользователей, а не быть набором ключевых слов.");
  }

  if (d.imagesWithoutAlt > 0) {
    issues.push(`${d.imagesWithoutAlt} из ${d.totalImages} изображений не имеют атрибута alt. Alt-текст — это описание картинки для поисковика. Без него изображения не участвуют в поиске по картинкам и ухудшают доступность сайта.`);
    recommendations.push(`Добавьте атрибут alt к каждому изображению. Описывайте что на картинке, включайте ключевые слова где уместно. Пример: alt="мерч Гудтаймс — худи белое с принтом". Избегайте alt="image1.jpg" или пустых alt.`);
  }

  if (!d.hasCanonical) {
    issues.push("Нет canonical тега. Без него поисковик может посчитать несколько версий страницы (с www, без www, с разными параметрами URL) дублями и размыть «вес» между ними. Это особенно критично для интернет-магазинов с фильтрами.");
    recommendations.push("Добавьте в <head>: <link rel=\"canonical\" href=\"https://ваш-домен.ru/текущая-страница/\">. URL должен быть абсолютным и указывать на предпочтительную версию страницы.");
  }

  if (!d.hasViewport) {
    issues.push("Нет мета-тега viewport. Без него страница некорректно отображается на мобильных устройствах. Google использует Mobile-First индексирование — сначала сканирует мобильную версию. Сайт без viewport получит штраф в мобильной выдаче.");
    recommendations.push("Добавьте в <head>: <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">. Это обязательный тег для любого современного сайта.");
  }

  if (!(d.ogTitle || d.ogDescription || d.ogImage)) {
    issues.push("Отсутствуют Open Graph теги (og:title, og:description, og:image). Когда ссылкой на ваш сайт делятся в ВКонтакте, Telegram, WhatsApp — она отображается без картинки и с некрасивым описанием. Это снижает переходы из социальных сетей.");
    recommendations.push("Добавьте в <head> Open Graph теги:\n<meta property=\"og:title\" content=\"Заголовок страницы\">\n<meta property=\"og:description\" content=\"Описание 150-160 символов\">\n<meta property=\"og:image\" content=\"https://сайт.ru/картинка.jpg\">\n<meta property=\"og:url\" content=\"https://сайт.ru/страница\">");
  }

  if (!d.hasStructuredData) {
    recommendations.push("Добавьте структурированные данные JSON-LD для расширенных сниппетов в поиске. Для магазина используйте схему Product, Organization, BreadcrumbList. Это позволяет показывать рейтинги, цены и хлебные крошки прямо в результатах Яндекса и Google.");
  }

  if (d.internalLinks === 0 && d.wordCount > 100 && !isSpa) {
    issues.push("Нет внутренних ссылок на страницу или со страницы. Внутренняя перелинковка помогает поисковому роботу обходить сайт и передаёт «вес» между страницами. Изолированные страницы хуже индексируются.");
    recommendations.push("Добавьте ссылки на 3–5 связанных страниц вашего сайта. Используйте естественные анкоры с ключевыми словами. Также убедитесь что на эту страницу ведут ссылки с других разделов сайта.");
  }

  if (recommendations.length === 0) {
    recommendations.push("🎯 ПРИОРИТЕТНЫЙ ПЛАН: Исправьте найденные проблемы в порядке убывания важности: сначала HTTPS и noindex, затем title и description, потом H1 и контент. После каждого исправления дайте 2–4 недели для переиндексации.");
  }

  return { issues, recommendations };
}

async function performSeoAudit(url: string) {
  const { html, finalUrl, loadTime } = await fetchAndParse(url);
  const d = extractTechnicalData(html, finalUrl);
  const score = computeScore(d);
  const { issues, recommendations } = await generateAIAnalysis(d, score);

  return {
    url: d.url,
    score,
    title: d.title,
    titleLength: d.titleLength,
    metaDescription: d.metaDescription,
    metaDescriptionLength: d.metaDescriptionLength,
    h1Count: d.h1Count,
    h2Count: d.h2Count,
    imagesWithoutAlt: d.imagesWithoutAlt,
    wordCount: d.wordCount,
    loadTime,
    issues: JSON.stringify(issues),
    recommendations: JSON.stringify(recommendations),
  };
}

// ── Routes ──────────────────────────────────────────────────────────────────

router.get("/audits/summary", async (_req, res): Promise<void> => {
  const audits = await db.select().from(auditResultsTable).orderBy(desc(auditResultsTable.createdAt)).limit(50);
  if (audits.length === 0) {
    res.json({ totalAudits: 0, averageScore: 0, lastAuditScore: null, topIssues: [], scoreHistory: [] });
    return;
  }
  const totalAudits = audits.length;
  const averageScore = Math.round(audits.reduce((s, a) => s + a.score, 0) / totalAudits);
  const lastAuditScore = audits[0]?.score ?? null;
  const issueMap: Record<string, number> = {};
  for (const audit of audits) {
    for (const issue of JSON.parse(audit.issues || "[]") as string[]) {
      // Use first ~80 chars as key to group similar issues
      const key = issue.slice(0, 80);
      issueMap[key] = (issueMap[key] || 0) + 1;
    }
  }
  const topIssues = Object.entries(issueMap).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k + (k.length === 80 ? "…" : ""));
  const scoreHistory = audits.slice(0, 10).reverse().map(a => ({ date: a.createdAt.toISOString(), score: a.score, url: a.url }));
  res.json({ totalAudits, averageScore, lastAuditScore, topIssues, scoreHistory });
});

router.get("/audits", async (_req, res): Promise<void> => {
  const audits = await db.select().from(auditResultsTable).orderBy(desc(auditResultsTable.createdAt));
  res.json(ListAuditsResponse.parse(audits));
});

router.post("/audits", async (req, res): Promise<void> => {
  const parsed = RunAuditBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const auditData = await performSeoAudit(parsed.data.url);
  const [audit] = await db.insert(auditResultsTable).values(auditData).returning();
  res.status(201).json(GetAuditResponse.parse(audit));
});

router.get("/audits/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetAuditParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [audit] = await db.select().from(auditResultsTable).where(eq(auditResultsTable.id, params.data.id));
  if (!audit) { res.status(404).json({ error: "Audit not found" }); return; }
  res.json(GetAuditResponse.parse(audit));
});

router.delete("/audits/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteAuditParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [deleted] = await db.delete(auditResultsTable).where(eq(auditResultsTable.id, params.data.id)).returning();
  if (!deleted) { res.status(404).json({ error: "Audit not found" }); return; }
  res.sendStatus(204);
});

export default router;
