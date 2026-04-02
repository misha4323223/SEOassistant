import { Router, type IRouter } from "express";
import { db, generatedContentTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { GenerateContentBody, GetContentParams, DeleteContentParams, ListContentResponse, GetContentResponse } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

async function generateSeoContent(keyword: string, contentType: string, language: string) {
  const langName = language === "ru" ? "Russian" : "English";
  const langInstruction = language === "ru" ? "Пиши на русском языке." : "Write in English.";

  let prompt = "";
  let systemPrompt = `You are an expert SEO content writer. ${langInstruction} Write content optimized for search engines. Be concise and professional.`;

  switch (contentType) {
    case "article":
      prompt = `Write an SEO-optimized article about "${keyword}". 
Return JSON with these fields:
- title: article title (50-60 chars)
- content: full article text (500-800 words), structured with headers
- metaDescription: meta description (150-160 chars)
Only return valid JSON, no markdown.`;
      break;
    case "meta":
      prompt = `Write SEO meta tags for a page about "${keyword}".
Return JSON:
- title: page title (50-60 chars)
- content: suggested meta tags as HTML snippets
- metaDescription: meta description (150-160 chars)
Only return valid JSON, no markdown.`;
      break;
    case "title":
      prompt = `Generate 5 SEO-optimized title tag options for a page about "${keyword}".
Return JSON:
- title: best title option (50-60 chars)
- content: all 5 title options, one per line
- metaDescription: recommended meta description (150-160 chars)
Only return valid JSON, no markdown.`;
      break;
    case "description":
      prompt = `Write 3 meta description variants for a page about "${keyword}".
Return JSON:
- title: recommended page title (50-60 chars)
- content: 3 meta description variants, one per line
- metaDescription: best meta description (150-160 chars)
Only return valid JSON, no markdown.`;
      break;
    default:
      prompt = `Write SEO content for "${keyword}". Return JSON with title, content, metaDescription. Only return valid JSON.`;
  }

  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 8192,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: prompt },
    ],
  });

  const raw = response.choices[0]?.message?.content ?? "{}";
  const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

  try {
    const parsed = JSON.parse(cleaned);
    return {
      title: parsed.title || `SEO контент: ${keyword}`,
      content: parsed.content || "",
      metaDescription: parsed.metaDescription || "",
    };
  } catch {
    return {
      title: `SEO контент: ${keyword}`,
      content: raw,
      metaDescription: `Страница о ${keyword}`,
    };
  }
}

router.get("/content", async (_req, res): Promise<void> => {
  const content = await db.select().from(generatedContentTable).orderBy(desc(generatedContentTable.createdAt));
  res.json(ListContentResponse.parse(content));
});

router.post("/content", async (req, res): Promise<void> => {
  const parsed = GenerateContentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { keyword, contentType, language = "ru" } = parsed.data;
  const generated = await generateSeoContent(keyword, contentType, language);

  const [content] = await db
    .insert(generatedContentTable)
    .values({
      keyword,
      contentType,
      language,
      ...generated,
    })
    .returning();

  res.status(201).json(GetContentResponse.parse(content));
});

router.get("/content/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetContentParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [content] = await db.select().from(generatedContentTable).where(eq(generatedContentTable.id, params.data.id));
  if (!content) {
    res.status(404).json({ error: "Content not found" });
    return;
  }
  res.json(GetContentResponse.parse(content));
});

router.delete("/content/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteContentParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db.delete(generatedContentTable).where(eq(generatedContentTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Content not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
