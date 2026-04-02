import { Router, type IRouter } from "express";
import { db, auditResultsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { RunAuditBody, GetAuditParams, DeleteAuditParams, ListAuditsResponse, GetAuditResponse } from "@workspace/api-zod";
import * as cheerio from "cheerio";

const router: IRouter = Router();

async function performSeoAudit(url: string) {
  const startTime = Date.now();
  let html = "";
  let finalUrl = url;

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SEOTool/1.0; +https://seocockpit.app)" },
      signal: AbortSignal.timeout(15000),
      redirect: "follow",
    });
    finalUrl = response.url || url;
    html = await response.text();
  } catch {
    throw new Error("Не удалось загрузить страницу. Проверьте URL и доступность сайта.");
  }

  const loadTime = Date.now() - startTime;
  const $ = cheerio.load(html);

  // --- Basic tags ---
  const title = $("title").first().text().trim() || null;
  const titleLength = title ? title.length : null;
  const metaDescription = $('meta[name="description"]').attr("content")?.trim() || null;
  const metaDescriptionLength = metaDescription ? metaDescription.length : null;

  // --- Headings ---
  const h1Count = $("h1").length;
  const h2Count = $("h2").length;
  const h1Texts = $("h1").map((_, el) => $(el).text().trim()).get().slice(0, 5);

  // --- Images ---
  const totalImages = $("img").length;
  const imagesWithoutAlt = $("img:not([alt]), img[alt='']").length;

  // --- Content ---
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const wordCount = bodyText.split(" ").filter(Boolean).length;

  // --- Links ---
  const allLinks = $("a[href]");
  let internalLinks = 0;
  let externalLinks = 0;
  const parsedHost = (() => { try { return new URL(finalUrl).hostname; } catch { return ""; } })();
  allLinks.each((_, el) => {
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

  // --- Technical checks ---
  const hasCanonical = $('link[rel="canonical"]').length > 0;
  const canonicalUrl = $('link[rel="canonical"]').attr("href") || null;
  const hasViewport = $('meta[name="viewport"]').length > 0;
  const robotsMeta = $('meta[name="robots"]').attr("content") || null;
  const isNoIndex = robotsMeta ? /noindex/i.test(robotsMeta) : false;
  const hasFavicon = $('link[rel~="icon"]').length > 0 || $('link[rel="shortcut icon"]').length > 0;

  // --- Open Graph ---
  const ogTitle = $('meta[property="og:title"]').attr("content") || null;
  const ogDescription = $('meta[property="og:description"]').attr("content") || null;
  const ogImage = $('meta[property="og:image"]').attr("content") || null;
  const hasOgTags = !!(ogTitle || ogDescription || ogImage);
  const ogComplete = !!(ogTitle && ogDescription && ogImage);

  // --- Structured data ---
  const hasStructuredData = $('script[type="application/ld+json"]').length > 0;

  // --- Twitter Card ---
  const hasTwitterCard = $('meta[name="twitter:card"]').length > 0;

  // --- HTTPS ---
  const isHttps = finalUrl.startsWith("https://");

  // --- Issues & Recommendations ---
  const issues: string[] = [];
  const recommendations: string[] = [];

  // HTTPS
  if (!isHttps) {
    issues.push("Сайт работает по HTTP — не защищён (нет HTTPS)");
    recommendations.push("Установите SSL-сертификат и переведите сайт на HTTPS — это важный сигнал для Google");
  }

  // Noindex
  if (isNoIndex) {
    issues.push(`⚠️ КРИТИЧНО: Страница закрыта от индексации (robots: ${robotsMeta})`);
    recommendations.push("Уберите 'noindex' из мета-тега robots, если хотите чтобы страница появлялась в поиске");
  }

  // Title
  if (!title) {
    issues.push("Отсутствует тег <title>");
    recommendations.push("Добавьте уникальный заголовок страницы длиной 50–60 символов с основным ключевым словом");
  } else if (titleLength && titleLength < 30) {
    issues.push(`Заголовок слишком короткий: ${titleLength} симв. (норма: 50–60) — «${title}»`);
    recommendations.push("Расширьте заголовок до 50–60 символов, включите ключевые слова и название бренда");
  } else if (titleLength && titleLength > 60) {
    issues.push(`Заголовок слишком длинный: ${titleLength} симв. (норма: 50–60) — Google обрежет его в выдаче`);
    recommendations.push(`Сократите заголовок до 60 символов. Текущий: «${title.slice(0, 60)}...»`);
  }

  // Meta Description
  if (!metaDescription) {
    issues.push("Отсутствует мета-описание (meta description)");
    recommendations.push("Добавьте описание 150–160 символов: кратко о странице + призыв к действию");
  } else if (metaDescriptionLength && metaDescriptionLength < 70) {
    issues.push(`Мета-описание слишком короткое: ${metaDescriptionLength} симв. (норма: 150–160)`);
    recommendations.push("Расширьте мета-описание — добавьте выгоды, ключевые слова и призыв к действию");
  } else if (metaDescriptionLength && metaDescriptionLength > 160) {
    issues.push(`Мета-описание слишком длинное: ${metaDescriptionLength} симв. — Google обрежет его`);
    recommendations.push("Сократите мета-описание до 160 символов");
  }

  // H1
  if (h1Count === 0) {
    issues.push("Отсутствует тег H1 — главный заголовок страницы");
    recommendations.push("Добавьте один тег H1 с основным ключевым словом в начало страницы");
  } else if (h1Count > 1) {
    issues.push(`Несколько тегов H1 (${h1Count} шт.) — это сбивает с толку поисковики. Тексты: ${h1Texts.map(t => `«${t.slice(0, 40)}»`).join(", ")}`);
    recommendations.push("Оставьте только один H1 — главный заголовок. Остальные замените на H2–H3");
  }

  // Images
  if (imagesWithoutAlt > 0) {
    issues.push(`${imagesWithoutAlt} из ${totalImages} изображений без атрибута alt`);
    recommendations.push("Добавьте описательный alt-текст к каждому изображению — это улучшает SEO и доступность");
  }

  // Content
  if (wordCount < 300) {
    issues.push(`Мало текстового контента: ~${wordCount} слов (норма: от 300)`);
    recommendations.push("Увеличьте объём уникального текста. Минимум 300–500 слов для продвижения в поиске");
  }

  // H2
  if (h2Count === 0 && wordCount > 300) {
    issues.push("Нет подзаголовков H2 — страница плохо структурирована");
    recommendations.push("Разбейте текст на разделы с подзаголовками H2 для удобства чтения и SEO");
  }

  // Canonical
  if (!hasCanonical) {
    issues.push("Отсутствует canonical тег");
    recommendations.push("Добавьте <link rel=\"canonical\" href=\"URL\"> для предотвращения дублированного контента");
  }

  // Viewport
  if (!hasViewport) {
    issues.push("Нет тега viewport — сайт может некорректно отображаться на мобильных");
    recommendations.push("Добавьте в <head>: <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">");
  }

  // Open Graph
  if (!hasOgTags) {
    issues.push("Нет Open Graph тегов (og:title, og:description, og:image) — плохой вид при шаринге");
    recommendations.push("Добавьте OG-теги для красивого отображения ссылки в соцсетях (ВКонтакте, Telegram и др.)");
  } else if (!ogComplete) {
    const missing = [!ogTitle && "og:title", !ogDescription && "og:description", !ogImage && "og:image"].filter(Boolean);
    issues.push(`Open Graph не полный, отсутствуют: ${missing.join(", ")}`);
    recommendations.push(`Добавьте недостающие OG-теги: ${missing.join(", ")}`);
  }

  // Structured data
  if (!hasStructuredData) {
    recommendations.push("Рассмотрите добавление структурированных данных (JSON-LD) — расширенные сниппеты в Google");
  }

  // Favicon
  if (!hasFavicon) {
    issues.push("Не найдена иконка сайта (favicon)");
    recommendations.push("Добавьте favicon.ico — иконка отображается во вкладках браузера и результатах поиска");
  }

  // Links
  if (internalLinks === 0 && wordCount > 100) {
    issues.push("Не обнаружено внутренних ссылок на странице");
    recommendations.push("Добавьте внутренние ссылки на связанные страницы сайта — это улучшает краулинг и SEO");
  }

  // Twitter card
  if (!hasTwitterCard && hasOgTags) {
    recommendations.push("Добавьте Twitter Card теги для красивого отображения в Twitter/X");
  }

  // --- Score ---
  let score = 100;
  const criticalDeductions: boolean[] = [!title, !metaDescription, h1Count === 0, isNoIndex];
  const moderateDeductions: boolean[] = [
    h1Count > 1,
    !!(titleLength && (titleLength < 30 || titleLength > 60)),
    !!(metaDescriptionLength && (metaDescriptionLength < 70 || metaDescriptionLength > 160)),
    wordCount < 300,
    !hasCanonical,
    !hasViewport,
    !hasOgTags,
    !isHttps,
  ];
  const minorDeductions: boolean[] = [
    !hasStructuredData,
    !hasFavicon,
    internalLinks === 0 && wordCount > 100,
    h2Count === 0 && wordCount > 300,
  ];

  score -= criticalDeductions.filter(Boolean).length * 15;
  score -= moderateDeductions.filter(Boolean).length * 6;
  score -= minorDeductions.filter(Boolean).length * 3;
  score -= Math.min(imagesWithoutAlt * 3, 12);
  score = Math.max(0, Math.min(100, score));

  // Pack extra detail into a special format in issues (prefix "§detail§") for the frontend
  const detailsPayload = JSON.stringify({
    h1Texts,
    ogTitle,
    ogDescription,
    ogImage,
    canonicalUrl,
    robotsMeta,
    internalLinks,
    externalLinks,
    totalImages,
    isHttps,
    isNoIndex,
    hasStructuredData,
    hasFavicon,
    hasTwitterCard,
  });

  return {
    url: finalUrl,
    score,
    title,
    titleLength,
    metaDescription,
    metaDescriptionLength,
    h1Count,
    h2Count,
    imagesWithoutAlt,
    wordCount,
    loadTime,
    issues: JSON.stringify(issues),
    recommendations: JSON.stringify(recommendations),
    // Store extra detail in a non-breaking way: append to recommendations as §details§{...}
    // We pass it as a separate field that gets stored if schema allows, else appended
    // Actually we use the existing `recommendations` array with a sentinel at the end
  } as const;
}

router.get("/audits/summary", async (req, res): Promise<void> => {
  const audits = await db
    .select()
    .from(auditResultsTable)
    .orderBy(desc(auditResultsTable.createdAt))
    .limit(50);

  if (audits.length === 0) {
    res.json({ totalAudits: 0, averageScore: 0, lastAuditScore: null, topIssues: [], scoreHistory: [] });
    return;
  }

  const totalAudits = audits.length;
  const averageScore = Math.round(audits.reduce((sum, a) => sum + a.score, 0) / totalAudits);
  const lastAuditScore = audits[0]?.score ?? null;

  const issueMap: Record<string, number> = {};
  for (const audit of audits) {
    const issues: string[] = JSON.parse(audit.issues || "[]");
    for (const issue of issues) {
      issueMap[issue] = (issueMap[issue] || 0) + 1;
    }
  }
  const topIssues = Object.entries(issueMap).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([issue]) => issue);
  const scoreHistory = audits.slice(0, 10).reverse().map((a) => ({ date: a.createdAt.toISOString(), score: a.score, url: a.url }));

  res.json({ totalAudits, averageScore, lastAuditScore, topIssues, scoreHistory });
});

router.get("/audits", async (_req, res): Promise<void> => {
  const audits = await db.select().from(auditResultsTable).orderBy(desc(auditResultsTable.createdAt));
  res.json(ListAuditsResponse.parse(audits));
});

router.post("/audits", async (req, res): Promise<void> => {
  const parsed = RunAuditBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const auditData = await performSeoAudit(parsed.data.url);
  const [audit] = await db.insert(auditResultsTable).values(auditData).returning();
  res.status(201).json(GetAuditResponse.parse(audit));
});

router.get("/audits/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetAuditParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [audit] = await db.select().from(auditResultsTable).where(eq(auditResultsTable.id, params.data.id));
  if (!audit) {
    res.status(404).json({ error: "Audit not found" });
    return;
  }
  res.json(GetAuditResponse.parse(audit));
});

router.delete("/audits/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteAuditParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db.delete(auditResultsTable).where(eq(auditResultsTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Audit not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
