import { Router, type IRouter } from "express";
import { db, auditResultsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { RunAuditBody, GetAuditParams, DeleteAuditParams, ListAuditsResponse, GetAuditResponse } from "@workspace/api-zod";
import * as cheerio from "cheerio";

const router: IRouter = Router();

async function performSeoAudit(url: string) {
  const startTime = Date.now();
  let html = "";
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SEOTool/1.0)" },
      signal: AbortSignal.timeout(15000),
    });
    html = await response.text();
  } catch {
    throw new Error("Failed to fetch the URL. Please check the URL and try again.");
  }
  const loadTime = Date.now() - startTime;
  const $ = cheerio.load(html);

  const title = $("title").first().text().trim() || null;
  const titleLength = title ? title.length : null;
  const metaDescription = $('meta[name="description"]').attr("content")?.trim() || null;
  const metaDescriptionLength = metaDescription ? metaDescription.length : null;
  const h1Count = $("h1").length;
  const h2Count = $("h2").length;
  const imagesWithoutAlt = $("img:not([alt]), img[alt='']").length;
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const wordCount = bodyText.split(" ").filter(Boolean).length;

  const issues: string[] = [];
  const recommendations: string[] = [];

  if (!title) {
    issues.push("Отсутствует тег <title>");
    recommendations.push("Добавьте уникальный заголовок страницы длиной 50-60 символов");
  } else if (titleLength && titleLength < 30) {
    issues.push("Заголовок страницы слишком короткий (менее 30 символов)");
    recommendations.push("Расширьте заголовок до 50-60 символов, включите ключевые слова");
  } else if (titleLength && titleLength > 60) {
    issues.push("Заголовок страницы слишком длинный (более 60 символов)");
    recommendations.push("Сократите заголовок до 50-60 символов");
  }

  if (!metaDescription) {
    issues.push("Отсутствует мета-описание");
    recommendations.push("Добавьте мета-описание длиной 150-160 символов с ключевыми словами");
  } else if (metaDescriptionLength && metaDescriptionLength < 70) {
    issues.push("Мета-описание слишком короткое");
    recommendations.push("Расширьте мета-описание до 150-160 символов");
  } else if (metaDescriptionLength && metaDescriptionLength > 160) {
    issues.push("Мета-описание слишком длинное (более 160 символов)");
    recommendations.push("Сократите мета-описание до 150-160 символов");
  }

  if (h1Count === 0) {
    issues.push("Отсутствует тег H1");
    recommendations.push("Добавьте один тег H1 с основным ключевым словом");
  } else if (h1Count > 1) {
    issues.push(`Обнаружено несколько тегов H1 (${h1Count})`);
    recommendations.push("Используйте только один тег H1 на странице");
  }

  if (imagesWithoutAlt > 0) {
    issues.push(`${imagesWithoutAlt} изображений без атрибута alt`);
    recommendations.push("Добавьте описательные alt-атрибуты ко всем изображениям");
  }

  if (wordCount < 300) {
    issues.push("Слишком мало текстового контента (менее 300 слов)");
    recommendations.push("Увеличьте объём контента до минимум 300-500 слов");
  }

  if (h2Count === 0 && wordCount > 300) {
    issues.push("Отсутствуют подзаголовки H2");
    recommendations.push("Структурируйте контент с помощью подзаголовков H2");
  }

  const hasCanonical = $('link[rel="canonical"]').length > 0;
  if (!hasCanonical) {
    issues.push("Отсутствует canonical тег");
    recommendations.push("Добавьте canonical тег для предотвращения дублированного контента");
  }

  const hasViewport = $('meta[name="viewport"]').length > 0;
  if (!hasViewport) {
    issues.push("Отсутствует viewport мета-тег (мобильная оптимизация)");
    recommendations.push("Добавьте тег viewport для корректного отображения на мобильных устройствах");
  }

  let score = 100;
  const criticalDeductions = [
    !title,
    !metaDescription,
    h1Count === 0,
  ];
  const moderateDeductions = [
    h1Count > 1,
    (titleLength && (titleLength < 30 || titleLength > 60)),
    (metaDescriptionLength && (metaDescriptionLength < 70 || metaDescriptionLength > 160)),
    wordCount < 300,
    !hasCanonical,
    !hasViewport,
  ];

  score -= criticalDeductions.filter(Boolean).length * 15;
  score -= moderateDeductions.filter(Boolean).length * 7;
  score -= Math.min(imagesWithoutAlt * 3, 15);
  score = Math.max(0, Math.min(100, score));

  return {
    url,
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
  };
}

router.get("/audits/summary", async (req, res): Promise<void> => {
  const audits = await db
    .select()
    .from(auditResultsTable)
    .orderBy(desc(auditResultsTable.createdAt))
    .limit(50);

  if (audits.length === 0) {
    res.json({
      totalAudits: 0,
      averageScore: 0,
      lastAuditScore: null,
      topIssues: [],
      scoreHistory: [],
    });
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
  const topIssues = Object.entries(issueMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([issue]) => issue);

  const scoreHistory = audits.slice(0, 10).reverse().map((a) => ({
    date: a.createdAt.toISOString(),
    score: a.score,
    url: a.url,
  }));

  res.json({ totalAudits, averageScore, lastAuditScore, topIssues, scoreHistory });
});

router.get("/audits", async (_req, res): Promise<void> => {
  const audits = await db
    .select()
    .from(auditResultsTable)
    .orderBy(desc(auditResultsTable.createdAt));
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
