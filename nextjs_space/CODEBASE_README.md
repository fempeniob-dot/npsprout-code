# NP Sprout — Codebase Export

Exported: 2026-12-21
Framework: Next.js 16 (App Router, Turbopack) · TypeScript · Prisma ORM · PostgreSQL

## What's included

- `app/` — all routes and API handlers
- `components/` — UI components (including `ai-team/knowledge-base.tsx`)
- `lib/` — business logic (including `ai-team/knowledge-service.ts`, `knowledge-learning.ts`, `integration-service.ts`)
- `prisma/schema.prisma` — full database schema
- `public/` — static assets and images
- `tests/` — test suites
- `scripts/`, `integrations/`, `hooks/`, `styles/`, `data/`, `fixtures/`
- Config files: `package.json`, `tsconfig.json`, `next.config.js`, `tailwind.config.*`, etc.
- `.env.example` — the environment variable template

## What's NOT included (deliberately)

- `node_modules/` — reinstall with `yarn install`
- `.next/`, `.build/` — build output, regenerated on build
- `.env` — **real secrets were excluded on purpose.** Copy `.env.example` to `.env` and fill in your own values.

## Setup

```bash
yarn install
cp .env.example .env      # then fill in DATABASE_URL, auth secrets, API keys
yarn prisma generate
yarn prisma db push       # or: yarn prisma migrate deploy
yarn dev                  # http://localhost:3000
```

## Production build

```bash
yarn build
yarn start
```

## Database

PostgreSQL. The schema in `prisma/schema.prisma` is the source of truth.
Note: `AgentKnowledgeSkill`, `AgentKnowledgeSkillVersion`, and `AgentKnowledgeMemory`
are the newest models (agent learning / skill lifecycle).

## Key environment variables

See `.env.example` for the complete list. The essentials:

- `DATABASE_URL` — PostgreSQL connection string
- Auth secrets (NextAuth / Auth.js)
- Any third-party API keys your deployment uses (email, payments, LLM)

## Notes

- `node_modules` in the original environment was a symlink to a shared install; it is not portable, so it was excluded.
- The `reference/` and `reference-materials/` folders contain handover documentation and design references, not application runtime code.
