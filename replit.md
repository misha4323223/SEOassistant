# SEO Tool — SEO Management Platform

## Overview

A professional SEO tool for website owners. Built as a full-stack React + Express monorepo.

## Features

- **Dashboard** — SEO health overview, score history chart, keyword stats
- **Page Audit** — Analyze any URL for SEO issues (meta tags, headings, content length, images, etc.)
- **Keywords** — Track keyword positions, volume, difficulty, improving/declining trends
- **Content Generator** — AI-powered SEO content generation (articles, meta tags, titles, descriptions) in Russian/English
- **Settings** — Site configuration (domain, name, target keywords)

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/seo-tool)
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: OpenAI via Replit AI Integrations (gpt-5.2)
- **HTML Parsing**: Cheerio (for page audits)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## DB Schema

- `site_config` — site configuration (domain, name, target keywords)
- `audit_results` — SEO audit results per URL
- `keywords` — tracked keywords with position history
- `generated_content` — AI-generated SEO content

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
