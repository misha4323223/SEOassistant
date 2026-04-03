import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const siteConfigTable = pgTable("site_config", {
  id: serial("id").primaryKey(),
  domain: text("domain").notNull(),
  siteName: text("site_name").notNull(),
  targetKeywords: text("target_keywords"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertSiteConfigSchema = createInsertSchema(siteConfigTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSiteConfig = z.infer<typeof insertSiteConfigSchema>;
export type SiteConfig = typeof siteConfigTable.$inferSelect;

export const auditResultsTable = pgTable("audit_results", {
  id: serial("id").primaryKey(),
  url: text("url").notNull(),
  score: integer("score").notNull().default(0),
  title: text("title"),
  titleLength: integer("title_length"),
  metaDescription: text("meta_description"),
  metaDescriptionLength: integer("meta_description_length"),
  h1Count: integer("h1_count").notNull().default(0),
  h2Count: integer("h2_count").notNull().default(0),
  imagesWithoutAlt: integer("images_without_alt").notNull().default(0),
  wordCount: integer("word_count").notNull().default(0),
  loadTime: integer("load_time"),
  issues: text("issues").notNull().default("[]"),
  recommendations: text("recommendations").notNull().default("[]"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAuditResultSchema = createInsertSchema(auditResultsTable).omit({ id: true, createdAt: true });
export type InsertAuditResult = z.infer<typeof insertAuditResultSchema>;
export type AuditResult = typeof auditResultsTable.$inferSelect;

export const keywordsTable = pgTable("keywords", {
  id: serial("id").primaryKey(),
  keyword: text("keyword").notNull(),
  position: integer("position"),
  previousPosition: integer("previous_position"),
  searchVolume: integer("search_volume"),
  difficulty: integer("difficulty"),
  targetUrl: text("target_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertKeywordSchema = createInsertSchema(keywordsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertKeyword = z.infer<typeof insertKeywordSchema>;
export type Keyword = typeof keywordsTable.$inferSelect;

export const seoPagesTable = pgTable("seo_pages", {
  id: serial("id").primaryKey(),
  pagePath: text("page_path").notNull(),
  pageName: text("page_name").notNull(),
  title: text("title"),
  metaDescription: text("meta_description"),
  h1: text("h1"),
  ogTitle: text("og_title"),
  ogDescription: text("og_description"),
  canonical: text("canonical"),
  jsonLd: text("json_ld"),
  status: text("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertSeoPageSchema = createInsertSchema(seoPagesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSeoPage = z.infer<typeof insertSeoPageSchema>;
export type SeoPage = typeof seoPagesTable.$inferSelect;

export const generatedContentTable = pgTable("generated_content", {
  id: serial("id").primaryKey(),
  keyword: text("keyword").notNull(),
  contentType: text("content_type").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  metaDescription: text("meta_description").notNull(),
  language: text("language").notNull().default("ru"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertGeneratedContentSchema = createInsertSchema(generatedContentTable).omit({ id: true, createdAt: true });
export type InsertGeneratedContent = z.infer<typeof insertGeneratedContentSchema>;
export type GeneratedContent = typeof generatedContentTable.$inferSelect;
