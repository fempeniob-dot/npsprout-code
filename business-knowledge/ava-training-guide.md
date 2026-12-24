# How to train Ava with the knowledge base

## Assistant surfaces

1. **In-app Ava (members, signed in)** — the help bubble inside the app. She answers from support articles and Ava-enabled Knowledge Sources managed at Admin Hub → Support / Knowledge (/admin/knowledge). The member-facing `ava-knowledge-base.md` is written for her. The signed-in help chat also has a limited action mode; tasks such as website draft edits and preparing outreach email can be requested there, and sends require confirmation.
2. **Landing-page concierge (visitors, not signed in)** — the chat on the public site. Its knowledge is fixed text inside `lib/concierge-knowledge.ts`; it is separate from the uploaded knowledge sources.
3. **AI Workspace (/workspace)** — a separate team of task agents with its own per-agent knowledge area, activity, approvals and results. Members can teach an available agent a reusable procedure through review, text-only rehearsal and explicit save; this is distinct from Ava's Support Knowledge Sources. Browser research can present observed source excerpts, with incomplete sources clearly labeled; these observations are not independent fact-checks. Saved data-operation receipts are distinct from browser activity. Active browser tasks can accept text-only corrections after pending questions or approvals are resolved; corrections do not approve actions and leave the task paused. Do not assume an upload to Ava's sources automatically changes agent knowledge.
4. **NP Sprout Copilot for Chrome (/copilot/connect)** — a separate early-access browser extension connection and device-management surface, not the landing concierge or Ava knowledge source.

## Update Ava's sources

The refresh automation uses `scripts/sync-knowledge-base.ts` to publish three Markdown documents as Ava knowledge sources: `ava-knowledge-base.md`, `architecture-knowledge-base.md` and `appendix-routes.md`. The training guide and README are not uploaded by that loader. For a manual update outside the automation, use the Admin Hub flow below.

### Manual upload (5 minutes, no code)

1. Sign in as admin → Admin Hub → Knowledge (/admin/knowledge) → Sources.
2. Add a source of kind Text (or upload the .md file), name it "NP Sprout member knowledge base", and leave "Ava enabled" on.
3. The app automatically splits it into ~900-character chunks. For each member question Ava picks up to 4 matching chunks (max 2 per source) and answers from them, citing the source.
4. Ask Ava a few test questions in the Knowledge page's test box ("where do I change my domain?", "how many free directories do I get?", "how do I send a card?", "what does an incomplete research source mean?", "does opening a saved data result repeat the operation?", "does a task correction approve an action?").

## Clean-up recommended at the same time

- Disable the `n8n.io` web-crawl source (221 chunks). It is unrelated to NP Sprout and can steal chunk slots from real answers.
- Review the two PDF sources (app-diagnosis-report, chat_support_plan) — internal documents; disable them for Ava if they are not member-facing.
- Pricing mismatch: the live plan catalog has Free and Pro only, but several seeded help articles (and the landing concierge) still describe a Starter plan at $99/$49. Decide which is correct, then either update the articles at Admin Hub → Support or ask for the catalog to be changed. The knowledge base follows the live catalog and tells Ava how to handle Starter questions.

## Keeping it current

- When the code or release notes change, edit only affected sections in the knowledge-base documents and regenerate `appendix-routes.md` from the actual `app/` tree. The refresh automation then runs the loader to upsert the three Ava knowledge sources; use the manual Admin Hub upload only when working outside that automation.
- Keep the "Where to find it" line in every member-facing feature section — it is what lets Ava give click paths.
- The AI Workspace agent knowledge area is separate from Ava's Support Knowledge Sources; update it through its own workspace knowledge controls when required.
- Optional: the same member-facing content can be split into Guides articles (Admin Hub → Support) so members can also read it without asking.
