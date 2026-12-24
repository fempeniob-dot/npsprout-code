# NPSprout — PARITY checklist

Legend: [x] built (Demo mode + real logic where possible) · [~] scaffolded / partial · [ ] not started · **BLOCKED-EXTERNAL** needs an API key or Google approval.

This increment = **Phase 0 + Foundation + 3 module shells on Demo mode**, parked admin-only at `/admin/npsprout`. Live Google/DataForSEO/WordPress data is wired as adapters but BLOCKED-EXTERNAL until keys + OAuth verification exist.

## Phase 0 — Setup / foundation
- [x] F0-01 Admin-only mount inside Admin Hub (nav entry + `/admin/npsprout`, gated by admin layout + `requireAdmin`)
- [x] F0-02 Data model (additive Prisma): NpsPractice, NpsProvider, NpsKeyword, NpsReview, NpsReviewReply, NpsArticle, NpsIntegration, NpsAuditLog, NpsAiUsage
- [x] F0-03 Demo mode (Sample Family & Psychiatric NP Clinic, Tampa FL) seeding every screen
- [x] F0-04 Roles note — this module is Owner/Admin-only by placement; member RBAC (Owner/Manager/Provider/Viewer) [~] model fields reserved, not yet enforced per-practice
- [ ] F0-05 Google OAuth connect (Business Profile + Search Console) — **BLOCKED-EXTERNAL**
- [~] F0-06 Background jobs (queued→running→succeeded/failed + retry) — status model present; queue not wired this increment

## Foundation F1–F6
- [~] F1 Practice setup wizard (fields modelled; wizard UI not built this increment)
- [x] F2 Practice Profile (identity/contact/location/services shown in GBP tab from Demo)
- [x] F3 Keywords & service groups (modelled + shown in rank table)
- [~] F4 Scheduler (status model present; run-now/queue UI pending)
- [~] F5 Snapshot compare (this-period vs compare deltas shown on all KPIs; date pickers pending)
- [x] F6 Home "This week" (KPI row, 3 next actions, plain-English summary, integrations)

## Module 1 — GBP & Reviews
- [ ] M1-A Connection (OAuth, account/location pick, Place ID) — **BLOCKED-EXTERNAL**
- [x] M1-B Profile card
- [x] M1-C Performance dashboard (impressions, actions, search keywords + Track button) — Demo; live API BLOCKED-EXTERNAL
- [x] M1-D Reviews inbox (filters, KPIs, rating distribution, templates)
- [x] M1-D-AI AI reply draft (REAL LLM) + HIPAA guardrail enforced before Post
- [~] M1-E Listing health (field compare) — pending
- [~] M1-F GBP Posts — pending

## Module 2 — Local Rank Tracking
- [x] M2-A Keyword rank table (Maps/organic/3-pack/change + filter chips)
- [x] M2-B Geo-grid map (5×5 pins, colour scale, KPIs: ARP, share of top-3, %top10/20)
- [x] M2-B-COMP 3-pack competitor leaderboard + review gap
- [x] M2-C Plain-English insights with action buttons
- [ ] M2-DATA Live Maps SERP (DataForSEO/SerpApi) — **BLOCKED-EXTERNAL**

## Module 3 — Content Studio
- [x] M3-A GSC dashboard (KPIs, queries, pages) — Demo; live API BLOCKED-EXTERNAL
- [x] M3-B Content opportunities engine (striking-distance / low-CTR / gaps / seasonal)
- [~] M3-C Article creation wizard (opportunities → Create article buttons present; full wizard + TipTap editor pending)
- [x] M3-COMP Article compliance checklist (REAL logic: byline/disclaimer/citations/guarantee/testimonial/extra-review)
- [x] M3-E Articles list (status, SEO score, compliance, provider)
- [ ] M3-D WordPress connection + publish — **BLOCKED-EXTERNAL**

## Cross-cutting
- [x] HIPAA guardrail (review reply + article) with unit tests (24 assertions, 10 risky samples)
- [x] "No tracking code" compliance note surfaced in UI
- [x] Loading / empty / error / success states on the console
- [~] Audit log + AI usage/cost logging (models present; write-path pending for real practices)
- [ ] Monthly PDF report, alerts — Phase 5, pending
