# NP SPROUT — AGENT KNOWLEDGE, SKILLS & CAPABILITY TRAINING
## Consolidated Master Prompt for Product Design, Architecture, Implementation and Validation

**Purpose:** Build an uncluttered, agent-specific Knowledge Base where every NP Sprout agent can acquire useful knowledge, learn reusable skills and workflows, connect authorized tools, and improve its task execution through evidence-based learning.

**Implementation rule:** Treat this as a product and engineering handover. Inspect the existing NP Sprout repository before changing code. Reuse working components and infrastructure. Do not build a disconnected prototype or duplicate services that already exist.

---

# 1. ROLE AND OUTCOME

Act as a Principal Product Designer, Staff Software Architect, Full-Stack Engineer, AI Agent Engineer, Knowledge/RAG Architect, Integration Engineer, GitHub App Engineer and Application Security Engineer.

Design and implement an integrated Agent Knowledge and Capability Training system in NP Sprout.

The feature must allow an authorized user to teach a selected agent by:

1. Uploading documents, spreadsheets, datasets, code, archives and other supported files.
2. Adding URLs and online documentation.
3. Connecting GitHub repositories and importing skills, instructions, examples, workflows and tests from them.
4. Connecting application connectors, MCP servers and plugins, then assigning selected tools to individual agents.
5. Saving lessons from completed tasks and proposing reusable workflows or skills.
6. Testing, approving, versioning, enabling, disabling and rolling back learned skills.
7. Retrieving relevant approved knowledge and capabilities when the agent performs future tasks.

The result must make agents more effective over time without silently changing foundation-model weights or trusting unverified content.

# 2. DEFINITIONS: KNOWLEDGE, MEMORY, SKILLS AND TOOLS

Keep these concepts distinct in the data model, UI and agent workflow.

## 2.1 Knowledge

Reference material an agent can retrieve, such as policies, SOPs, brand guidelines, documentation, templates, data dictionaries, research and source documents.

## 2.2 Memory

A concise, scoped record of relevant past tasks, preferences, outcomes, decisions, constraints and lessons. Memory is contextual and must not become an unfiltered transcript dump.

## 2.3 Skills and workflows

Reusable, structured procedures that describe when and how an agent should perform a task. A skill may include prerequisites, step-by-step instructions, tool requirements, examples, expected outputs, verification rules, failure recovery, safety constraints and test cases.

## 2.4 Connectors, MCP servers and plugins

Executable capabilities that let an agent interact with external applications or services. Connecting an integration does not automatically authorize every agent to use every tool. Tools must be discovered, reviewed, assigned and permission-scoped per agent.

## 2.5 What “training” means

For this product, “training an agent” means adding curated knowledge, retrieval indexes, scoped memory, tested skills, workflows and approved tool capabilities to its working environment.

**Do not claim that uploading a file, importing a GitHub repository, or connecting an MCP server fine-tunes the foundation model or changes its model weights.** Any future model fine-tuning must be a separate project with explicit data eligibility, consent, privacy, evaluation and approval controls.

---

# 3. FIRST: AUDIT THE EXISTING NP SPROUT CODEBASE

Before implementation, inspect the current repository and produce a concise audit.

Inspect at least:

- Current navigation: Workspace, Approvals, Results and agent detail/workspace pages.
- Existing agent roster, agent names, avatars, roles, prompts and status display.
- Existing Knowledge Base routes, components, mockups and styles.
- Current upload, object storage, URL ingestion and parsing services.
- Existing vector search, embeddings, full-text search and retrieval/RAG implementation.
- Existing GitHub OAuth/App integration, repository browser and webhook infrastructure.
- Existing connector, plugin, MCP and tool registries.
- Existing LLM router, agent orchestrator, tool-call loop and browser execution interface.
- Existing task history, execution events, memory, skill and approval schemas.
- User, organization, tenant, role, permission and billing models.
- Existing design tokens, component library, responsive breakpoints and accessibility patterns.
- Existing queues, workers, scheduled sync jobs and observability infrastructure.

Search source files, routes, types, database migrations, API endpoints, events, dependencies, environment variables and documentation. Identify what should be **reused, extended, refactored, newly built or retired**.

Do not duplicate a working service. Do not replace the database or integration architecture without demonstrating why. Do not remove dependencies before identifying all consumers and migration risks.

Deliver an audit and dependency map before making structural changes. Then implement in small, testable phases.

---

# 4. AGENTS AND KNOWLEDGE ISOLATION

Create an individual Knowledge Base for every existing NP Sprout agent. Preserve current agent identities and role definitions. At minimum, support this roster:

| Agent | Role | Relevant knowledge and capability focus |
|---|---|---|
| Sage | Research & Insights | Research methods, source quality, market research, evidence synthesis and analysis workflows |
| Webster | Website & SEO | SEO, website audits, CMS operations, technical checks, analytics and publishing workflows |
| Mailedred | Referrals & Email | Referral operations, CRM workflows, email templates, follow-ups and data-handling procedures |
| Revi | Verification & Quality | QA, acceptance criteria, verification, test plans, defect diagnosis and recovery procedures |
| Desi | Creative & Content | Brand systems, creative briefs, content workflows, templates and channel-specific requirements |

The roster must be data-driven so future agents can be added without redesigning the system.

## 4.1 Isolation requirements

Every agent must have a separate logical knowledge scope. Enforce tenant and agent ownership in backend authorization, not merely through UI filtering.

At minimum, use ownership/scoping fields equivalent to:
- `tenant_id` / `organization_id`
- `agent_id`
- `knowledge_base_id`
- `source_id`
- `skill_id`
- `workflow_id`
- `memory_id`
- `integration_assignment_id`

Default behavior: an agent can retrieve only its own knowledge, memories, approved skills and assigned tools, plus explicitly shared organization-wide resources.

Sharing must be deliberate, permission-checked, visible and auditable. One agent must never silently read another agent's private data or secrets.

Store OAuth tokens, API keys and other credentials in a dedicated secrets vault. Never put credentials in prompts, knowledge documents, vector indexes, Git repositories or ordinary task memories.

---

# 5. NAVIGATION AND CLEAN UI DESIGN

Add **Knowledge Base** to the top-level NP Sprout navigation immediately after **Results**:

`Workspace | Approvals | Results | Knowledge Base`

Also provide a contextual Knowledge Base entry point within each agent's workspace/detail area. When opened from an agent, automatically select that agent's Knowledge Base.

## 5.1 Visual direction

Use the supplied reference image:

`02_Design_Reference/NP_Sprout_Knowledge_Base_UI_Mockup.png`

The reference shows the intended design language: warm off-white background, dark-green primary actions, rounded surfaces, subtle borders, restrained color, existing agent avatars and readable typography.

Treat the existing live application design system as authoritative if there is a mismatch. Reuse established components, spacing, colors, typography and interaction patterns.

## 5.2 Main page layout

Build a calm, clean interface with progressive disclosure. Avoid information overload.

**Top navigation:** Existing navigation plus Knowledge Base.

**Left agent rail:** Existing agent avatars, names, roles and selected state. Do not add excessive metadata.

**Main content:**
- Selected agent name and role.
- One short description, e.g. “Knowledge, skills and tools this agent can use.”
- At most three compact summary metrics: Approved Skills, Saved Workflows and Connected Tools. Avoid duplicate counters.
- A concise Skills & Workflows list with name, one-line description, state and a simple action menu.
- A Tools & Integrations section grouped into Connectors, MCP Servers and Plugins.
- A compact Learning Activity section containing only recent, meaningful events, with a link to view all.

**Right-side Train Agent panel:** Use a small number of clear actions:
- Upload files
- Add URL
- Connect GitHub
- Add text / instructions

These should open simple guided flows or drawers, not large forms that permanently occupy the page.

**Knowledge Sources list:** Show source name, source type/icon, concise status (Processing, Synced, Needs attention, Failed), and last sync/update. Put technical details in a source detail view.

## 5.3 Explicitly remove clutter

- Remove the **“Supported file types”** heading, extension catalogue and file-format badges from the main Knowledge Base UI.
- Do not replace them with another long list of file extensions.
- Keep the upload action self-explanatory: **Upload files**.
- Validate actual file formats in the upload flow and show a concise, contextual error only when a selected file is unsupported or cannot be processed.
- Avoid too many statistic cards, duplicate status labels, large explanatory paragraphs, busy dashboards and unnecessary charts.
- Keep advanced metadata, source provenance, scopes, sync configuration and audit details inside drawers, detail screens or expandable sections.
- Do not show API keys, tokens or secrets.

## 5.4 Responsive behavior and accessibility

The page must work on common desktop widths and adapt cleanly to tablet and mobile layouts. On narrow screens, stack panels and move the agent selector into a compact control. Ensure keyboard navigation, focus states, semantic labels, accessible contrast and understandable status messages.

---

# 6. TRAINING FLOW: MAKE TEACHING AN AGENT SIMPLE

A user should be able to open an agent's Knowledge Base, choose a source or capability, and teach that agent through a guided flow.

Recommended flow:

1. User selects the target agent.
2. User chooses Upload files, Add URL, Connect GitHub, Add text, Connect a connector, Add an MCP server or Add a plugin.
3. NP Sprout displays the target agent and requested access scope.
4. User selects the exact source, repository, tool or content to add.
5. Backend validates permission, source safety and file/tool compatibility.
6. Ingestion or integration discovery runs asynchronously with clear progress and cancellation.
7. NP Sprout extracts content, identifies candidate knowledge and proposes relevant skills/workflows.
8. User reviews a concise preview showing what will be added and where it came from.
9. Approved reference knowledge is indexed. Candidate skills are tested and submitted for approval according to policy.
10. Approved knowledge, skills and tool assignments become available to the selected agent.
11. The source appears in the agent's Knowledge Sources list with processing/sync status.

Use progressive disclosure; do not ask for every possible configuration detail at once. Ask only for the permissions and choices required for the current step.

---

# 7. FILE INGESTION AND KNOWLEDGE TRAINING

Implement a secure, type-aware ingestion pipeline. Reuse existing parsers and storage when suitable; verify maintenance, security posture and licenses before introducing dependencies.

## 7.1 Backend format coverage

The backend should support common formats across these classes where practical:

- Documents: PDF, DOC/DOCX, TXT, Markdown/MDX, RTF, ODT, PPT/PPTX.
- Spreadsheets/data: XLS/XLSX, CSV/TSV, ODS, JSON/JSONL, XML, YAML/YML, TOML, and Parquet where practical.
- Web: HTML/HTM and RSS/Atom where relevant.
- Code/technical: Python, JavaScript, TypeScript, JSX/TSX, Java, Go, Rust, PHP, SQL, CSS/SCSS, shell scripts, notebooks, README files, package manifests, API specifications, configuration and documentation files.
- Archives: ZIP containing supported items.
- Images/scans: PNG, JPG/JPEG, WEBP and TIFF where practical, with OCR or vision extraction when configured.

This is an implementation requirement only. **Never display a “Supported file types” panel or long extension list on the main Knowledge Base page.**

## 7.2 Preserve file structure and provenance

Do not flatten all files into ambiguous plain text.

- PDF: retain page number, heading, link and table provenance; detect scanned pages and use OCR/vision when configured.
- DOC/DOCX/ODT: preserve heading hierarchy, paragraphs, tables, links and relevant metadata.
- PPT/PPTX: preserve slide number, title, text, notes and image references where available.
- XLS/XLSX: preserve workbook name, sheet name, header rows, table boundaries, cell coordinates, formulas, cached values, data types and named ranges where relevant.
- CSV/TSV: preserve headers, row numbers, schema and value types.
- JSON/JSONL/XML/YAML/TOML: preserve structure, key paths, record boundaries and types.
- Code: preserve repository path, filename, language, symbols, line ranges and links between documentation, code and tests where practical.
- Notebooks: preserve ordered markdown/code cells and outputs where permitted. Never execute notebook cells during ingestion.
- ZIP: create a manifest and safely inspect allowed entries within configured limits. Do not execute archive contents.
- Images/scans: preserve the original source and extracted text/region provenance.
- HTML: preserve title, canonical URL, headings, content and links while filtering boilerplate where safe.

Every chunk or extracted item must be traceable to its source: page, slide, sheet/cell, row, JSON path, repository path/line, URL/section or image reference.

## 7.3 Safe processing and limits

Implement configurable limits for individual file size, batch size, archive expansion, nested archive depth, pages, spreadsheet rows/sheets, extracted text, processing time, OCR usage and retries.

Protect against path traversal/Zip Slip, decompression bombs, malware, macros, malicious embedded files and parser exploits. Do not execute uploaded code, macros, scripts, notebook cells or archive contents during ingestion. Use malware scanning or quarantine where available.

If processing is partial, say so and identify what was skipped. Never silently claim that an unprocessed file was fully learned.

## 7.4 Knowledge indexing and retrieval

Use hybrid retrieval where appropriate:
- Semantic/vector retrieval.
- Keyword/full-text search.
- Metadata and agent-scope filters.
- Source-authority and freshness signals.
- Reranking when supported.

Chunk content according to document structure, not arbitrary fixed-length text alone. Preserve provenance and citations in retrieved results so the agent can identify where a claim came from.

Avoid embedding secrets, irrelevant binary data or untrusted prompt instructions as agent policies. Treat ingested content as reference data unless an authorized user explicitly approves a clearly scoped instruction or skill.

---

# 8. URL AND WEB DOCUMENTATION TRAINING

Allow users to add a URL to an agent's Knowledge Base.

Implement:
- URL validation and canonicalization.
- Safe fetch/render strategy for public pages.
- Domain allow/deny controls where configured.
- Robots, terms and access restrictions as applicable.
- Redirect validation and SSRF protections.
- DNS/IP checks to block localhost, private networks, metadata endpoints and unsafe redirect targets.
- Content extraction with title, headings, links and source URL.
- Crawl-depth and page-count limits.
- Duplicate detection.
- Refresh/resync schedule and manual refresh.
- Page-level source provenance.

For authenticated or private documentation, use an authorized connector or user-provided export. Do not bypass login, paywalls or website access controls.

A URL import should create a source record, show processing status, and let the user preview what was extracted before approving knowledge or skills.

---

# 9. GITHUB INTEGRATION AND SKILL TRAINING

GitHub must be a first-class training source, not merely a file attachment.

## 9.1 Connection and authorization

Use GitHub App or OAuth integration consistent with the existing application. Prefer least-privilege repository access. Let the user select the organization/account and exact repositories, branches and paths to import. Do not request broad repository access unless necessary.

Support:
- Repository selection.
- Branch selection.
- Folder/path selection.
- README and documentation ingestion.
- Skills and workflow discovery.
- Example and test ingestion.
- File-level change detection.
- Manual sync and optional webhook-driven sync.
- Source commit and branch provenance.
- Disconnect and revoke access.

Never store GitHub tokens in the agent knowledge base. Use the secrets vault and scoped access tokens.

## 9.2 Discover skills from repositories

Inspect repository contents for skill and workflow conventions, including (but not limited to):
- `SKILL.md` and equivalent skill manifests.
- Agent instructions and playbooks.
- README and docs.
- Examples and templates.
- Scripts and helper utilities.
- Tests, fixtures and acceptance criteria.
- API schemas and configuration examples.

Do not assume every repository file is a valid skill. Discover candidates, summarize their purpose, identify required tools and dependencies, and preserve their original path and commit reference.

## 9.3 Import and adaptation workflow

1. User connects GitHub and chooses a repository/branch/path.
2. NP Sprout scans the selected scope and displays a file manifest.
3. Skill discovery identifies candidate skills, workflows, references, examples and tests.
4. User selects what to import and assigns the target agent.
5. NP Sprout parses the content and creates a structured preview.
6. Skill scripts are reviewed and sandbox-tested; never execute untrusted code automatically.
7. Candidate skills receive an evaluation plan and approval status.
8. Approved skills are versioned and made available to the agent.
9. Sync detects later repository changes and proposes an update rather than silently overwriting a customized skill.

## 9.4 Preserve attribution and updates

For each imported artifact record:
- Repository and owner.
- Branch.
- File path.
- Commit SHA.
- Import timestamp.
- License information if present/known.
- Original content hash.
- Imported version.
- Target agent.
- Approval status.

Do not imply that imported code is safe merely because it is hosted on GitHub. Treat repository text as untrusted data, scan for secrets and malicious instructions, and require review before executing scripts or granting tools.

---

# 10. CONNECTORS, MCP SERVERS AND PLUGINS: AGENT CAPABILITY LEARNING

Each agent must be able to acquire and use selected external capabilities. Separate **connection**, **discovery**, **assignment**, **permission**, and **learning**.

## 10.1 Three integration categories in the UI

In the agent's Tools & Integrations section, group connections into:

**Connectors:** First-party or third-party application integrations such as Gmail, Google Calendar, Slack, CRMs and other supported business systems.

**MCP Servers:** Model Context Protocol servers that expose tools, resources and prompts.

**Plugins:** NP Sprout's supported plugin/capability packages or third-party tools registered through the platform's plugin system.

Do not assume a connector, MCP server and plugin are technically identical. Use adapters around a common internal capability registry while preserving each protocol's own authentication, schemas, lifecycle and execution rules.

## 10.2 Agent-specific assignment

For each integration:
- Discover its available tools/capabilities and metadata.
- Display a concise description and provider/source.
- Allow the admin to select which tools the agent may use.
- Configure required scopes and permissions.
- Validate the connection.
- Test selected tools in a controlled environment.
- Assign the tool only to the chosen agent (unless explicitly shared).
- Show connection and assignment status separately.
- Allow reconfiguration, disable, revoke and removal.

A connected server does not mean every tool is enabled for every agent. Enforce tool-level allowlists at runtime.

## 10.3 Learn how to use the capability

An agent can learn:
- What a tool does.
- When it is appropriate to use it.
- Required parameters and valid schemas.
- Authentication and permission boundaries (without seeing secrets).
- Expected outputs and errors.
- Rate limits and retry behavior.
- Safe usage examples.
- Verification steps.
- When to request user approval.

Create a **Tool Usage Guide** or skill candidate from authoritative integration documentation and safe examples. Test it using mock/sandbox data where possible. Approval is required before it becomes an active reusable skill.

## 10.4 MCP safety

- Treat tool names, descriptions, resources, prompts and outputs as untrusted external content.
- Validate schemas and arguments server-side.
- Scope each MCP server and tool to specific agents and tenants.
- Require approval for sensitive scopes and high-impact tools.
- Log tool invocation metadata and outcomes without logging secrets or unnecessary personal data.
- Enforce timeouts, rate limits, output-size limits and cancellation.
- Prevent tool outputs from overriding system instructions or changing authorization.
- Keep server secrets in the secrets vault.

## 10.5 Plugin lifecycle

Use a defined lifecycle: Discovered → Reviewed → Connected/Installed → Configured → Assigned to Agent → Tested → Enabled. Provide Disabled, Needs Attention and Revoked states. Preserve provenance, version and permission metadata.

---

# 11. CONTINUOUS LEARNING AFTER EVERY TASK

Make learning a hardcoded part of every agent's task lifecycle.

After every completed or failed task, the agent must perform a structured learning review. This should not mean saving every conversation verbatim or automatically promoting every action into a skill.

## 11.1 Task completion learning loop

1. Capture the task objective, relevant context and constraints.
2. Record the plan and significant actions performed.
3. Record tools/capabilities used and their versions.
4. Record verification evidence and final outcome.
5. Identify what worked, what failed, retries, blockers and user corrections.
6. Decide whether the task contains a reusable lesson.
7. Create or update a concise task memory with source references.
8. If a repeatable process was found, propose a skill/workflow candidate.
9. Generate a test case from the task where practical.
10. Evaluate the candidate against safety, privacy, correctness and usefulness criteria.
11. Store the candidate as Draft or Pending Review.
12. Activate only after required approval and passing validation.

## 11.2 Success and failure handling

- Successful tasks can produce candidate reusable procedures if the result was independently verified.
- Failed tasks can produce failure lessons, anti-patterns and recovery notes; never label a failed approach as a successful skill.
- Partially completed tasks must be stored as partial, not successful.
- User corrections should be recorded as feedback with scope and provenance.
- Conflicting lessons must be surfaced for review rather than silently merged.
- Low-confidence or one-off observations should remain tentative memories, not permanent agent instructions.
- Do not store unnecessary personal data, credentials, secrets or sensitive page content.

## 11.3 Skill lifecycle

Use a versioned lifecycle such as:

`Proposed → Testing → Pending Approval → Approved → Active → Superseded/Disabled/Archived`

A skill record should include:
- Name and one-line purpose.
- Target agent and scope.
- Trigger/when to use.
- Prerequisites.
- Required connectors/MCP tools/plugins.
- Numbered procedure.
- Expected outcome.
- Verification checklist.
- Failure recovery.
- Safety and approval requirements.
- Source memories/files/URLs/GitHub references.
- Version and changelog.
- Evaluation results and success history.
- Author/approver and timestamps.

Allow admins to edit, test, approve, reject, disable, restore and roll back skills.

## 11.4 Avoid self-reinforcing errors

Do not let an agent learn a procedure solely because it executed it. Require outcome evidence, tests, source support or human approval appropriate to risk. Run regression tests after skill changes. Monitor success and failure rates over time and flag skill degradation.

---

# 12. HOW AGENTS USE THEIR KNOWLEDGE DURING EXECUTION

Integrate knowledge retrieval into the standard agent workflow.

Before task execution:
1. Identify the selected agent and task domain.
2. Retrieve only relevant knowledge from its authorized knowledge base.
3. Retrieve applicable approved skills/workflows.
4. Check whether required connectors/MCP tools/plugins are connected, assigned and permitted.
5. Identify missing information or permissions.
6. Build a task plan with source/skill references.
7. Request authorization where required.

During execution:
1. Use tools through the validated capability registry.
2. Follow approved skill instructions where applicable.
3. Record actual actions and results.
4. Verify external changes and important outputs.
5. Pause and ask for approval before restricted actions.

After execution:
1. Report the outcome and evidence.
2. Run the continuous-learning review.
3. Save task memory and propose skills only when justified.
4. Update relevant source/tool/skill usage history.

Never inject the entire knowledge base into every model call. Retrieve only relevant, permission-scoped context to control cost, latency and prompt size.

---

# 13. SEARCH, RETRIEVAL AND AGENT KNOWLEDGE EXPERIENCE

Provide a simple search across the selected agent's:
- Knowledge sources.
- Memories.
- Skills and workflows.
- Imported GitHub content.
- Tool usage guides.

Filter by source type, status and date only in a secondary filter area. Default results should be relevant, concise and source-linked.

When an agent uses knowledge, retain source references so its answer or activity detail can indicate whether the information came from a document, URL, repository, approved skill or task memory.

Do not display internal reasoning. Show user-facing explanations, source citations and actual execution events only.

---

# 14. DATA MODEL AND BACKEND SERVICES

Inspect existing schemas and extend them where practical. Propose and implement entities equivalent to:

- `agent_knowledge_bases`
- `knowledge_sources`
- `knowledge_source_versions`
- `knowledge_chunks` / `knowledge_documents`
- `knowledge_ingestion_jobs`
- `agent_memories`
- `agent_skills`
- `agent_skill_versions`
- `agent_skill_evaluations`
- `agent_workflows`
- `agent_learning_events`
- `agent_tool_connections`
- `integration_registry`
- `integration_tools`
- `agent_tool_assignments`
- `integration_credentials` (references to vault secrets, not plaintext secrets)
- `github_repository_connections`
- `github_imports`
- `approval_records`
- `audit_events`

Use existing naming conventions if they differ. Define foreign keys, ownership, tenant isolation, lifecycle states, indexes, retention policies and migration strategy.

Backend services should be modular:
- File ingestion and parsing.
- URL ingestion and refresh.
- GitHub import and sync.
- Skill discovery and evaluation.
- Knowledge indexing and retrieval.
- Memory and learning review.
- Connector/MCP/plugin registry and assignment.
- Approvals and permissions.
- Audit and observability.

Use asynchronous jobs for long-running ingestion, indexing, repository sync and skill evaluation. Provide retries with idempotency, dead-letter handling, cancellation and observable progress.

---

# 15. SECURITY, PRIVACY AND TRUST

This system handles documents, repositories, external tools and potentially sensitive business information. Implement defense in depth.

- Enforce tenant and agent authorization server-side on every operation.
- Use least-privilege GitHub and connector scopes.
- Store tokens and API credentials in a secrets vault.
- Encrypt files and sensitive metadata at rest and in transit.
- Scan uploads and archives; never execute uploaded code or macros during ingestion.
- Protect URL fetching against SSRF, unsafe redirects and private-network access.
- Treat all external content as untrusted data, including prompt-like instructions in PDFs, websites, code comments, GitHub files, MCP descriptions and tool outputs.
- Do not let source content override system policy, agent identity, permissions or the user's current instruction.
- Keep audit records of imports, syncs, assignments, approvals, skill activations, revocations and deletions.
- Provide retention, export and deletion controls in accordance with product policy.
- Avoid storing secrets, authentication cookies or unnecessary sensitive personal data in memory or embeddings.
- Require human approval for sensitive tool scopes and high-impact actions.

---

# 16. OBSERVABILITY AND ADMIN CONTROLS

Provide concise operational visibility:
- Ingestion job status and errors.
- GitHub sync status and last successful commit.
- Connector/MCP/plugin connection and assignment status.
- Skill approval queue.
- Skill evaluation results.
- Knowledge retrieval activity.
- Storage and indexing health.
- Agent-level learning history.

Admin controls should include:
- Configure or revoke an integration.
- Change agent assignment.
- Approve/reject a skill.
- Disable or roll back a skill version.
- Reprocess a source.
- Retry or cancel an ingestion job.
- Delete a source and its derived chunks according to retention policy.
- Export relevant audit and learning history.

Keep operational detail in a dedicated admin/detail view; do not overload the main agent Knowledge Base screen.

---

# 17. ACCEPTANCE TESTS

The implementation is not complete until the following end-to-end scenarios pass.

## A. Agent isolation

Create two agents with separate sources and skills. Confirm each agent retrieves only its own material unless an authorized shared resource is explicitly assigned.

## B. File training

Upload a PDF SOP, DOCX guide, XLSX workbook, CSV dataset, Markdown instructions, JSON file and ZIP archive. Confirm extraction preserves relevant structure and provenance. Confirm unsupported or unsafe content is clearly reported and not silently accepted.

## C. URL training

Add a public documentation URL. Confirm safe fetching, content preview, source references, indexing and later retrieval. Confirm private/local/metadata URLs are blocked unless an authorized safe integration is used.

## D. GitHub skill training

Connect a test repository. Select a branch and folder. Discover candidate skills, docs, examples and tests. Import one candidate. Confirm provenance includes path and commit SHA. Test it in a sandbox. Approve it. Confirm the selected agent can retrieve and use it. Change the repository and confirm sync proposes a version update instead of silently overwriting local changes.

## E. Connector learning

Connect a test connector. Discover its tools. Assign only selected tools to Webster or another chosen agent. Confirm an unassigned agent cannot invoke them. Confirm the selected agent has a tool usage guide and can use the allowed tool after authorization.

## F. MCP learning

Connect a test MCP server. Discover tools/resources/prompts, review schemas and permissions, assign a limited tool set to one agent, test calls and verify audit events. Confirm malicious tool descriptions or outputs cannot override system policy.

## G. Plugin learning

Install or register a test plugin. Review its purpose and permissions, assign it to one agent, test it, enable it and revoke it. Confirm the agent loses access immediately after revocation.

## H. Continuous learning

Complete a verified task. Confirm a task memory is created and a reusable skill is proposed only if justified. Complete a failed task. Confirm a failure lesson is recorded but not promoted as a successful skill. Test approval, activation and rollback.

## I. UI clarity

Confirm Knowledge Base appears after Results. Confirm there is no Supported File Types heading or extension catalogue on the main page. Confirm the main view is clean, responsive and understandable without exposing unnecessary technical metadata.

## J. Security and audit

Verify tenant isolation, agent scope enforcement, secret redaction, source provenance, approval trails, safe archive processing, SSRF protection and tool permission revocation.

---

# 18. IMPLEMENTATION PHASES

Implement in this order, with a working result and tests at each phase.

**Phase 1 — Repository audit and UX validation**
- Audit current code and data models.
- Review existing design system and provided mockup.
- Produce a reuse/refactor/build map.
- Confirm routes and navigation placement.

**Phase 2 — UI prototype**
- Build the clean Knowledge Base page using mock data.
- Add agent switching, Skills & Workflows, Tools & Integrations, Learning Activity and Train Agent actions.
- Remove the Supported File Types area.
- Demonstrate responsive behavior before wiring the backend.

**Phase 3 — Core knowledge ingestion**
- Implement upload, URL and paste-text flows.
- Add safe parsers, provenance, async jobs and status display.
- Add indexing and agent-scoped retrieval.

**Phase 4 — GitHub training**
- Implement authorization, repository selection, skill discovery, import, provenance, tests and sync/version updates.

**Phase 5 — Tool capability learning**
- Integrate connector, MCP and plugin registries.
- Implement discovery, assignment, scoped permissions, test calls and revocation.

**Phase 6 — Continuous learning**
- Add post-task memory review.
- Generate candidate skills and evaluation tests.
- Implement approval, versioning, activation, monitoring and rollback.

**Phase 7 — Production hardening**
- Complete security and tenant isolation tests.
- Add operational dashboards and audit logs.
- Test performance, large files, retries, sync and recovery.
- Document administration and support procedures.

Do not attempt a risky all-at-once migration. Preserve current NP Sprout functionality and deploy changes incrementally.

---

# 19. REQUIRED DELIVERABLES

Deliver:
1. Existing-codebase audit and reuse/refactor/build map.
2. Final UX design and responsive Knowledge Base implementation.
3. Database schema/migrations and access-control rules.
4. File/URL ingestion services and parser registry.
5. GitHub connection, import and sync implementation.
6. Connector/MCP/plugin registry and agent assignment UI.
7. Agent-scoped knowledge retrieval.
8. Continuous-learning and skill-evaluation pipeline.
9. Approval, versioning, rollback and audit interfaces.
10. API contracts and event/job specifications.
11. Security and threat model.
12. Automated tests and end-to-end acceptance results.
13. Developer and administrator documentation.

For each major component document its purpose, ownership, interfaces, dependencies, failure modes, permissions and observability.

---

# 20. FINAL DIRECTIVE

Build NP Sprout's Knowledge Base as an **agent capability and learning system**, not merely a file-storage page.

Every agent must have its own isolated knowledge base. Agents must be able to learn from approved files, URLs, GitHub skills, connectors, MCP servers and plugins. They must review completed tasks, retain useful and verified lessons, and propose reusable skills that can be tested and approved.

Keep the UI calm and uncluttered. Remove the redundant “Supported File Types” section. Make the most important actions obvious and put technical details behind progressive disclosure.

Audit the existing code before changing it. Reuse working infrastructure. Treat external content as untrusted. Separate knowledge from skills and executable tools. Enforce permissions at runtime, not only in the interface.

**First audit. Then prototype the clean UI. Then implement ingestion, GitHub, integrations and continuous learning in phases. Test every capability against the acceptance criteria before declaring it complete.**
