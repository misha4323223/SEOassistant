import { Router, type IRouter } from "express";
import { db, seoPagesTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

router.get("/pages", async (req, res) => {
  const pages = await db.select().from(seoPagesTable).orderBy(desc(seoPagesTable.updatedAt));
  res.json(pages);
});

router.post("/pages", async (req, res) => {
  const { pagePath, pageName } = req.body;
  if (!pagePath || !pageName) {
    return res.status(400).json({ error: "pagePath и pageName обязательны" });
  }
  const path = pagePath.startsWith("/") ? pagePath : `/${pagePath}`;
  const [page] = await db.insert(seoPagesTable).values({ pagePath: path, pageName }).returning();
  res.status(201).json(page);
});

router.put("/pages/:id", async (req, res) => {
  const id = Number(req.params["id"]);
  const { title, metaDescription, h1, ogTitle, ogDescription, canonical, jsonLd, status, pageName } = req.body;
  const [updated] = await db
    .update(seoPagesTable)
    .set({ title, metaDescription, h1, ogTitle, ogDescription, canonical, jsonLd, status, pageName })
    .where(eq(seoPagesTable.id, id))
    .returning();
  if (!updated) return res.status(404).json({ error: "Страница не найдена" });
  res.json(updated);
});

router.delete("/pages/:id", async (req, res) => {
  const id = Number(req.params["id"]);
  await db.delete(seoPagesTable).where(eq(seoPagesTable.id, id));
  res.status(204).send();
});

router.post("/pages/:id/generate", async (req, res) => {
  const id = Number(req.params["id"]);
  const [page] = await db.select().from(seoPagesTable).where(eq(seoPagesTable.id, id));
  if (!page) return res.status(404).json({ error: "Страница не найдена" });

  const { siteDomain = "booomerangs.ru", siteDescription = "Официальный магазин мерча Booomerangs / BMGBRAND" } = req.body;

  const prompt = `Ты SEO-специалист. Сгенерируй оптимальные SEO-теги для страницы сайта.

Сайт: ${siteDomain}
Описание сайта: ${siteDescription}
Страница: ${page.pageName} (путь: ${page.pagePath})

Требования:
- Title: 50-60 символов, включай бренд в конце через |
- Meta Description: 140-155 символов, призыв к действию, ключевые слова
- H1: короткий, чёткий, 1 строка, без бренда
- OG Title: как title но можно чуть длиннее
- OG Description: как meta description
- Canonical: полный URL (https://${siteDomain}${page.pagePath})
- JSON-LD: схема Organization или Product/ItemList в зависимости от типа страницы

Ответь строго в JSON без markdown:
{
  "title": "...",
  "metaDescription": "...",
  "h1": "...",
  "ogTitle": "...",
  "ogDescription": "...",
  "canonical": "...",
  "jsonLd": "..."
}`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.2",
      messages: [{ role: "user", content: prompt }],
      max_completion_tokens: 1500,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const generated = JSON.parse(cleaned);

    const [updated] = await db
      .update(seoPagesTable)
      .set({
        title: generated.title || page.title,
        metaDescription: generated.metaDescription || page.metaDescription,
        h1: generated.h1 || page.h1,
        ogTitle: generated.ogTitle || page.ogTitle,
        ogDescription: generated.ogDescription || page.ogDescription,
        canonical: generated.canonical || page.canonical,
        jsonLd: generated.jsonLd || page.jsonLd,
      })
      .where(eq(seoPagesTable.id, id))
      .returning();

    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: "Ошибка генерации AI" });
  }
});

router.get("/public/seo", async (req, res) => {
  const urlParam = req.query["url"] as string;
  if (!urlParam) return res.status(400).json({ error: "Параметр url обязателен" });

  const path = urlParam.startsWith("/") ? urlParam : `/${urlParam}`;

  const [page] = await db
    .select()
    .from(seoPagesTable)
    .where(eq(seoPagesTable.pagePath, path));

  if (!page || page.status !== "published") {
    return res.status(404).json({ error: "SEO-данные для этой страницы не найдены или не опубликованы" });
  }

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.json({
    title: page.title,
    metaDescription: page.metaDescription,
    h1: page.h1,
    ogTitle: page.ogTitle,
    ogDescription: page.ogDescription,
    canonical: page.canonical,
    jsonLd: page.jsonLd ? JSON.parse(page.jsonLd) : null,
  });
});

export default router;
