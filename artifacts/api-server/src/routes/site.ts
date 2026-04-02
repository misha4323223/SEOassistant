import { Router, type IRouter } from "express";
import { db, siteConfigTable } from "@workspace/db";
import { SaveSiteConfigBody, GetSiteConfigResponse, SaveSiteConfigResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/site-config", async (req, res): Promise<void> => {
  const configs = await db.select().from(siteConfigTable).limit(1);
  if (configs.length === 0) {
    res.status(200).json({
      id: 0,
      domain: "",
      siteName: "",
      targetKeywords: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return;
  }
  res.json(GetSiteConfigResponse.parse(configs[0]));
});

router.post("/site-config", async (req, res): Promise<void> => {
  const parsed = SaveSiteConfigBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid site config body");
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const existing = await db.select().from(siteConfigTable).limit(1);
  if (existing.length > 0) {
    const [updated] = await db
      .update(siteConfigTable)
      .set({ ...parsed.data, updatedAt: new Date() })
      .returning();
    res.json(SaveSiteConfigResponse.parse(updated));
    return;
  }

  const [created] = await db.insert(siteConfigTable).values(parsed.data).returning();
  res.json(SaveSiteConfigResponse.parse(created));
});

export default router;
