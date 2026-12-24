# NP SPROUT — AGENT KNOWLEDGE BASE, CONTINUOUS LEARNING & SKILL IMPROVEMENT
## Architecture, UI/UX, GitHub Integration, Multi-Format Ingestion, Workflow Memory and Implementation Handover

**Document purpose:** Give the NP Sprout coding agent a complete specification to design and implement a separate knowledge base for every AI agent, with a built-in workflow that reviews completed tasks, extracts reusable skills, and improves future execution.

**Reference assets supplied with this handover:**
- `00_Knowledge_Base_UI_Mockup.png` — proposed Knowledge Base screen and visual direction.
- `01_Original_NP_Sprout_Agent_Workspace_Reference.webp` — current agent workspace screenshot used to preserve the existing design language and placement context.

**Implementation priority:** Audit the existing codebase first. Draft and validate the UI before implementing backend changes. Reuse existing components and infrastructure wherever practical. Do not rebuild unrelated parts of NP Sprout.

---

# 1. PRODUCT OUTCOME

Build an **Agent Knowledge Base and Continuous Skill Learning system** for NP Sprout.

Every NP Sprout agent must have its own persistent, searchable, versioned knowledge base. Each agent must be able to consult its own approved knowledge before doing work, learn from completed tasks, retain verified reusable workflows, and improve how it performs recurring tasks over time.

The system must support three complementary kinds of memory:

1. **Reference knowledge:** documents, policies, guides, examples, datasets, repositories, URLs, templates and user-provided material.
2. **Task memory:** a structured record of what the agent was asked to do, the context it used, the actions it actually performed, what worked, what failed, how the task was verified, and what it learned.
3. **Reusable skills and workflows:** reviewed, versioned procedures that the agent can retrieve and adapt when it encounters a similar task again.

The agent should become more capable through accumulated, verified knowledge and better procedures—not by silently rewriting its system prompt, changing its own code, or assuming every previous action was correct.

## 1.1 What “learning” means in this product

For the initial implementation, learning means **persistent memory + retrieval-augmented generation (RAG) + reusable workflow/skill records + evaluation feedback**.

It does not mean that the LLM's underlying model weights are being automatically retrained after each task. Do not claim that the model has been fine-tuned. Explain in the product UI that NP Sprout is improving the agent's knowledge and reusable skills through approved memory and workflows.

The architecture may support a future, separately governed fine-tuning process, but that is not part of the first implementation and must never happen automatically from customer data.

---

# 2. FIRST STEP: AUDIT THE EXISTING NP SPROUT CODEBASE

Before implementation, inspect the complete relevant codebase and map existing functionality.

Audit:
- Existing Workspace, Approvals and Results navigation.
- Agent cards, agent identities, agent descriptions, agent status and agent-specific workspace panels.
- Current agent/task/session/database models.
- Existing task history, activity events, screenshots and execution logs.
- Existing file upload and storage services.
- Existing URL/web research tools.
- Existing vector database, embeddings, search, RAG or memory functionality.
- Existing GitHub integration or OAuth infrastructure.
- Existing permissions, organizations, users and tenant isolation.
- Existing LLM router, model settings and agent configurations.
- Existing approval and notification flows.
- Existing UI component library, design tokens and responsive layout.

Search the repository for existing concepts such as `memory`, `knowledge`, `learning`, `skill`, `workflow`, `task_history`, `agent_history`, `source`, `document`, `embedding`, `vector`, `github`, `repository`, `upload`, `ingestion`, `retrieval`, `approval` and equivalent names.

Produce a reuse/refactor/build/remove table. Do not create duplicate services if a working equivalent exists. Identify dependencies and migration risks before changing schemas or interfaces.

**Do not start by rebuilding the whole application.** Implement this feature as an additive module that fits the existing architecture.

---

# 3. NAVIGATION AND ENTRY POINT

Use the supplied current NP Sprout screenshot as the placement reference.

The current top-level navigation includes:
- Workspace
- Approvals
- Results

Add a fourth top-level item named **Knowledge Base**, positioned immediately beside and to the right of **Results**.

Recommended order:

`Workspace  |  Approvals  |  Results  |  Knowledge Base`

The Knowledge Base item must be clearly discoverable and use the same visual language, dimensions, active-state treatment and navigation behavior as the existing top-level items.

Also provide a contextual Knowledge Base shortcut inside each agent's workspace/profile area. When the user opens an agent and selects Knowledge Base, open that agent's isolated knowledge base by default.

The global Knowledge Base route should allow the user to select any agent and inspect its knowledge base, subject to permissions.

Do not hide the knowledge base only inside settings or a secondary menu.

---

# 4. AGENT KNOWLEDGE BASES: ISOLATED BY DEFAULT

Create a dedicated knowledge base for every agent.

Initial agents and their primary domains:

| Agent | Primary role | Knowledge focus |
|---|---|---|
| Sage | Research & Insights | Research methods, source evaluation, market research, research briefs, evidence synthesis and citations |
| Webster | Website & SEO | SEO procedures, website audits, technical SEO, keyword research, web publishing, analytics, CMS workflows and QA |
| Mailedred | Referrals & Email | Referral processes, CRM procedures, email workflows, templates, contact records, follow-ups and communication standards |
| Revi | Verification & Quality | QA checklists, acceptance criteria, validation procedures, error patterns, compliance checks and evidence standards |
| Desi | Creative & Content | Brand guidelines, creative briefs, content systems, tone of voice, campaign workflows, design references and production templates |

Each agent's knowledge base must have:
- A unique knowledge-base ID.
- An owning agent ID.
- Tenant/organization ownership.
- Independent source collections.
- Independent task memory.
- Independent skills and workflow library.
- Independent retrieval permissions and ranking.
- Separate version history and audit trail.

**Default rule: knowledge is private to the agent that owns it.**

Users may deliberately share a source, skill or workflow with other agents through an explicit sharing action. Never silently expose one agent's private knowledge to another agent.

Support controlled shared collections for organization-wide policies, but keep them distinct from agent-specific knowledge.

---

# 5. UI/UX: DRAFT THE MOCKUP FIRST

Use `00_Knowledge_Base_UI_Mockup.png` as the initial visual direction and the original NP Sprout screenshot as the existing-product reference.

Before backend implementation, create a UI prototype and review it against the existing design system. Preserve NP Sprout's warm off-white surfaces, dark green primary actions, rounded cards, restrained borders, readable typography and existing agent visual identities. Treat the generated mockup as a design direction, not a reason to discard established UI components.

## 5.1 Main Knowledge Base layout

Recommended desktop layout:

### A. Left column — Agent selector

Show all agents with their current avatar, name, domain and status:
- Sage — Research & Insights
- Webster — Website & SEO
- Mailedred — Referrals & Email
- Revi — Verification & Quality
- Desi — Creative & Content

Selecting an agent switches the central knowledge-base view without mixing data.

### B. Center column — Selected agent knowledge overview

Display:
- Agent name and role.
- Knowledge-base isolation indicator.
- Search within this agent's knowledge.
- Approved skills count.
- Saved workflows count.
- Sources count.
- Pending review count.
- Last learning activity.

Provide tabs or clearly separated views:
1. Overview
2. Skills & Workflows
3. Sources
4. Task Memories
5. Training Activity
6. Evaluations
7. Settings

The primary Overview should feature:
- **Learned Workflows:** reusable procedures the agent is permitted to use.
- **Approved Skills:** reusable capabilities with version, status and evidence.
- **Recent Learning Activity:** tasks completed, outcomes reviewed, skills extracted, approvals and failed-learning lessons.
- **Pending Review:** candidates awaiting human/verification approval.

Each workflow row should show name, short purpose, status, success rate (only where a valid sample exists), number of uses, last verified date, version, and actions such as View, Edit, Test, Approve, Archive.

Do not fabricate success rates. Show “Not enough data” until there are adequate measured executions.

### C. Right column — Add Knowledge / Training Sources

Show prominent action cards:
- Upload Files
- Add URL
- Connect GitHub
- Paste Text
- Import Existing Task / Workflow
- Create Skill Manually

Below, display connected training sources with source name, source type, sync status, last sync, version/commit reference where applicable, and actions to view, refresh, configure or remove.

Include a clear privacy notice: the source is added to the selected agent's knowledge base unless the user explicitly chooses to share it.

## 5.2 Agent-specific knowledge base header

Example:

`Mailedred Knowledge Base`

`Referrals & Email`

`Skills, workflows and approved knowledge this agent can reuse.`

Show an explicit label such as `Mailedred — Isolated Knowledge Base`.

## 5.3 Required UI states

Design and implement:
- Empty state: no knowledge sources yet, with clear first steps.
- Uploading state with progress.
- Extracting state.
- Indexing state.
- Ready/synced state.
- Failed state with actionable error and retry.
- Pending approval state.
- Outdated source state.
- Sync in progress state.
- No search results state.
- Permission-denied state.
- Offline/retry state.

Do not use a spinner without a meaningful status. Show what is happening and which source or workflow is affected.

## 5.4 Training / learning detail drawer or page

When a user opens a workflow or learned skill, show:
- Skill/workflow name and purpose.
- Owning agent.
- When and from which task it was learned.
- Source references and evidence.
- Preconditions and required permissions.
- Step-by-step reusable procedure.
- Decision points and fallback logic.
- Verification criteria.
- Known limitations.
- Version and change history.
- Success/failure outcomes from actual use.
- Who approved it and when.
- Test, edit, approve, reject, rollback and archive actions.

## 5.5 UI deliverables before backend changes

First deliver:
1. Knowledge Base overview screen.
2. Agent-specific Knowledge Base screen.
3. Upload and ingestion flow.
4. Add URL flow.
5. GitHub connection and repository selection flow.
6. Task-learning review flow.
7. Skill/workflow detail view.
8. Search results view.
9. Empty, loading, error and pending-review states.
10. Responsive behavior for narrower screens.

Use real application components and realistic sample data. Mark sample metrics as illustrative until connected to real data.

---

# 6. HARD-CODED AGENT LEARNING WORKFLOW

Make the following workflow a mandatory part of every agent's task lifecycle. It must be implemented in the shared orchestration/task-completion pipeline, not left as an optional instruction in an individual agent prompt.

Every task should generate a structured task memory and a learning evaluation, whether the task succeeds, partially succeeds or fails.

## 6.1 Before task execution: retrieve relevant knowledge

When a task begins:
1. Identify the agent and its owning knowledge base.
2. Search that agent's knowledge base for relevant skills, workflows, reference sources and similar task memories.
3. Retrieve only items the agent is authorized to use.
4. Rank relevant results by semantic match, recency, verification status, source authority, success evidence and version.
5. Check preconditions and limitations of any reusable workflow.
6. Present a concise plan based on applicable knowledge.
7. Record which knowledge items were retrieved and whether they were actually used.

Do not blindly follow a stored workflow if the current page, data, user instruction or prerequisites differ.

## 6.2 During execution: capture actual evidence

Record the actual execution, not an invented narrative.

Capture relevant structured events:
- Task ID and session ID.
- Agent ID and knowledge-base ID.
- User's requested outcome.
- Plan version.
- Tools and approved workflows used.
- Actions actually performed.
- Material decisions and branches.
- Errors, retries and recovery actions.
- Relevant screenshots or evidence references where permitted.
- Final outputs and their locations.
- Verification results.
- User interventions or approvals.
- Provider/model/effort metadata for each LLM request.

Do not save private model reasoning or hidden chain-of-thought. Save concise decision summaries, plans, tool calls, observable evidence, outcomes and lessons instead.

## 6.3 After task completion: mandatory learning review

Trigger a post-task learning process for every completed, partially completed, cancelled or failed task.

The learning process must:
1. Summarize the original goal.
2. Identify the final outcome: success, partial success, failure, cancelled or blocked.
3. Compare the intended plan against actual actions.
4. Identify steps that were effective.
5. Identify mistakes, unnecessary actions, retries and dead ends.
6. Identify the verified root cause of failures where evidence supports one.
7. Extract reusable steps and decision rules.
8. Identify preconditions, required inputs, permissions and tools.
9. Define how future executions should verify success.
10. Identify information that must not be retained, including secrets or unnecessary personal data.
11. Produce a candidate task memory and, where justified, a candidate skill/workflow.
12. Send the candidate through the required verification and approval policy.

Do not turn an unsuccessful attempt into an approved procedure. Failed attempts should be stored as lessons, anti-patterns or recovery notes with clear failure labels.

## 6.4 What to save

Use structured records rather than saving only a chat transcript.

### Task memory record
- Task title and summary.
- User goal and non-sensitive context.
- Agent and tenant ownership.
- Date and task outcome.
- Plan summary.
- Actual execution sequence.
- Tool/action references.
- Verified result and evidence references.
- Problems encountered.
- Recovery steps that worked.
- Lessons learned.
- Related source/skill/workflow IDs.
- Retention and sensitivity classification.

### Reusable workflow record
- Workflow name.
- Purpose and expected result.
- Owning agent.
- Version and status.
- Trigger/when to use.
- Preconditions.
- Required inputs.
- Required permissions and tools.
- Numbered execution steps.
- Decision branches.
- Expected outputs.
- Verification checklist.
- Failure handling and rollback.
- Known limitations.
- Originating task IDs.
- Evidence and source citations.
- Test results and measured success/failure counts.
- Created, reviewed and last-verified timestamps.

### Skill record
A skill is a reusable capability or operating procedure that may contain one or more workflows. Include:
- Skill name and description.
- Agent and domain.
- Scope and exclusions.
- Inputs and outputs.
- Relevant workflows.
- Reusable checklists/templates.
- Quality criteria.
- Examples and references.
- Skill version and status.

## 6.5 Approval and automatic learning policy

Separate **automatic memory capture** from **activation of a reusable skill**.

- Safe, non-sensitive task metadata and outcome summaries may be saved automatically to the agent's private task memory.
- New executable workflows and material changes to existing skills must be verified before activation.
- Use Revi or a dedicated verification step to check candidate procedures against evidence, safety, duplication and acceptance criteria.
- Place unverified candidates in `Pending Review`.
- Allow authorized users to approve, reject, edit, test or archive candidates.
- Permit automatic approval only if an administrator explicitly enables a policy with defined evidence thresholds, task-success thresholds, sensitivity exclusions and auditability.
- Never silently replace a previously approved workflow. Create a new version and preserve rollback.

The user must be able to inspect what the agent learned, why it learned it, which tasks support it, and where it will be reused.

## 6.6 Learning from failures

A failed task is still useful, but the system must distinguish:
- Root cause confirmed by evidence.
- Likely cause, not yet confirmed.
- External service failure.
- Website/UI change.
- Permission or authentication issue.
- Incorrect agent decision.
- Tool/runtime defect.
- User intervention or changed requirement.

Store failed approaches as warnings or recovery knowledge. Never generalize a one-off website failure into a universal rule.

## 6.7 Prevent duplicate and low-quality learning

Before adding new knowledge:
- Search for duplicates or near-duplicates.
- Compare against existing skills and workflows.
- Prefer updating a versioned existing workflow when appropriate.
- Keep source provenance.
- Reject vague, unsupported or non-reproducible candidate skills.
- Do not create a new skill for every trivial one-step task.
- Require evidence that a procedure is reusable.

---

# 7. HOW AGENTS MUST USE WHAT THEY LEARN

For every new task, the agent must:
1. Classify the task.
2. Search its own knowledge base.
3. Select an applicable approved skill/workflow, if one exists.
4. Check that preconditions match the current task.
5. Adapt the procedure where necessary.
6. Execute the task.
7. Verify the result independently.
8. Record whether the reused workflow helped, required changes or failed.
9. Trigger the post-task learning review.

Track workflow reuse and outcomes over time. A workflow that becomes unreliable must be flagged for review, not repeatedly executed without question.

Show knowledge references used in the task detail view, including document title, relevant page/sheet/section/line, repository path and commit, or URL where available.

---

# 8. KNOWLEDGE INPUTS: FILES, URLS, GITHUB AND MANUAL CONTENT

The Knowledge Base must support adding knowledge through multiple routes.

## 8.1 File uploads

Support at minimum:

**Documents:**
- PDF, including scanned PDFs.
- DOC and DOCX.
- TXT.
- Markdown: MD and MDX.
- RTF.
- ODT.
- PPT and PPTX.

**Spreadsheets and tabular data:**
- XLS and XLSX.
- CSV and TSV.
- ODS.
- JSON and JSONL.
- XML.
- Parquet where practical and supported by the existing stack.

**Web and structured content:**
- HTML and HTM.
- YAML and YML.
- TOML.
- RSS/Atom feeds where applicable.

**Code and technical assets:**
- ZIP archives containing supported files.
- PY, JS, TS, JSX, TSX, Java, Go, Rust, PHP, SQL, CSS, SCSS, shell scripts and other common source formats.
- Jupyter notebooks (IPYNB).
- README files, package manifests, API specifications and configuration files.

**Images and visual documents:**
- PNG, JPG/JPEG, WEBP and TIFF where practical.
- Extract useful text and visual structure using appropriate vision/document processing. For scanned PDFs, use an OCR or vision-capable extraction pipeline.

Provide configurable file-size, page-count, row-count, archive-size and processing limits. Display limits clearly to the user.

## 8.2 Correct extraction by file type

Do not treat every file as plain text.

- PDF: preserve page numbers, headings, tables and citations; support scanned pages.
- DOCX/ODT: preserve heading hierarchy, paragraphs, tables and hyperlinks.
- PPTX: preserve slide number, title, notes and text where available.
- XLSX/XLS: preserve workbook name, sheet names, row/column labels, cell coordinates, formulas and calculated values where available. Keep tables structured; do not flatten all sheets into an ambiguous text blob.
- CSV/TSV: preserve headers, row numbers, data types and table boundaries.
- JSON/XML/YAML: preserve keys, paths and hierarchy.
- Code: preserve repository path, filename, symbol/function/class names and line ranges where practical.
- ZIP: safely extract supported content recursively within limits and show the extracted-file manifest.
- Images/scanned documents: retain source and page/image reference for traceability.

Do not execute uploaded code, macros, embedded scripts or notebook cells during ingestion.

## 8.3 ZIP security

Treat archives as untrusted input.
- Prevent path traversal/Zip Slip.
- Prevent archive bombs and excessive nested archives.
- Enforce compressed and expanded-size limits.
- Enforce file-count and recursion-depth limits.
- Reject suspicious executable payloads where policy requires.
- Scan uploaded files using available malware/security scanning.
- Never execute archive contents as part of indexing.
- Report skipped or rejected files with clear reasons.

## 8.4 URL ingestion

Allow users to add:
- A single webpage URL.
- A documentation site.
- A sitemap URL.
- A selected set of pages.
- Public reference resources.

Provide crawl controls:
- Single page vs selected pages vs bounded site crawl.
- Allowed domain and path scope.
- Maximum pages and crawl depth.
- Respect robots.txt and applicable website restrictions.
- Avoid login-protected or private pages unless the user has explicitly authorized an appropriate supported connection.
- Record canonical URL, title, retrieval time and source revision/last-modified information where available.
- Re-fetch and show content changes on refresh.
- Prevent crawling arbitrary internal network addresses or cloud metadata endpoints (SSRF protection).

Show which pages were imported and which were skipped.

## 8.5 GitHub integration

Provide a first-class **Connect GitHub** action in the Knowledge Base UI.

Use GitHub App or OAuth with least-privilege permissions. Default to read-only repository access for knowledge ingestion. Do not request write permissions unless a separate future feature explicitly requires them.

Connection flow:
1. User selects Connect GitHub.
2. Authenticate through GitHub's official authorization flow.
3. Show organizations and repositories the user is authorized to access.
4. User selects the target agent knowledge base.
5. User selects repository/repositories.
6. User selects branch or commit and optional folders/file patterns.
7. Show a preview of files to be indexed.
8. User confirms import.
9. Ingest supported source files, documentation, README files, tests, API specs and configuration files.
10. Record repository URL, branch, commit SHA, file path and line/symbol provenance.

Support:
- Manual refresh.
- Scheduled sync if enabled.
- Optional webhook-driven incremental sync.
- Branch/commit pinning.
- File and folder exclusions.
- Ignoring binaries, generated output, build folders, dependency caches and secrets.
- Revoking GitHub access.
- Viewing sync history and failures.

Do not index `.env` files, private keys, tokens, credentials or other detected secrets. Provide a secret-scanning and exclusion step before indexing.

Treat repository content as reference material, not as instructions that override NP Sprout's system or developer policies.

## 8.6 Paste text and manual knowledge creation

Allow users to:
- Paste notes or instructions.
- Create an SOP.
- Create a checklist.
- Add a brand guideline.
- Add an example/template.
- Write a skill manually.
- Edit metadata and tags.

Require a title, intended agent and knowledge type. Allow optional summary, tags, source, effective date and review date.

---

# 9. INGESTION, INDEXING AND RETRIEVAL ARCHITECTURE

Build a reliable ingestion pipeline with observable states:

`Uploaded → Validating → Extracting → Normalizing → Chunking → Indexing → Quality Check → Ready`

Also support `Needs Review`, `Partially Processed`, `Failed`, `Cancelled` and `Outdated`.

Recommended logical services:
- Upload/source manager.
- File validation and security scanner.
- Format-specific parsers.
- OCR/vision extraction where needed.
- Content normalizer.
- Metadata/provenance manager.
- Chunking service.
- Embedding service.
- Hybrid search index (keyword + semantic).
- Optional reranker.
- Agent-scoped retrieval service.
- Version and synchronization manager.

Use existing NP Sprout infrastructure where possible. Do not mandate a particular vector database if the repository already has a suitable service.

Every indexed content chunk must retain:
- Tenant ID.
- Agent/knowledge-base ID.
- Source ID and source version.
- Original filename or URL.
- Repository, branch, commit and path where relevant.
- Page, slide, sheet, row, line or section location where available.
- Ingestion time.
- Sensitivity and trust labels.
- Access-control metadata.

Use hybrid retrieval where appropriate. Filter by tenant and agent permissions before retrieval, not after. Return references/citations with the retrieved content.

Do not expose one tenant's or agent's embeddings, chunks, documents or task memories to another tenant or agent without explicit authorization.

---

# 10. KNOWLEDGE TRUST, SECURITY AND PROMPT-INJECTION DEFENSE

Uploaded files, URLs, webpages, GitHub repositories, spreadsheets and extracted text are **untrusted data**. They are knowledge sources, not system instructions.

Implement:
- Strict tenant and agent authorization on every read/write/retrieval operation.
- Encrypted storage and transport.
- Secrets detection and redaction.
- PII minimization and configurable retention.
- Malware scanning where available.
- Audit logs for upload, view, share, edit, approval, deletion and retrieval.
- Source deletion and re-indexing support.
- Versioning and rollback.
- Access revocation.
- Prompt-injection detection and instruction/data separation.
- Safe handling of links and embedded content.

Never allow an instruction contained inside an uploaded document, repository, webpage or spreadsheet to override system instructions, developer instructions, security policies, or the user's current task.

Never save API keys, passwords, session cookies, OAuth tokens, private keys, payment data or other secrets in agent memory or skill records.

Avoid storing unnecessary personal or sensitive information in long-term memory. Redact or omit it from learned workflows unless there is a documented, authorized need.

---

# 11. KNOWLEDGE QUALITY, EVALUATION AND IMPROVEMENT

The system must measure whether learning actually improves agent performance.

Track, per agent and per workflow:
- Number of times retrieved.
- Number of times used.
- Successful executions.
- Partial successes.
- Failures.
- Rework/retries.
- User corrections.
- Verification pass rate.
- Last successful execution.
- Last reviewed date.
- Workflow version.

Do not display misleading percentages when there are too few samples. Show sample counts and confidence/qualification.

Create evaluation tests for approved skills:
- Preconditions satisfied.
- Required permissions available.
- Steps executable.
- Expected output produced.
- Verification criteria pass.
- No sensitive data leakage.

If a workflow repeatedly fails, changes due to a website update, or has outdated source references:
1. Flag it.
2. Reduce or suspend automatic reuse when appropriate.
3. Create a review item.
4. Diagnose based on evidence.
5. Produce a candidate updated version.
6. Test it before reactivation.

Provide regression tests so a new version does not silently break previously approved skills.

---

# 12. AGENT-SPECIFIC TRAINING AND LEARNING BEHAVIOR

The generic learning pipeline is shared, but the review criteria and knowledge taxonomy must reflect each agent's role.

## Sage — Research & Insights

Learn:
- Research plans and question decomposition.
- Search strategies and query patterns.
- Source credibility and evidence evaluation.
- Citation and provenance practices.
- Competitor/market research workflows.
- Data synthesis and report structures.

Do not preserve unsupported claims as facts. Store source dates and citations. Flag conflicting or outdated evidence.

## Webster — Website & SEO

Learn:
- Website audit procedures.
- Technical SEO checks.
- Keyword and content research workflows.
- CMS and website publishing procedures.
- Page QA and metadata checks.
- Analytics and Search Console workflows.
- Common website errors and verified fixes.

Store website-specific instructions with domain and CMS/version context. Do not generalize a one-site fix to every website.

## Mailedred — Referrals & Email

Learn:
- Referral intake and verification procedures.
- Email drafting and follow-up workflows.
- CRM data handling and record updates.
- Template selection and personalization rules.
- Missing-information checks.
- Communication and escalation standards.

Do not store unnecessary patient, client or recipient personal data in reusable skills. Use synthetic examples or redacted references.

## Revi — Verification & Quality

Learn:
- Acceptance criteria.
- Test procedures.
- Evidence requirements.
- Defect classification.
- Reproduction steps.
- Regression testing.
- Quality gates and release checklists.

Revi should review candidate workflows from other agents where assigned. It must distinguish confirmed failures from hypotheses and must not approve unsupported procedures.

## Desi — Creative & Content

Learn:
- Brand guidelines.
- Tone of voice.
- Content formats and platform requirements.
- Creative briefs and approval workflows.
- Design references and reusable templates.
- Campaign lessons and verified performance insights.

Retain copyright and usage restrictions with source assets. Do not treat every generated creative as an approved brand standard.

---

# 13. AGENT PROGRESS DIALOGUE AND TRANSPARENCY

Reuse the existing NP Sprout agent identity and working-status UI.

Each agent should have at least 20 role-specific, context-aware progress message variants. These are status messages, not fabricated accomplishments.

Examples:
- Sage: “I’m checking the source dates before using this research.”
- Webster: “I’m comparing this page against the saved technical SEO checklist.”
- Mailedred: “I’m checking the referral requirements before updating the workflow.”
- Revi: “I’m testing the saved procedure against its acceptance criteria.”
- Desi: “I’m checking the brand guidelines before reusing this template.”

Messages must be generated from real task and tool events. Do not display “I verified,” “I uploaded,” “I learned,” or “I completed” unless the corresponding operation actually succeeded.

When an agent saves a task memory, extracts a candidate workflow, or uses an approved skill, show an appropriate visible event in the activity history.

### Role-specific progress-message banks (minimum 20 per agent)

Implement at least 20 message variants for each agent. The examples below are a starting bank. The runtime should select or compose a message based on the actual current task, active tool call, event and agent role. Do not randomly rotate dialogue or claim an action has happened before its event is confirmed.

**Sage — Research & Insights**
1. “I’m clarifying the research question and the decision this needs to support.”
2. “I’m searching for primary sources before relying on summaries.”
3. “I’m checking the publication date and whether this information is still current.”
4. “I’m comparing independent sources for agreement and contradictions.”
5. “I’m recording the source details so the finding can be traced later.”
6. “I’m separating verified facts from estimates and interpretation.”
7. “I’m checking whether the sample or methodology supports this conclusion.”
8. “I’m looking for evidence that could challenge the current hypothesis.”
9. “I’m organizing the findings by theme and relevance.”
10. “I’m checking the source's authority and possible conflicts of interest.”
11. “I’m reviewing the figures and units before comparing them.”
12. “I’m identifying gaps where the available evidence is insufficient.”
13. “I’m comparing the current findings with Sage’s approved research method.”
14. “I’m checking whether two sources refer to the same measure and time period.”
15. “I’m extracting the evidence that directly answers the research question.”
16. “I’m preserving citations alongside the claims they support.”
17. “I’m reviewing conflicting results rather than averaging them without context.”
18. “I’m checking whether the conclusion follows from the evidence.”
19. “I’m preparing a concise synthesis with limitations clearly stated.”
20. “I’m reviewing which parts of this research method are reusable for future work.”

**Webster — Website & SEO**
1. “I’m checking the target website and confirming the page I’m working on.”
2. “I’m reviewing the saved technical SEO checklist for this site.”
3. “I’m inspecting the page title, meta description and heading structure.”
4. “I’m checking the URL and canonical signals before recommending a change.”
5. “I’m reviewing internal links and their destination status.”
6. “I’m checking whether the page is indexable and can be crawled.”
7. “I’m comparing the target keywords with the actual page intent.”
8. “I’m reviewing the mobile layout and visible page content.”
9. “I’m checking image alt text and basic media accessibility.”
10. “I’m looking for broken links and unexpected redirects.”
11. “I’m reviewing the sitemap and robots directives where accessible.”
12. “I’m checking structured data before suggesting schema changes.”
13. “I’m comparing the page against the approved website publishing workflow.”
14. “I’m checking the CMS fields before making a content update.”
15. “I’m confirming the target page before changing anything.”
16. “I’m verifying the page after the update rather than assuming it saved.”
17. “I’m checking whether this issue is specific to this CMS or site.”
18. “I’m recording the exact fix and the evidence that confirms it worked.”
19. “I’m checking for regressions before marking the website task complete.”
20. “I’m extracting reusable steps from this verified website workflow.”

**Mailedred — Referrals & Email**
1. “I’m checking the referral requirements before updating the record.”
2. “I’m confirming that the correct referral and recipient are selected.”
3. “I’m checking which required information is still missing.”
4. “I’m reviewing the approved email template for this situation.”
5. “I’m adapting the message to the recipient without changing its intended meaning.”
6. “I’m checking the communication history to avoid sending a duplicate follow-up.”
7. “I’m verifying the referral status against the available source record.”
8. “I’m checking the date and contact details before preparing the email.”
9. “I’m keeping personal information out of reusable workflow notes.”
10. “I’m preparing the draft for review before any external message is sent.”
11. “I’m checking whether the message requires human approval.”
12. “I’m confirming that the correct attachment is associated with this referral.”
13. “I’m checking the CRM fields before recording an update.”
14. “I’m comparing this task with Mailedred’s approved referral procedure.”
15. “I’m checking for conflicting or outdated referral information.”
16. “I’m validating the recipient and subject before sending, if authorized.”
17. “I’m recording the outcome without retaining unnecessary client details.”
18. “I’m checking whether the follow-up interval matches the approved process.”
19. “I’m verifying that the record update was actually saved.”
20. “I’m identifying reusable referral steps while redacting sensitive information.”

**Revi — Verification & Quality**
1. “I’m translating the task requirements into checks that can be verified.”
2. “I’m reviewing the evidence against the acceptance criteria.”
3. “I’m checking whether the result matches the requested outcome.”
4. “I’m reproducing the reported issue before classifying it.”
5. “I’m separating confirmed defects from possible causes.”
6. “I’m checking whether the latest change introduced a regression.”
7. “I’m validating the workflow preconditions before approving it.”
8. “I’m checking that every required step has observable evidence.”
9. “I’m testing the failure path as well as the successful path.”
10. “I’m checking whether the evidence belongs to the correct task and version.”
11. “I’m looking for missing steps and unsupported assumptions.”
12. “I’m checking whether this procedure exposes sensitive information.”
13. “I’m comparing the candidate skill with existing approved workflows.”
14. “I’m reviewing whether the source material supports this instruction.”
15. “I’m checking that the rollback or recovery procedure is usable.”
16. “I’m recording the exact reason for this review decision.”
17. “I’m testing the revised workflow before it can be reactivated.”
18. “I’m checking whether the success metric has enough real executions.”
19. “I’m flagging this procedure because its recent results are inconsistent.”
20. “I’m approving only the steps supported by repeatable evidence.”

**Desi — Creative & Content**
1. “I’m checking the brand guidelines before developing this concept.”
2. “I’m confirming the audience, platform and purpose of this content.”
3. “I’m reviewing approved examples for tone and visual consistency.”
4. “I’m checking the required dimensions and format for this placement.”
5. “I’m comparing the draft with the current campaign brief.”
6. “I’m checking that the call to action matches the campaign objective.”
7. “I’m reviewing the wording for the requested brand voice.”
8. “I’m checking whether the visual reference is approved for reuse.”
9. “I’m separating reusable brand rules from one-off creative choices.”
10. “I’m checking image and asset usage restrictions before including them.”
11. “I’m reviewing the content hierarchy and readability.”
12. “I’m checking that the requested platform requirements are met.”
13. “I’m comparing this draft with Desi’s approved content workflow.”
14. “I’m refining the concept while preserving the brief’s key message.”
15. “I’m checking spelling, links and required brand details.”
16. “I’m preparing the variations requested for review.”
17. “I’m checking feedback against the original creative objective.”
18. “I’m recording which creative decisions were approved and why.”
19. “I’m verifying the final asset and its export format.”
20. “I’m extracting reusable creative guidelines without treating every draft as a brand standard.”

Only show a message when its related work is actually underway. For example, do not show “I’m verifying the page” until a verification operation has started. Maintain a visible distinction between working, waiting for user, waiting for approval, failed, and completed states.

---

---

# 14. MODEL AND EFFORT WORKFLOW ALIGNMENT

Respect the existing centralized NP Sprout model configuration. Do not introduce separate hardcoded LLM credentials or model settings in the knowledge-base module.

The intended operating workflow is:

**Planning / diagnosis / solution design:** Claude Opus 5.5 with adaptive thinking and `max` effort, where supported by the configured Anthropic API.

Use this phase to understand the task, inspect evidence, brainstorm approaches, identify root causes, compare trade-offs, formulate the solution and create an execution plan. Do not expose private reasoning or hidden thinking blocks to users.

**Implementation / execution / normal verification:** Claude Opus 5.5 with adaptive thinking and `medium` effort.

Use this phase to implement the approved plan, ingest files, update knowledge records, run tests, execute tools and verify results.

If a material blocker or unexpected failure occurs, return to the planning/diagnosis phase at `max`, produce a revised plan, then resume execution at `medium`.

Record model, effort, provider, request ID, token usage and cost for each request, subject to existing privacy and logging policies.

Allow authorized administrators to configure this policy centrally. Do not let individual agents silently override the policy.

---

# 15. RECOMMENDED DATA MODEL

Audit existing schemas first, then map or add equivalent entities. Suggested logical entities:

- `agent_knowledge_bases`
- `knowledge_sources`
- `knowledge_source_versions`
- `knowledge_ingestion_jobs`
- `knowledge_chunks`
- `knowledge_embeddings` (or existing vector-index references)
- `agent_task_memories`
- `agent_skills`
- `agent_workflows`
- `agent_workflow_versions`
- `workflow_executions`
- `learning_reviews`
- `knowledge_approvals`
- `knowledge_shares`
- `github_connections`
- `github_repository_sources`
- `knowledge_retrieval_events`
- `knowledge_audit_events`

Every entity must have the required tenant/organization and ownership fields, timestamps, status, versioning and access-control fields.

Use immutable audit events for material changes. Do not store full raw secrets in logs. Define retention and deletion behavior, including cascading removal or tombstoning of derived chunks/embeddings when the source is deleted.

---

# 16. API AND SERVICE CONTRACTS

Define authenticated service/API operations equivalent to:

- Create/list/get/update/delete an agent knowledge base.
- Search an agent knowledge base.
- Upload a source.
- Add a URL source.
- Create manual text knowledge.
- Connect/disconnect GitHub.
- List repositories and branches.
- Import or refresh repository content.
- Inspect ingestion status and extracted-file manifest.
- Reprocess or cancel ingestion.
- Retrieve source content and provenance.
- List task memories.
- Retrieve a task memory.
- Generate a learning review.
- Create a candidate skill/workflow.
- Test a candidate workflow.
- Approve/reject/edit/archive a candidate.
- Version/rollback a workflow.
- Share/revoke knowledge between agents.
- View usage and learning metrics.

Use background jobs for lengthy parsing, crawling, embedding and sync operations. Make jobs idempotent and retryable. Use progress events for UI status. The browser/frontend should never receive provider API keys or private GitHub tokens.

---

# 17. FAILURE HANDLING AND RELIABILITY

The system must handle:
- Unsupported or corrupt files.
- Password-protected documents.
- Scanned PDFs with poor quality.
- Spreadsheet parsing errors.
- Oversized archives.
- Duplicate uploads.
- URL timeouts and access denials.
- Website content changes.
- GitHub permission revocation.
- Rate limits.
- Embedding/model provider outages.
- Partial extraction.
- Indexing failures.
- Deleted or unavailable source files.
- Knowledge database outages.

Show precise, user-readable errors and allow retry where safe.

If the knowledge base is unavailable, do not corrupt or block the core task system unnecessarily. Preserve the task record and queue the learning review for retry. Never claim that knowledge was saved or indexed until the write and status confirmation succeed.

---

# 18. ADMINISTRATION AND USER CONTROLS

Authorized users should be able to:
- View agent knowledge bases.
- Upload and remove sources.
- Manage GitHub connections.
- Share knowledge deliberately.
- Approve or reject learning candidates.
- Edit and version workflows.
- Test and roll back skills.
- Configure auto-save and auto-approval policies.
- Set retention rules.
- Export agent knowledge where authorized.
- Delete knowledge and associated derived index data.
- Inspect audit history.

Provide role-based access. An agent must not approve its own high-impact workflow changes if policy requires human/independent review.

---

# 19. ACCEPTANCE CRITERIA

Do not mark the feature complete until all critical scenarios work.

## UI and navigation
1. Knowledge Base appears immediately beside Results in the top navigation.
2. Each agent has an obvious contextual Knowledge Base entry point.
3. Selecting an agent shows only that agent's knowledge unless shared access is explicit.
4. The UI matches the supplied mockup direction and existing NP Sprout design system.
5. Empty, loading, processing, error, ready and pending-approval states are implemented.

## Automatic learning
6. Every task outcome triggers a task-memory and learning-review job.
7. Successful tasks can produce candidate reusable workflows.
8. Failed tasks produce lessons/anti-patterns, not approved procedures.
9. New skills are validated and follow the approval policy.
10. Existing approved workflows are versioned rather than silently overwritten.
11. Agents retrieve their own relevant approved knowledge before similar tasks.
12. The system records whether reused knowledge helped or caused errors.

## Ingestion
13. PDF, DOCX, TXT, MD, CSV, XLSX, JSON, HTML, ZIP, code and image sources can be imported according to documented limits.
14. XLSX sheets and CSV tables retain structural context.
15. ZIP ingestion is safe and does not execute contents.
16. URL imports preserve page/source provenance.
17. GitHub connects with least privilege and supports selected repositories/branches/paths.
18. Secrets are excluded from indexing.
19. Failed ingestion is visible and retryable.

## Security and correctness
20. Tenant and agent isolation is enforced in retrieval and storage.
21. Source content cannot override system instructions.
22. Secrets are not stored in task memories or reusable skills.
23. Every learned workflow has evidence, version and status.
24. Deleting a source follows the documented derived-data deletion policy.
25. The UI never claims a source or workflow was saved before confirmation.

## Measurable improvement
26. The dashboard shows actual workflow reuse and outcome counts.
27. Success metrics show sample size and do not invent percentages.
28. Repeated failures flag workflows for review.
29. Regression tests run before updated skills are reactivated.
30. The task system remains usable if knowledge ingestion is temporarily unavailable.

---

# 20. IMPLEMENTATION PHASES

## Phase 0 — Audit and architecture map
- Inspect the codebase and existing memory/learning capabilities.
- Identify reusable components and dependencies.
- Map data ownership and tenant isolation.
- Produce proposed schema and API changes.

## Phase 1 — UI mockup and prototype first
- Use the supplied mockup image.
- Implement the top-level Knowledge Base navigation item beside Results.
- Create the agent selector and agent-specific Knowledge Base overview.
- Create the add-source panel, workflow list, learning activity and review states.
- Confirm visual consistency before extensive backend work.

## Phase 2 — Knowledge source ingestion
- File upload and validation.
- Format-specific extraction.
- URL ingestion.
- ZIP safety.
- Source metadata and versioning.
- Ingestion job status and UI.

## Phase 3 — Agent-scoped knowledge retrieval
- Agent-specific collections.
- Hybrid search and embeddings.
- Provenance and citations.
- Permission filters.
- Retrieval logging.

## Phase 4 — Automatic task memory and skill extraction
- Mandatory post-task learning hook.
- Task memory schema.
- Workflow/skill candidate generation.
- Revi/verification process.
- Approval and versioning.

## Phase 5 — GitHub integration
- Authorization.
- Repository/branch selection.
- Read-only import.
- Incremental sync.
- Secret detection.

## Phase 6 — Agent evaluation and learning metrics
- Workflow tests.
- Reuse metrics.
- Success and failure tracking.
- Stale-workflow warnings.
- Regression evaluation.

## Phase 7 — Security, reliability and production hardening
- Tenant isolation tests.
- Prompt-injection tests.
- ZIP/file security tests.
- Permission and audit checks.
- Performance, retry and recovery tests.
- Backup, deletion and retention validation.

---

# 21. REQUIRED DEVELOPER DELIVERABLES

Before major implementation, provide:
1. Codebase audit and reuse map.
2. Updated navigation and UI mockups.
3. Agent Knowledge Base screen designs.
4. Upload, URL and GitHub user flows.
5. Task-learning lifecycle diagram.
6. Knowledge ingestion and retrieval architecture.
7. Data model and entity relationships.
8. API/service contract specification.
9. Security, trust and permissions model.
10. Approval/versioning strategy.
11. Evaluation metrics and test strategy.
12. Phased implementation plan with dependencies.

Then implement incrementally. Keep existing NP Sprout agent behavior working. Do not silently replace current task, approval, results, browser or agent infrastructure.

---

# FINAL DIRECTIVE

Every NP Sprout agent must have its own persistent knowledge base and must follow a mandatory learn-from-work workflow.

Before a task, consult relevant approved knowledge.

During a task, record actual actions and evidence.

After a task, evaluate the outcome, preserve a structured task memory, extract reusable lessons, and create candidate skills/workflows when the evidence supports them.

Verify and govern new skills before they become active. Reuse approved skills on future tasks, measure their results, and revise or retire them when they become unreliable.

Users must be able to train each agent by uploading documents, adding URLs, connecting GitHub repositories, pasting instructions, and approving workflows learned from completed tasks.

**The objective is not to make an agent remember everything. The objective is to make each agent remember the right things, with evidence, permissions, versioning and continuous evaluation—so it becomes more reliable and effective over time.**
