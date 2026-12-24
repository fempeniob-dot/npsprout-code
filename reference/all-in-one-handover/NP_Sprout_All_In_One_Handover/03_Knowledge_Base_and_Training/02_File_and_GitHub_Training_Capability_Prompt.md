# NP SPROUT — FILE, URL AND GITHUB AGENT TRAINING
## Dedicated Ingestion, Skill Discovery, Indexing and Knowledge-Retrieval Implementation Prompt

**Purpose:** Implement the detailed capability that lets an authorized user teach a selected NP Sprout agent using uploaded files, URLs and GitHub repositories. This prompt supplements the master Knowledge Base prompt; it does not replace its UI, tenant-isolation, continuous-learning or security requirements.

---

# 1. ROLE

Act as a Staff Data-Ingestion Engineer, Document Processing Architect, GitHub Integration Engineer, Retrieval/RAG Engineer and Application Security Engineer.

Inspect the existing NP Sprout codebase and implement a production-grade ingestion and training pipeline for agent-specific knowledge bases.

The objective is to let a user select an agent, provide files/URLs/GitHub resources, review what NP Sprout extracted, and teach the agent reusable knowledge and skills with provenance and approval.

# 2. IMPORTANT DEFINITION OF “TRAINING”

For this feature, training means:
- Extracting and structuring content from user-authorized sources.
- Indexing it for agent-scoped retrieval.
- Identifying reusable instructions, workflows, examples and candidate skills.
- Creating source-grounded playbooks and test cases.
- Making approved knowledge available to the selected agent at task time.

It does not automatically fine-tune the underlying LLM weights. Never tell the user that a file or repository has fine-tuned the model. The UI may say “Train agent” as the product action, but show a concise explanation that NP Sprout is adding knowledge, skills and approved tools to that agent.

# 3. USER FLOW

Implement one short guided flow with progressive disclosure:

1. User opens a specific agent's Knowledge Base.
2. User chooses Upload files, Add URL, Connect GitHub or Paste text.
3. User selects which items to import and sees the selected target agent.
4. NP Sprout validates access and source safety.
5. The source is extracted, normalized, indexed and checked.
6. NP Sprout previews detected knowledge and candidate skills.
7. User chooses what to add to the agent.
8. Candidate skills are tested and sent for approval according to policy.
9. Approved knowledge is searchable and available to the agent.
10. The source appears in a compact source list with sync/processing status.

The default destination is the selected agent's isolated knowledge base. Allow explicit organization-wide sharing only when the user is authorized and deliberately selects it.

# 4. FILE INGESTION

## 4.1 Format coverage

Support the following common classes. Reuse existing libraries where appropriate; verify library maintenance, security and license terms before adding dependencies.

**Documents and text:** PDF, DOC/DOCX, TXT, MD/MDX, RTF, ODT, PPT/PPTX.

**Spreadsheets and data:** XLS/XLSX, CSV/TSV, ODS, JSON/JSONL, XML, YAML/YML, TOML, and Parquet where practical.

**Web formats:** HTML/HTM and RSS/Atom sources where relevant.

**Code and technical material:** Python, JavaScript, TypeScript, JSX/TSX, Java, Go, Rust, PHP, SQL, CSS/SCSS, shell scripts, Jupyter notebooks, README files, package manifests, API specifications, configuration files and common documentation formats.

**Archives:** ZIP containing supported files.

**Images and visual documents:** PNG, JPG/JPEG, WEBP and TIFF where practical. Support OCR/vision extraction for scanned documents and images when configured.

This format catalogue belongs in implementation and upload validation. **Do not show a “Supported file types” heading, file-extension badges or a long compatibility list on the main Knowledge Base page.** The main-page control should simply be “Upload files.” Show a concise error only when a specific file cannot be processed.

## 4.2 Type-aware parsing

Never flatten every format into plain text without preserving structure.

- PDF: extract text, headings, page boundaries, links and tables; preserve page citations; detect scanned/image-only pages and use OCR/vision extraction when available.
- DOC/DOCX/ODT: preserve headings, paragraph order, tables, hyperlinks, footnotes and document metadata where available.
- PPT/PPTX: preserve slide number, slide title, body text, notes and relevant image references.
- XLS/XLSX: preserve workbook and sheet names, table boundaries, header rows, cell coordinates, formulas, cached/calculated values, data types and relevant named ranges. Keep each sheet addressable; do not combine all worksheets into an ambiguous text blob.
- CSV/TSV: preserve column headers, row numbers, schema, types and table boundaries. Support large files through bounded/chunked processing.
- JSON/JSONL/XML/YAML/TOML: preserve structure, key paths, record boundaries and data types.
- Code: preserve repository path, filename, language, symbols, function/class names and line ranges where practical. Preserve relationships between docs, code and tests.
- Jupyter notebooks: extract markdown and code cells with cell order and outputs where permitted. Never execute cells during ingestion.
- ZIP: produce a manifest, safely extract allowed content recursively within strict limits, and report skipped entries.
- Images/scans: store the original image and extraction provenance, with page/region references where available.
- HTML: preserve heading hierarchy, links, canonical URL, page title and main content while filtering navigation/boilerplate where possible.

Every extracted item must be traceable to its source location: document page, slide, sheet/cell, row, JSON path, file path/line, URL/section or image reference.

## 4.3 Validation and processing limits

Implement configurable limits for:
- Individual upload size.
- Total batch size.
- Number of files per batch.
- PDF page count.
- Spreadsheet rows, sheets and workbook size.
- Archive compressed and expanded size.
- Nested archive depth.
- Extracted text size and token budget.
- OCR/vision page count.
- Processing time and retries.

Make limits configurable in admin settings and explain a failure in user-friendly language. Do not silently truncate source content. If processing is partial, clearly label it and show exactly what was skipped.

## 4.4 ZIP and file security

- Block path traversal and Zip Slip.
- Defend against archive bombs and recursive expansion.
- Enforce compressed/expanded size, file-count and recursion limits.
- Validate file signatures; do not trust filename extensions alone.
- Scan content using available malware scanning.
- Do not execute uploaded code, macros, embedded scripts or notebook cells.
- Detect secrets and sensitive material before indexing.
- Quarantine suspicious files and provide safe failure details.
- Keep original uploads in controlled object storage with tenant/agent ACLs.

# 5. URL INGESTION

Support:
- Single-page import.
- Selected-page import.
- Bounded website/documentation crawl.
- Sitemap import.
- User-authorized private sources only through an appropriate authenticated integration.

Provide controls for allowed domain/path, maximum pages, depth, refresh policy and exclusions. Respect robots.txt and applicable site restrictions. Prevent SSRF: block localhost, private address ranges, cloud metadata endpoints, unsafe redirects and DNS rebinding paths. Revalidate destinations after redirects and DNS resolution.

Store canonical URL, title, retrieval time, last-modified/ETag if available, content hash and extraction metadata. Preserve headings and URLs for citations. Show which pages were imported, skipped or failed.

When a source changes, produce a diff and re-index changed material. Do not silently alter an already-approved skill based on new website text; create a candidate revision for review.

# 6. GITHUB INTEGRATION

Implement GitHub as a first-class source for agent training.

## 6.1 Connection and authorization

Prefer a GitHub App for product-level repository access; OAuth may be used where appropriate to the existing architecture. Request the minimum permissions required. Default to read-only repository contents for training. Request write permissions only for a separately specified feature that truly needs them.

Connection flow:
1. User selects Connect GitHub.
2. Complete GitHub's official authorization/installation flow.
3. Show the organizations and repositories the user can access.
4. User selects the destination agent knowledge base.
5. User selects one or more repositories.
6. User selects branch, tag or exact commit SHA.
7. User may include/exclude folders and file patterns.
8. Preview the repository manifest and detected skill packages.
9. Run secret/security checks.
10. User confirms import.
11. Store provenance and index selected files.

Use least privilege and make it clear which repositories and permissions NP Sprout can access. Provide disconnect and access-revocation behavior. Store credentials in the secrets vault, never in the agent knowledge base.

## 6.2 What to discover in a repository

Scan selectively for:
- `SKILL.md` and other explicitly declared agent skill manifests.
- Common agent instruction files such as `AGENTS.md`.
- Repository and folder `README` files.
- `.github` guidance and repository contribution instructions.
- Workflow definitions and documented runbooks.
- Prompt templates and task recipes.
- API specifications and integration docs.
- Reference documents, examples and templates.
- Tests and fixtures that demonstrate expected behavior.
- Code that implements a reusable workflow, with its documentation and tests.

Do not assume every file in a repository is a skill. Detect candidate skill packages using manifests and folder structure, then present a preview for the user to select.

## 6.3 Importing GitHub skills

For each detected candidate skill, extract:
- Skill name and summary.
- Declared purpose and activation/use conditions.
- Agent/domain fit.
- Instructions and workflow steps.
- Reference files and templates.
- Example inputs/outputs.
- Dependencies and tool requirements.
- Scripts, if any, as inert source material.
- Tests and validation criteria.
- Safety requirements and permission needs.
- Repository URL, owner/name, branch and commit SHA.
- File paths and line references.

Create a candidate skill in the selected agent's knowledge base. Show its source provenance and a preview of what the agent will learn. Allow the user to assign the skill to one agent or explicitly share it with others.

Do not execute imported scripts automatically. If an imported skill requires a script, show the script, permissions, dependencies and expected side effects. Execution must happen only through an approved, isolated execution mechanism after explicit authorization and security review.

## 6.4 GitHub sync and versioning

- Pin imported content to a commit SHA.
- Support manual sync and optional webhooks for incremental updates.
- Validate webhook signatures and prevent replay.
- On push, identify changed/removed paths and re-index only affected files.
- Show a change summary and skill diff.
- Do not silently activate changed skill instructions.
- Require revalidation/reapproval when a change affects an active skill's steps, tool permissions or safety constraints.
- Keep version history and rollback to a previous approved commit/version.
- Provide controls for pause sync, change branch, exclude paths, force re-index and disconnect.

## 6.5 Secret and sensitive-data scanning

Before indexing, inspect for common secrets and credentials, including tokens, private keys, passwords, connection strings, `.env` files and secret-bearing configuration. Exclude these by default and notify the user at an appropriate level without revealing the secret value. Do not store secret fragments in logs, embeddings or candidate skills.

Ignore generated outputs, dependency folders, caches, binaries and build artifacts by default, with an advanced override only for authorized users.

# 7. TRAINING OUTPUTS: KNOWLEDGE, MEMORY AND SKILLS

Do not treat every imported source as executable skill instructions. Classify the extracted material:

1. **Reference knowledge:** factual or procedural source content retrievable with provenance.
2. **Skill candidate:** structured instructions that appear reusable and actionable.
3. **Workflow candidate:** a specific sequence with preconditions, actions, branches and verification.
4. **Example/test case:** sample input, expected result, fixture or evaluation.
5. **Tool documentation:** API/MCP/connector instructions, schema and safe-use details.
6. **Do-not-use/blocked content:** secrets, unsafe scripts, malicious instructions, irrelevant binary data or content that failed validation.

A skill candidate should include:
- Name, summary and purpose.
- When to use / when not to use.
- Owning agent and domain.
- Required inputs and outputs.
- Preconditions.
- Required tools and exact permission scopes.
- Step-by-step instructions.
- Decision branches.
- Expected result.
- Verification criteria.
- Error handling and rollback.
- Limitations and assumptions.
- Source references and commit/version.
- Test examples and test results.
- Version and review status.

# 8. LEARNING AND APPROVAL PIPELINE

Use the ingestion lifecycle:

`Selected → Validating → Security Scan → Extracting → Normalizing → Structuring → Indexing → Detecting Skills → Evaluating → Pending Review → Approved/Rejected → Available to Agent`

Support partial processing and retries. Keep a manifest of accepted, skipped, rejected and failed items.

The agent may use reference knowledge after it is successfully indexed and authorized. Candidate skills must not be active until the configured review and approval criteria are satisfied.

For automatic skill approval, require an explicit administrator policy with objective evidence thresholds, safety exclusions and a complete audit trail. The safe default is human approval.

# 9. RETRIEVAL AND CITATIONS

Implement agent-scoped hybrid retrieval: semantic plus keyword search, optionally followed by reranking. Enforce tenant and agent access filters before retrieval. Search results must include provenance and source locations.

When an agent uses imported knowledge, capture which source/version and passage were retrieved. Surface a short “Knowledge used” citation in task details where appropriate.

For spreadsheets, cite sheet and cell/range or table/row coordinates. For PDFs, cite page number. For slides, cite slide. For source code, cite path and line/symbol. For GitHub skill files, cite repository, commit and path. For URLs, cite the canonical page and heading/anchor.

Do not insert an entire repository or huge file into every LLM context. Retrieve only relevant sections and preserve a link to the original source.

# 10. FAILURE HANDLING AND USER FEEDBACK

For each source or file, show one clear state:
- Ready.
- Processing.
- Partially processed.
- Needs review.
- Outdated.
- Failed.
- Access revoked.

Provide concise, actionable errors, such as:
- “This PDF contains scanned pages. Text extraction is incomplete.”
- “Three files were excluded because they contain detected credentials.”
- “The repository permission was revoked. Reconnect GitHub to continue syncing.”
- “This spreadsheet exceeded the configured row limit.”

Never show a generic “Training failed” if the system knows which stage failed. Provide retry, re-upload, re-authorize or inspect actions.

# 11. OBSERVABILITY AND AUDIT

Record source ID, tenant ID, agent ID, user ID, ingestion job ID, parser/version, source version, commit SHA where relevant, processing stages, counts, warnings, errors, cost, timestamps and approval decisions.

Keep audit events separate from model reasoning. Do not log secrets or full private document contents unnecessarily.

Make reprocessing idempotent. Avoid duplicate indexing when the same file/version/content hash is imported again. If a source is updated, retain version history and make it possible to roll back or remove it.

# 12. ACCEPTANCE TESTS

1. Upload a PDF and retrieve a fact with the correct page citation.
2. Upload a scanned PDF and receive OCR/vision extraction with page provenance or a clear limitation.
3. Upload DOCX and PPTX and preserve heading/slide structure.
4. Upload XLSX with multiple sheets, formulas and tables; retrieve a value with sheet/cell provenance.
5. Upload CSV and retrieve a row with header and row references.
6. Upload a ZIP containing documents, code and nested folders; safely extract supported content and show a manifest.
7. Reject a malicious/path-traversal archive and an oversized archive safely.
8. Add a URL and retrieve content with the correct page/heading citation.
9. Block SSRF attempts and unsafe redirects.
10. Connect GitHub with least-privilege permissions and choose a repository, branch and path.
11. Detect a skill manifest and create a candidate skill with exact commit/path provenance.
12. Do not execute repository code during ingestion.
13. Detect a secret in a repository and exclude it without exposing the value.
14. Push an update to a repository and produce a diff for affected knowledge and skills.
15. Require review before a changed skill becomes active.
16. Confirm one agent cannot retrieve another agent's private source.
17. Confirm a revoked GitHub connection disables subsequent sync and access.
18. Confirm duplicate source imports do not create duplicate active content.
19. Confirm an agent can use indexed knowledge and approved skills in a real task with citations.
20. Confirm failed or unsupported ingestion stages are visible and recoverable.

# 13. IMPLEMENTATION INSTRUCTIONS

First inspect the existing NP Sprout codebase and identify reusable upload, parsing, storage, GitHub, OAuth, search and RAG components. Prepare a short implementation map and dependency report. Then implement in stages:

1. Source model and upload UI.
2. Validation/security and ingestion job pipeline.
3. Format-aware parsers and provenance.
4. URL ingestion and SSRF defenses.
5. GitHub authorization, repository selection and manifest preview.
6. Skill discovery/import and candidate review.
7. Incremental sync, webhook validation and version history.
8. Hybrid retrieval, agent-scoped access and citations.
9. Evaluation tests, audit, observability and recovery.

Use the existing stack where practical. Do not add a new vector database, parser framework or GitHub client without first checking what already exists. Keep accepted-format details out of the main UI; expose them only at the point where upload validation requires them.

---

# FINAL DIRECTIVE

Deliver a reliable system that converts user-authorized files, URLs and GitHub repository content into searchable, source-grounded knowledge and reviewable candidate skills for a specific NP Sprout agent.

The agent must be able to learn from code and documentation without executing imported code. Every learned instruction must retain provenance, every active skill must have passed the required review, and every retrieval must respect tenant and agent permissions.

Make the training pipeline transparent, secure, incremental and reversible. Do not confuse knowledge ingestion with model-weight fine-tuning.

## Official implementation references

- Model Context Protocol specification: https://modelcontextprotocol.io/specification/2026-07-28
- MCP tools: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- MCP authorization: https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
- MCP security considerations: https://modelcontextprotocol.org/specification/2026-07-28/basic/authorization/security-considerations
- GitHub App permissions: https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app
- GitHub webhook events: https://docs.github.com/en/webhooks/webhook-events-and-payloads
