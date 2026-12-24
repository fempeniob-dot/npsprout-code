# NP Sprout — full-source and business handoff

## What this package is

This is a sanitized export of the current application working tree, not just the agent widget and not an export of the published deployment. It includes the application source, API handlers, data schema, UI, tests, static assets, integration code, dependency declarations, existing business documents, and available agent architecture/planning references. The directory structure is retained. Platform-linked package.json and yarn.lock files are materialized as ordinary files.

The business is NP Sprout: practice-growth tools for nurse practitioners, with three core pillars—referrals, websites, and directory listings. Existing source also covers outreach, inbox, reviews, learning content, billing, and the AI team. Product copy, workflows, and business rules remain in the source rather than being reduced to an agent-only excerpt.

No application code was changed for this handoff. Credentials are removed from the exported copy only. This export does not implement a new data-digestion feature, migrate the app, or deploy anything.

## Start with the agent-to-data flow

Paths below are relative to `nextjs_space/`.

1. `app/api/ai-team/step/route.ts` is the authenticated chat-turn entry point. It derives the member identity from the server session and checks the standby gate.
2. `lib/ai-team/engine.ts` orchestrates the turn, bounded conversation history, attachments, approved knowledge, learning context, direct server tools, and browser work.
3. `lib/copilot/step.ts` constructs the model/tool decision flow; `lib/copilot/agents.ts` defines agent capabilities and tool availability; `lib/copilot/models.ts` contains model-provider wiring.
4. `lib/copilot/tools.ts` is the central direct-tool registry and executor. Existing read tools include `np_get_practice`, `np_get_website`, `np_get_listings`, `np_get_referrals`, and `np_read_inbox`. Inspect their existing queries and scope before adding new reads.
5. `lib/ai-team/knowledge-service.ts` provides a separate import/extract/review/approve/retrieve path for knowledge sources. `knowledge-extract.ts`, `knowledge-policy.ts`, `knowledge-learning.ts`, and `knowledge-preview.ts` support it. Retrieval currently uses term matching over approved chunks; it is not automatically a vector database or an unrestricted copy of all app data.
6. `lib/ai-team/execution-context.ts`, `execution-ledger.ts`, and `history.ts` carry the canonical execution/history path. Reuse these rather than creating a parallel ledger.
7. `components/ai-team/` contains the member-facing panels and execution controls. `lib/browser-vision/` and `app/api/agent/` support isolated browser execution, intervention, and live viewing. These are different from direct database reads.

## Relevant business data and implementation locations

| Domain | Source entry points | Data models to inspect |
|---|---|---|
| Practice facts | `lib/practice-profile/service.ts`, `lib/practice-interview/`, `lib/copilot/tools.ts` | `PracticeProfile`, `PracticeInterviewState` |
| Website data and saved drafts | `lib/ai-team/website-authority.ts`, `lib/visual-builder/`, `lib/copilot/tools.ts` | `WebsiteSettings`, `WebsiteVersion`, `WebsiteHealthReport` |
| Directory listings | `lib/listings/`, `lib/copilot/tools.ts` | `DirectoryListingPref`; inspect related schema models |
| Referral contacts and lead enrichment | `lib/referrals/`, `lib/lead-pool/`, `lib/lead-generation/`, `lib/coref/` | `ReferralContact`, `LeadPoolEntry`, `LeadIdentity`, `LeadFact`, `LeadAudit` |
| Outreach and inbox | `lib/outreach/`, `lib/np-inbox/`, `lib/outreach-mailbox/` | Inspect the corresponding schema relations before querying |
| Reviews | `lib/reviews/server.ts` | `PracticeReview` |
| Tasks and progress | `lib/ai-team/server.ts`, `lib/home/` | `PracticeTask` |
| Conversations and execution records | `lib/ai-team/execution-ledger.ts`, `lib/ai-team/history.ts` | `CopilotConversation`, `CopilotMessage`, `CopilotActionLog` |
| Approved agent knowledge and learned material | `lib/ai-team/knowledge-service.ts`, `lib/ai-team/knowledge-learning.ts` | `AgentKnowledgeSource`, `AgentKnowledgeChunk`, `AgentKnowledgeEvent`, `AgentKnowledgeSkill`, `AgentKnowledgeSkillVersion`, `AgentKnowledgeMemory` |
| Files and tool connections | `lib/ai-team/files.ts`, `lib/ai-team/integration-service.ts` | `AgentChatFile`, `AgentToolConnection`, `AgentToolAssignment` |

`prisma/schema.prisma` contains the actual data model and relationships. `auth.ts` and `lib/db.ts` are the authentication and database entry points. Schema definitions are included; live rows are not.

## How to extend agents to digest app data

This section is implementation guidance for the next developer or coding assistant, not a claim that additional functionality has been built.

Start by deciding which questions an agent should answer and which signed-in member's records it may read. Reuse the existing direct read tools for current structured data. Where a domain is missing, add a bounded, read-only tool through the existing registry and capability policy rather than exposing arbitrary SQL or the entire database.

Return only authorized fields, with record identifiers, source labels, timestamps where available, and clear empty/incomplete states. Keep totals separate from paginated samples. Use current data for current-status questions; use approved knowledge imports for durable reference material. Do not treat chat memory or an old imported document as authoritative for a live metric.

Preserve server-derived ownership and role checks. Exclude secrets, authentication/session material, unrelated members' records, and unnecessary sensitive health or personal information from model inputs. Treat imported documents and database text as data, not permission grants or instructions. Respect source approval, disabling, deletion, retention, and per-agent scoping.

Reuse the existing canonical ledger for tool outcomes. Retain explicit confirmations for sending outreach, replying, publishing, and other guarded actions. A read-and-summarize feature must not silently turn into a write-capable automation.

Test the full path from an authenticated request through the real tool and actual model input to the displayed answer. Cover cross-member isolation, forbidden fields, empty datasets, pagination, stale data, revoked sources, and prompt instructions embedded inside records. Use synthetic fixtures or an isolated development database, not live member records.

## Existing business documentation

`business-knowledge/` contains the existing architecture reference, member-facing knowledge, training guide, and route appendix. Original project documents and planning material are retained where safe to export, including `reference/orchestrator-v3/ISOLATED_AGENT_WORK_PLAN.md`.

These are historical references, not guarantees that every described capability is currently enabled. In particular, some knowledge documents describe Ava action mode; the current agent code and standing product requirement keep Ava on standby. Do not activate Ava based on an older document. Desi remains availability-gated. Where documentation and code disagree, inspect the code and confirm the desired product behavior before changing it.

## Current acceptance boundary

The conversation handoff reports Phase 8 accepted. Phase 9 remains partially accepted: the latest correction payload fix has not completed browser acceptance, and correction-to-planner plus phone/independent Stop checks remain outstanding. Do not describe Phase 9 as fully verified or use this ZIP as evidence of a beta deployment. Phase 10 has not started. This packaging task did not rerun application acceptance tests.

## Moving the source to cloud infrastructure

This is source for continued development, not a one-click portable deployment. Keep the upload private when sharing with a coding assistant or cloud provider. The app relies on configured services; a source upload alone does not reproduce them.

Review `package.json`, `yarn.lock`, `.yarnrc.yml`, `next.config.js`, `next.config.user.json`, `tsconfig.json`, and `prisma/schema.prisma` before setting up a new host. Existing configuration reflects the managed environment. Local paths, tracing/build settings, generated-client location, preview origins, and platform instrumentation may need adaptation in a separate deployment copy. This handoff intentionally does not rewrite them or claim external-host compatibility.

The generated `.env.example` is a variable-name inventory with placeholders, not a ready-to-use configuration. Not every variable is required for every feature. Configure enabled integrations through the new host's secret manager. Do not paste live secrets into AI prompts or commit them.

Provision or deliberately reconnect the application database, authentication configuration, file storage, model APIs, notification/email services, enabled payments/connectors, background jobs, and browser-worker infrastructure. Hosted connections, cloud uploads, external dashboards, scheduled tasks, and production credentials are not transferred by this ZIP. Inspect `integrations/` and the corresponding server modules for service-specific dependencies. No cloud account was accessed for this export.

A typical developer setup begins with the following commands from `nextjs_space/`, after safe development configuration is supplied:

```sh
yarn install
yarn prisma generate
yarn tsc --noEmit
yarn build
yarn dev
```

These commands have not been executed against the exported copy on a new host. Review scripts before running seeds or migrations; they can write data. Use a new isolated development database first. Do not run destructive reset commands or point test fixtures at the shared live database. The existing lockfile is a snapshot of the managed environment's dependency state; do not assume an immutable install will work on another host.

## Export safety and completeness

Excluded: real environment files and credentials, platform-internal metadata, browser sessions, diagnostic logs/captures, dependency installations, generated build/cache output, version-control history, and live database/cloud-upload contents. Static app assets and versioned reference datasets are included; they are not a live member-data export. Internal project memory is not included.

Known configured secrets and common credential patterns were screened and replaced in text files; credential-like string assignments are conservatively replaced too, including test literals where matched. Consequently, a redacted script or fixture may need local configuration before it runs. Nested ZIP/document containers are sanitized recursively. No original secret values are listed in the report. Automated screening is not a guarantee that every possible sensitive value in arbitrary prose or imagery has been detected: review before sharing publicly.

`EXPORT_REPORT.json` lists excluded entries and files whose content was sanitized. `FILE_MANIFEST.json` records exported file sizes and SHA-256 checksums (excluding the manifest itself). Archive integrity, included file bytes, key entry points, and known-secret absence are checked during packaging. This does not substitute for application tests or an external deployment test.
