# NPsprout lead-generation processing

This is an integration component of the existing NPsprout app, not a replacement app and not an agent-only tool. The admin workspace is `/admin/lead-generation`; the authenticated app endpoint is `/api/admin/lead-generation`.

## Actual state

The default processing path uses the existing app server, with no separate worker connection: direct CMS registry search; Maps candidates through the existing Google Places connection; human-confirmed website extraction; and syntax/DNS email-domain checks. Maps requires explicit per-lookup confirmation of existing API usage. Website reading uses pinned public DNS, bounded HTML reads, and no protocol fallback or automatic retry after a failure. Only two public pages are read per scan; each email retains its actual source page. Existing emails and verification evidence are preserved when re-extracting.

These are built-in alternatives, not execution of the original R/Ruby/Go/Rust repositories. DNS checks never mark an email safe; mailbox deliverability remains unverified. National snapshot import is not implemented on the app server. Original optional worker definitions below are retained for compatibility with earlier jobs, but are not installed or started by the default path. A configured Maps key is not proof of a successful live lookup. No server purchase is required for the built-in path.

## Repository use

`repositories.lock.json` pins upstream revisions. Docker builds install source archives as dependencies; no git cloning or application remote changes are used.

- `ropensci/npi`: preferred R search adapter, uses `npi_search` with the official API version and a maximum result window of 1,200.
- `adhocteam/nppes_api`: Ruby alternative, explicitly supplies API version 2.1.
- `djangorris/npi`: legacy R package installed in an isolated library because it shares the `npi` package name. Disabled for live queries until its older API and dependency compatibility are validated. It is not a separate data source.
- `nikothomas/nppes`: Rust parser for the complete monthly CMS snapshot. `bulk-filter.py` locates the actual official V2 archive link, streams all rows and checks all 15 taxonomy fields before the Rust parser loads the smaller subset. This avoids loading all providers in RAM. Parser/schema errors fail the job; they do not produce an apparently complete import.
- `gosom/google-maps-scraper`: CLI with email extraction, one concurrent crawl and one search depth. No proxies, CAPTCHA bypass, IP rotation or automatic blocked-request retries are configured. A human confirms identity before Maps facts are attached to an NPI.
- `reacherhq/check-if-email-exists`: private backend container for verification, not sending. SMTP reachability and each provider's response must be tested. Unknown/catch-all/invalid addresses are never marked safe.
- `zmh/shrinksearch`: static NYC therapist reference, not an installable current national PMHNP scraper. Not deployed or imported. Its missing declared license and data reuse conditions need review before any reuse. No paid Apify integration has been substituted.

## Optional legacy worker installation (not the default)

Use an approved Linux x86-64 host with Docker, Node 22 for the installer, sufficient RAM and disk, and permitted outbound SMTP. OVHcloud standard VPS was recommended; no purchase or recurring charge is authorized by these files. Do not select an SMTP-blocked Local Zone. A system administrator must maintain updates and backups.

From this integration directory on that host:

```sh
node install.mjs --check
node install.mjs
```

The installer builds images but deliberately does not start or publicly expose them. Supply `LEADGEN_WORKER_TOKEN`, `REACHER_TOKEN`, `REACHER_HELLO_NAME`, and `REACHER_FROM_EMAIL` through the host secret manager; never commit real values or put them in URLs. Use different long random worker/Reacher tokens. The worker token needs at least 32 characters. Then, with separate deployment approval:

```sh
docker compose up -d
```

Only `127.0.0.1:8095` on the worker host is published. Provide authenticated HTTPS ingress to that bound port before configuring `LEADGEN_WORKER_URL` (HTTPS origin) and `LEADGEN_WORKER_TOKEN` in the app's server environment. Reacher is not published and has its own header secret. Never expose Docker or mount its socket into the gateway. No worker receives access to the app database.

## Data and safety

`LeadGenProspect` is separate from existing patient inquiries, member referrals, and the shared referral library. NPI is the stable unique key. Registry refreshes preserve sales notes, status, and confirmed enrichment. All app routes require a current database-backed admin role. Worker requests require a bearer token and accept only bounded commands, not shell commands or arbitrary target URLs. Requests use argument arrays, not shell interpolation.

The worker volume stores official downloads, derived result pages and job state, not user uploads. Archive/filtered CSV intermediates are removed after successful conversion. Other artifacts expire after 30 days when a subsequent job starts. A maximum of 1,000 retained jobs and 10 pending/running jobs bounds growth; failed jobs must be inspected before restarting. Restarted in-flight jobs become interrupted, not complete. The app imports in pages with NPI upserts so restarting an import does not create duplicate prospects. An unfinished import resumes at its stored cursor.

Nationwide coverage means active NPI records in a particular monthly snapshot carrying taxonomy `363LP0808X`; it does not establish certification or practice ownership. The bulk source URL, scanned-row count and match count remain attached to the run. Invalid/unusable rows are counted as skipped. NPI-2 is an organization, never an inferred owner.

Maps candidates require manual identity confirmation. No website listed is a signal only after a confirmed Maps result, never a conclusion from an unsearched NPI record. Reacher `safe` requires explicit SMTP deliverability, excludes catch-all/disposable/risky responses, and does not guarantee delivery or establish consent. The export includes only emails checked safe within 30 days and applies all recorded suppressions. No sending feature is added.

## Verification before production

For the same-server path, run app tests, `scripts/test-lead-generation.ts`, `scripts/test-lead-generation-server.ts`, and `scripts/test-lead-generation-runtime.ts`. Server tests use Maps fixtures to avoid paid provider requests; `--live` checks public DNS and a public HTML page without writing prospect data. Separately, the optional repository workers require `test-bulk.py`. Build each container on the actual worker host; verify R/Ruby queries against CMS, one small Maps job with manual match confirmation, a permissioned email verification, and a full snapshot job with counts checked against its source. Validate worker restart/resume, request authentication, rate limits, blocked-provider failures and retention. Container definitions and unit tests alone do not satisfy this checklist. Final QA sign-off is still required before updating the published NPsprout site.
