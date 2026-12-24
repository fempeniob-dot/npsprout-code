# NPSprout — QUALITY scores (this increment)

Scope scored: **Phase 0 + Foundation + 3 module shells on Demo mode, admin-only.** Live external-API paths are intentionally BLOCKED-EXTERNAL and scored accordingly (the spec's proof rule: criterion 2 reaches 10 only once real keys/approval exist).

| # | Criterion | Score | Note / proof |
|---|-----------|-------|--------------|
| 1 | Completeness | 6/10 | Foundation + Home + all 3 module dashboards built; wizard, listing-health, GBP posts, article wizard/editor, WP publish, reports still pending (see PARITY). |
| 2 | Real data | 4/10 | AI reply drafting + both compliance checks run against real services/logic. Google/Maps/WP are **BLOCKED-EXTERNAL** (no keys/OAuth verification) and served from Demo mode — correct per proof rule. |
| 3 | Compliance | 9/10 | Guardrail blocks all 10 risky review samples + passes safe ones; article checklist enforced; no patient data stored; "no tracking code" note shown. Proof: `scripts/npsprout-tests.ts` (24/24). Per-practice audit write-path pending. |
| 4 | Correctness | 7/10 | Rank math (delta, share-of-top-3, pin colour) unit-tested. KPI deltas computed from Demo source; live-source spot-checks blocked until APIs connect. |
| 5 | States | 8/10 | Console has loading (skeletons), error (retry), empty (filter states) and success. Per-screen empty-with-fix-action to expand with wizard. |
| 6 | Jobs | 3/10 | Integration/scan status modelled; queue + retry + rate-limit not wired this increment. |
| 7 | Permissions | 5/10 | Admin-only enforced in API (`requireAdmin`) and route layout. Per-practice Owner/Manager/Provider/Viewer RBAC reserved in schema, not yet enforced. |
| 8 | Owner UX | 8/10 | Plain-language labels, tooltips, mobile-responsive grids, accent-consistent, WCAG-minded. |
| 9 | Tests | 7/10 | Unit tests pass (guardrail + rank math). End-to-end per-module flow tests pending. |
| 10 | Performance | 8/10 | Single fetch, demo data, tables render instantly; map is lightweight CSS grid. Pagination/lazy-load to add with live data. |

**Proof artefacts:** `yarn tsx scripts/npsprout-tests.ts` → 24 passed, 0 failed. Console at `/admin/npsprout` (Home, GBP & Reviews, Local Rank, Content Studio, Compliance tabs).

**Not yet 10/10 — this is Phase 0/Foundation of a multi-phase build, delivered for review before the heavier live-API phases.**
