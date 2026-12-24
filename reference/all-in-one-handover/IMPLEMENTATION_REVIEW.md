# All-in-one handover — implementation review gate

## Precedence and scope
00_READ_ME_FIRST governs. Browser visual refinement overrides older browser specifications. Max planning / Medium execution overrides older escalation guidance. The two detailed knowledge prompts govern training. Knowledge Base master §15 requires UI prototype approval before backend changes. This review stage does not claim completion of the complete handover.

## Audit / dependency map
| Area | Reuse | Missing work / boundary |
| --- | --- | --- |
| Workspace | existing agent registry, mascots, workspace tabs, chat deck, primitives, dialog | Agent-specific Knowledge Base UI added as an internal admin design preview. Existing task/chat mounts retained. |
| Computer use | computer-protocol, driver, chromium adapter, runtime and control authorization | Durable screenshots, delivery acknowledgement, persisted event linkage and full acceptance remain. |
| Screenshot presentation | publisher stage/action packets, state reducer, last-good-frame UI, pointer, dialogues, resizing | Do not rebuild existing presentation. Browser-local transport is not durable artifact storage. |
| Models | configured gateway credential, existing call sites in copilot/models, browser-vision/provider and team engine | Existing chat-completion selection is not a persistent Max/Medium phase lifecycle. Native tool block persistence and metering still needed. |
| Task records | member-owned CopilotConversation/Message/ActionLog, queues and approvals | Add phase/plan version checkpoints without duplicating conversation queues or replacing approval policy. |
| Knowledge | support source extraction, source/chunk provenance patterns, existing cloud helpers | Support knowledge and SiteBot are global/different scopes. Never expose them as private agent knowledge by reusing records without ownership. |
| Integration | existing owner/viewer connector architecture to be inspected for each provider during implementation | No credentials collected, MCP tools enabled, GitHub repo fetched or plugin executed during design review. |

## Provider compatibility evidence
A real native /v1/messages request using the app's configured credential returned HTTP 200 and OK for claude-opus-5-5 with output_config.effort=max, and separately medium. This verifies those two request shapes only. It does not verify signed-block replay, tool execution, end-to-end routing, phase metering or agent task completion. No changes to live model routing in this review stage.

## Reviewable UI / navigation
Workspace → Results → Knowledge Base tab (internal admin only during design review). Chat-header book button opens the current agent. Left agent rail selects isolated in-memory example records; existing agent names, roles and unavailable Desi gate retained. Responsive center content and train/source sidebar follow the supplied cleaner mockup. Three small metrics are explicitly illustrative. No supported-file-type catalogue.

Flows: source → review import; GitHub sample repository/branch/path → SKILL.md candidate review; tool catalogue → read/write permission selection → example assignment/revoke; skill → source/version/evaluation → example approve/disable/return to review. Search is agent-local. State selector includes empty, uploading, extracting, indexing, syncing, partial, failed, outdated, review, revoked and authentication-required. Examples never enter agent execution and are reset on reload.

## Proposed data / isolation contract (not yet implemented)
Tenant derived server-side from authenticated ownership, never trusted from request JSON. Every source, source revision, chunk, candidate, skill version, integration assignment and task-memory row carries owner/tenant plus agentId. Composite foreign keys or transactional ownership checks must prevent cross-scope joins. Explicit sharing is an auditable grant, not omitted filtering. Immutable source revisions include cloud_storage_path, source location, content hash, import version and extraction warnings. Only current approved evaluated skill versions are retrieval eligible.

Suggested records: AgentKnowledgeSource + SourceRevision + Chunk; AgentSkill + SkillVersion + Evaluation + Review; IntegrationConnection (credential reference only) + ToolSchemaVersion + AgentToolGrant + PlaybookVersion; TaskPhaseCheckpoint + TaskEvidence + LearningCandidate. Reuse existing conversation/task IDs. No schema changes performed yet.

## Proposed ingestion / permissions
Cloud-first uploads with size and type checks; archive expansion budgets and path validation; PDF/image vision and existing document extraction adapters; per-page/cell/path provenance and partial import reports. URL fetching needs SSRF and redirect revalidation. GitHub uses read-only repo authorization, allowlisted branch/path selection and pinned commits; SKILL.md proposes a candidate, never executes scripts. Discovery schemas are untrusted input. Server-side invocation resolves tenant, agent, approved schema version and active grant on every call. Revocation/schema mismatch disables dependent capability; consequential calls retain existing approvals. Credentials never become chunks, prompts or client payloads.

## Proposed API and event boundaries
Authenticated scope /api/ai-team/knowledge/:agentId: GET summary/search/sources/skills; POST source imports; GET job reports; POST review/disable/rollback with expected version. Integration catalogue metadata separated from connection authorization and per-agent grants. Every mutation must validate ownership and version, enforce CSRF/origin policy, return typed error/status and audit event. Jobs are idempotent with durable checkpoints. Status events include owner scope, agentId, task/import ID, sequence, version, status, evidence references; no private reasoning. Source/extraction/skill review events cannot fabricate successful browser activity.

## Acceptance plan and remaining order
1. Approve UI prototype; memory-only tests and browser interaction checks, including mobile and state isolation.
2. Shared Max/Medium lifecycle, native protocol preservation, bounded diagnosis/replan and per-phase usage; each agent acceptance on isolated storage.
3. Browser durability and capture/persist/render failure tests, takeover, stale/out-of-order/timeout handling, real same-session task evidence.
4. Agent knowledge schema, cloud ingestion, provenance and search isolation; malicious content and cross-tenant negative tests.
5. GitHub import and skills detection; connector/MCP/plugin actual authorization and grants; no mock-backed production outcomes.
6. Verified-outcome learning candidates, tests/reviews/version rollback; failed tasks never become approved skills.
7. End-to-end acceptance including persistence/reload/revocation, member-safe regression and UI approval; beta-only deployment. Branch target must not update production as a side effect.

No production, database or cloud writes are needed for the UI review. Full feature deployment remains pending the review gate and functional acceptance.
