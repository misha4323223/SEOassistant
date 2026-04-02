import { Router, type IRouter } from "express";
import { db, keywordsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import {
  CreateKeywordBody,
  UpdateKeywordBody,
  UpdateKeywordParams,
  DeleteKeywordParams,
  ListKeywordsResponse,
  UpdateKeywordResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/keywords/stats", async (_req, res): Promise<void> => {
  const keywords = await db.select().from(keywordsTable);
  const totalKeywords = keywords.length;
  const top10Count = keywords.filter((k) => k.position !== null && k.position <= 10).length;
  const top3Count = keywords.filter((k) => k.position !== null && k.position <= 3).length;
  const withPosition = keywords.filter((k) => k.position !== null);
  const averagePosition =
    withPosition.length > 0
      ? withPosition.reduce((sum, k) => sum + (k.position ?? 0), 0) / withPosition.length
      : null;
  const improvingCount = keywords.filter(
    (k) =>
      k.position !== null &&
      k.previousPosition !== null &&
      k.position < k.previousPosition
  ).length;
  const decliningCount = keywords.filter(
    (k) =>
      k.position !== null &&
      k.previousPosition !== null &&
      k.position > k.previousPosition
  ).length;

  res.json({ totalKeywords, top10Count, top3Count, averagePosition, improvingCount, decliningCount });
});

router.get("/keywords", async (_req, res): Promise<void> => {
  const keywords = await db.select().from(keywordsTable).orderBy(desc(keywordsTable.createdAt));
  res.json(ListKeywordsResponse.parse(keywords));
});

router.post("/keywords", async (req, res): Promise<void> => {
  const parsed = CreateKeywordBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [keyword] = await db.insert(keywordsTable).values(parsed.data).returning();
  res.status(201).json(keyword);
});

router.patch("/keywords/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateKeywordParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateKeywordBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [keyword] = await db
    .update(keywordsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(keywordsTable.id, params.data.id))
    .returning();
  if (!keyword) {
    res.status(404).json({ error: "Keyword not found" });
    return;
  }
  res.json(UpdateKeywordResponse.parse(keyword));
});

router.delete("/keywords/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteKeywordParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db.delete(keywordsTable).where(eq(keywordsTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Keyword not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
