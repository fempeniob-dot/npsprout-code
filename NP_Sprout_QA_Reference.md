### NP Sprout — Application Glossary & QA Reference

**Purpose:** Give QA a shared vocabulary, a map of the application, and a practical description of what to test. This is one reference document covering member tools, public pages, staff operations, and restricted or future-facing areas.

**Evidence status:** Prepared from the application source available in this workspace and the recorded product decisions. No browser tests, API transactions, payments, email sends, postal orders, database changes, or deployments were performed for this document. “Source-defined” means found in code; it does not mean verified on the published site. Configuration, external-service availability, and the version deployed to the QA environment must be recorded before execution.

**How to use this document:** Read Sections 1–3 first. Use Sections 4–15 as the glossary and feature reference, Section 16 for the page inventory, Section 17 for test scenarios, and Section 18 for unresolved questions. Definitions explain the product; acceptance checks describe what QA should verify, not tests that have passed.

### 1. Product definition and important distinctions

NP Sprout helps nurse practitioners establish a practice presence and develop referral relationships. Its focused member navigation centers on **My Website**, **Directory Listings**, and **My Referral Network**, supported by practice information, branding, setup guidance, and account settings. Other tools remain in the application but can be hidden from navigation, access-restricted, parked, or exposed through Admin Hub → Future roadmaps.

| Term | Definition and QA interpretation |
|---|---|
| NP | Nurse practitioner; the clinician using the application. |
| PMHNP | Psychiatric-mental health nurse practitioner; the main audience reflected in the app’s content. |
| Practice | The clinician’s business or clinical service, represented by its information, brand, website, listings, and outreach. |
| Member | A signed-in customer account. Not the same as a patient visiting the member’s public website. |
| Patient / prospective patient | A person seeking care. Public website interactions and recorded attribution relate to this audience. |
| Referral partner / referral source | A professional or organization that may refer patients to the practice. A saved contact is not proof that referrals have occurred. |
| Referral lead | A potential professional partner found through discovery or added manually. Distinguish from a patient inquiry. |
| Patient lead / inquiry | An expression of interest in care; not necessarily a booking, attended appointment, or paying patient. |
| Growth channel | A way a practice attracts attention or inquiries, such as its website, directories, referrals, reviews, or content. |
| CTA | Call to action: a button or link asking the user to take a next step, such as Publish or Request listings. |
| CRM / pipeline | Contact relationship management: saved referral contacts, relationship stages, notes, activities, and follow-ups. |
| AI-generated | Suggested content produced by an automated model. It requires review; it is not automatically factual, clinically appropriate, or published. |
| PHI | Protected health information. Use synthetic test data, not real patient identities or clinical histories. |
| HIPAA-safe / compliant copy | Product wording expressing a safety objective. Automated checks are not a legal certification or a guarantee of compliance. |
| Source-defined | A rule or capability observed in the current code. |
| Runtime-verified | Behavior exercised and evidenced in a particular running environment. Nothing in this document has this status yet. |
| Intended behavior | The product meaning or expected user outcome. When implementation is inconsistent, QA should record the discrepancy rather than silently choose a rule. |

**Do not confuse these pairs:** saved draft vs. published website; listing requested vs. listing live; email sent vs. delivered vs. opened; booking click vs. confirmed appointment; contact added vs. referral received; setup completion vs. activation completion; mastery rank vs. Growth Score; activity points vs. mailing credits; hidden navigation vs. denied access; sample data vs. actual member results.

### 2. Access, account types, and release availability

#### 2.1 Account and permission glossary

| Term | Definition / access meaning |
|---|---|
| Visitor | A person without an authenticated member session. Public marketing pages and published practice sites are separate from private workspaces. |
| Direct signup | A member who joined through the normal product signup path rather than the Academy path. |
| Academy account | An account with the Academy signup source. Learning progress can unlock tools; its initial navigation differs from a direct signup. |
| Free | The entry plan. It has quotas and can be subject to the focused setup journey. |
| Starter | A paid plan with higher quotas. It is not equivalent to Pro and can still be subject to the setup journey. |
| Pro | The higher plan. It is exempt from the setup journey, but focused-release filtering still applies. |
| Admin | A privileged operator with access to the Admin Hub. Admin privileges must not be available simply by changing a page URL. |
| Fulfillment representative / rep | A staff account that works on assigned directory requests. It is not a general administrator. |
| Disabled fulfillment account | A rep whose team access is switched off. Server-side staff checks explicitly deny this role. |
| Support agent | An admin, or a fulfillment rep with the separate support-agent permission enabled. Fulfillment membership alone is insufficient. |
| Entitlement | What a plan or account is permitted to use. Different from how much of a permitted action remains in its quota. |
| Quota | A usage allowance, such as saved contacts, daily searches, or monthly draft generations. |
| Feature gate | A restriction based on plan, learning progress, release mode, or setup progress. |
| Session | The current signed-in identity and permissions. QA should test session expiry and cross-account isolation. |
| Actor Preview / View as | Admin UI simulation of another member experience. It is not a substitute for testing with real Free, Starter, Pro, and Academy accounts. |
| Myself | Actor Preview option using the admin’s normal identity and progress. |
| New Free User | Preview actor that replays first-run experiences and simulates the setup ladder. |
| Advanced User | Preview actor representing a fully set-up Pro experience. It does not override the need to verify actual server entitlements. |

**Actor Preview caution:** The actor selection and simulated journey are designed not to overwrite the admin’s real plan or setup progress. That does not make every action inside the application a harmless simulation. Sending, publishing, editing, or deleting still needs a designated test account and controlled destination.

#### 2.2 Release-state glossary

| State | Meaning |
|---|---|
| Focused mode | Global release setting that restricts the experience to a selected feature set. The source defaults to focused mode if configuration is missing. The currently deployed setting was not queried. |
| Full mode | Broader feature set, still subject to plan and Academy rules. |
| Core member navigation | Home, My Website, Directory Listings, My Referral Network, and Settings in focused mode. Guides and Release Notes are under More. |
| Hidden from navigation | The menu entry is removed, but the route may still work. Do not report a missing menu item as an access failure without checking the intended state. |
| Coming soon | A gated informational screen for a tool unavailable in focused mode, often linking to learning or another available tool. |
| Future roadmaps | Admin navigation grouping for tools removed from the focused member menu. This label alone does not mean that every linked route is nonfunctional. |
| Parked | A route retained in code but redirected away from its member workspace. Current examples are the member Content Studio and Go Live routes. |
| Pilot | A restricted implementation intended for controlled use, such as the admin Content Studio workspace. |
| Sample / illustrative | Fictional or demonstration data. Must not be presented as verified community or customer outcomes. |
| Sandbox / test send | A controlled sending mode. It must be clearly distinguished from real delivery to a contact. Confirm the active setting before testing. |

#### 2.3 Access rules QA must preserve

The focused setup journey applies to non-exempt direct Free and Starter accounts. Admins, Pro members, and Academy-signup accounts are exempt from that journey. Academy accounts have their own learning-based access rules. In the source, completing one lesson in a mapped course can quick-unlock its tool; Home/Daily Moves uses a separate threshold of two completed courses. Release filtering is applied afterward, so a lesson or Pro subscription does not make a coming-soon tool available in focused mode.

Mapped Academy subjects include referral relationships, getting reviews, Psychology Today, community groups, building your brand, practice website, and analytics for clinicians. Market Intelligence and the standalone Templates area are Pro-only in the feature-access map. These access rules should be tested with real accounts, not inferred from menu visibility.

### 3. Setup, activation, guidance, and progress

#### 3.1 Setup journey: four actions, then complete

| Stage | Required action | Completion evidence | What becomes available next |
|---|---|---|---|
| 1 | Complete Practice Information | Nonblank practice name, at least one specialty, licensed state information, a five-digit US ZIP code, and a nonblank bio. | My Website. |
| 2 | Build and publish the website | Published website or recognized publication milestone. A saved draft alone does not complete this stage. | Directory Listings. |
| 3 | Request the first directory listing | Recognized listing-request/live evidence. This is not a requirement to wait for the publisher to make it live. | My Referral Network. |
| 4 | Add the first real referral contact | Non-sample saved contact or recognized first-referral-added milestone. | The final setup-gated tools; the journey reaches completion. |
| 5 | Setup complete | Earlier requirements satisfied in order. | Daily Moves and the post-setup Home experience are eligible, subject to other access rules. |

The journey evaluates requirements in order. Pre-existing later-stage work does not replace missing earlier requirements. The recorded product rule places Daily Moves after the full journey, not immediately after requesting a listing. The Google entry currently redirects into Directory Listings; see Sections 8 and 18.

#### 3.2 Progress glossary

| Term | Definition |
|---|---|
| Onboarding | Initial introduction and account/practice setup. Finishing an introductory screen is not automatically the same as finishing the setup journey. |
| Setup ladder / journey | The ordered four-action workflow above. |
| Required basics | The minimum Practice Information inputs that unlock My Website. Optional practice details must not block this stage. |
| Skip for now | Defers entering information. It must not falsely imply that missing required basics are complete. |
| Unlock | A feature becomes eligible after its prerequisite is met. |
| Unlock celebration | A visual confirmation of a newly available tool; not a separate entitlement or task. |
| Activation checklist | A separate business-activation calculation: practice profile, generated website, three requested listings, five contacts, and first mailed introduction. It is not the same rule as the setup ladder. |
| Activated | The activation calculation has recorded completion. QA must not substitute this status for setup-stage completion. |
| Guide me | Interactive, page-aware walkthrough pointing to controls and explaining actions. |
| Go to | Navigation/action link that can start the relevant guide immediately. |
| Guide progress | Recorded walkthrough state: started, stopped, or completed, with a step position. |
| Mastery progress | Percentage based on guide steps plus setup milestones. Viewing/completing guidance and completing real product work are distinct inputs. |
| Mastery rank | Name associated with overall mastery percentage: Newbie Marketer from 0%, Trend Maker from 20%, Momentum Builder from 40%, Referral Magnet from 60%, Practice Growth Pro from 80%. These are in-app labels, not professional credentials. |
| Next Best Action | A prioritized recommendation based on practice progress, follow-ups, and available tools. The inspected engine uses rules; do not describe it as an autonomous marketing campaign. |
| Smart nudge | A contextual suggestion or reminder. Its presence does not mean the suggested action has already run. |
| Deferred build help | Assistance offered after the member has had time to attempt the website-building flow. It is distinct from automatically building or publishing for them. |
| Onboarding recap cards | Home summaries of website and listing progress while setup remains active. Website status must distinguish draft from published; listing status must distinguish requested from live. |

**QA workflow:** Use a fresh direct Free account, complete each stage in order, reload between stages, and try the next locked route directly before and after completion. Repeat the entitlement checks with an exempt account. Confirm guides do not cover their target controls and that dismissing a guide does not complete the underlying business task.

### 4. Practice Information, Brand Kit, and Settings

Practice Information is the canonical editor for practice facts. Brand Kit is the canonical editor for visual identity and contact/booking presentation. Settings shows a read-only practice summary rather than a second full practice editor.

| Term | Definition / location |
|---|---|
| Practice Information | Full editor at `/practice-info`. Supplies facts used by the website, listings, and referral workflows. |
| Practice name | Business/practice name; separate from the member’s personal display name. |
| Display name | Member name used in greetings and account navigation. Changes should remain consistent across affected screens. |
| Specialty | A clinical focus entered for the practice; should not be invented by content generation. |
| Licensed states | States in which the clinician is licensed. A location suggestion is not evidence of licensure. |
| Service cities | Geographic areas the practice serves. Editing the primary city should preserve additional saved service cities. |
| ZIP code | US postal identifier used in setup and location-based discovery. Preserve leading zeroes. |
| NPI | National Provider Identifier used in provider identification/discovery. An NPI match is not proof of current licensure, availability, or endorsement. |
| Credentials | Professional qualifications entered for the clinician. |
| Insurance panels / insurance accepted | Insurers recorded as accepted. These are practice facts, not confirmation that a particular patient’s treatment is covered. |
| Fee model | How the practice accepts payment, such as insurance or self-pay. |
| Delivery mode | How care is delivered, such as in person or by telehealth. |
| Bio / About your practice | Descriptive practice copy. The setup minimum and the website publication minimum are different checks. |
| Brand Kit | Full editor at `/practice-brand-kit`; contains logo, brand color, contact details, tagline, and optional website/booking link. |
| Logo | Visual practice identity asset, uploaded or generated through the available flow. |
| Brand color | Primary color used to inform the practice website. |
| Tagline | Short brand statement; separate from the full bio. |
| Contact email | Public-facing practice contact address; not necessarily the sign-in address or outreach reply address. |
| Booking link | URL directing visitors to scheduling. Saving a URL does not prove the scheduling service works. |
| Website (optional) | Existing external practice site before the NP Sprout site is published. Once the generated site is published, this field is locked to its managed website reference. |
| Brand Kit completeness | Checks logo, brand color, contact email, phone number, and tagline. Website and booking link are optional for this completeness indicator. |
| Account settings | Personal/account controls, separate from practice facts. |
| Notification preferences | Member settings for supported reminders and messages. Test each setting against the actual notification type rather than assuming it suppresses every email. |
| Subscription | The Settings tab for plan/billing state. Not named Plan in the inspected current tab list. |

**Expected workflow:** Save practice facts → see the same facts in dependent screens → edit branding in Brand Kit → inspect the website draft → publish intentionally. The compact Brand Kit entry belongs under My Website, not on Home. Practice name and specialties are read-only in Brand Kit and link back to Practice Information.

**QA checks:** Required vs. optional inputs; whitespace-only values; invalid ZIPs; leading-zero ZIPs; multiple licensed states; preserving additional service cities; self-pay without insurance; display-name synchronization; uploaded asset errors; and whether saved brand changes affect a draft, a published snapshot, or live profile-linked fields. Do not assume every field uses identical publishing behavior.

### 5. Home, Daily Moves, scores, and celebrations

#### 5.1 Home and Daily Moves glossary

| Term | Definition / evidence limit |
|---|---|
| Home | `/dashboard`; combines setup or growth guidance, practice summary, Daily Moves-related UI, and an optional leaderboard. |
| Daily Move | A small marketing action suggested from a task template. It is not a medical task or a guaranteed patient-growth outcome. |
| Move template | Stored definition containing category, title, instructions, action type, points, difficulty, duration, active state, and optional Pro restriction. |
| Goal personalization | Ordering templates around the member’s preferred goal: referrals, visibility, patients, brand, or website. |
| Task category | Group such as Referral Building, Networking & Relationship, Content & Visibility, Bio & Profile Updates, Reviews & Reputation, Community Engagement, or Website & Digital Presence. |
| Action type | Stored identifier for an activity, such as referral research, intro email, follow-up, drop-by, or NAP check. Multiple templates can share an action type. |
| Completion / action log | Recorded marketing activity with completion state and points. Marking an activity complete is not external proof it actually occurred. |
| Points | In-app activity rewards. They are not cash, card credits, or billing credit. |
| Streak | Consecutive activity days as calculated by the relevant endpoint. Several implementations exist and need reconciliation testing. |
| Multiplier | A streak-based adjustment to base activity points. |
| Surprise bonus | An additional probabilistic points reward. Tests must not expect it on every completion. |
| Streak freeze | Stored protection intended to preserve momentum after a missed day. End-to-end preservation is not established by the existence of a freeze balance. |
| Repair window | The streak API can report a repairable state for 24 hours after it records a break. A complete, functioning repair UI has not been verified. |
| Milestone | A recorded achievement such as a first action, a published website, or a streak threshold. |
| Win / celebration | UI acknowledging an achievement; may offer sharing. It does not itself verify patient or revenue results. |
| Leaderboard | Optional Home ranking panel. The inspected data is illustrative and labeled “Sample community data,” not real member performance. |

**Daily Moves use cases:** Help a member decide what to do next; align tasks to a preferred growth goal; encourage repeated activity; acknowledge progress; and provide a post-setup next action. These are intended benefits, not measured retention or growth claims.

**Important correction to earlier descriptions:** The welcome copy says “2–3” tasks and “under 15 minutes.” The task API selects up to six templates, contains no total-duration budget, and does not rotate them by calendar day. The current DailyMovesClient renders the welcome and celebration components but does not render the task list or attach its completion function to task controls. Treat the visible task workflow as an unresolved QA item. Do not use “2–6 tasks in under 15 minutes” as an acceptance rule or claim it is working.

#### 5.2 Metrics glossary

| Metric | Meaning and interpretation |
|---|---|
| Practice Growth Score / transformation score | Weighted 0–100 score based on foundation milestones, growth-channel signals, activity depth, and Academy progress. Not a revenue forecast, clinical quality score, or pure setup percentage. |
| Foundation component | Growth Score contributions from onboarding, first bio, and first move. |
| Channel activation | A recorded signal that a channel has been used. Some signals accept historical milestones, so “active” does not always mean currently externally verified. |
| Momentum | Growth Score contributions from contacts, content, and streak milestones. |
| Academy mastery component | Growth Score contribution from lesson-completion proportions; different from setup-guide mastery. |
| Score phase | Growth Score band: Foundation 0–20; Building 21–45; Growing 46–70; Thriving 71–90; Mastery 91–100. |
| Score delta | Change against a stored historical score, using an older snapshot or an earliest available fallback. It is not always a full seven-day comparison for a new account. |
| Personal best | The implementation marks a positive score at least equal to the prior maximum; a tie can qualify. |
| Profile Strength | Separate 0–100 completeness/milestone score, capped at 100. Not interchangeable with Growth Score. |
| Website views | Recorded page views. Not necessarily unique people. |
| Booking clicks | Clicks on booking actions. Not confirmed appointments. |
| Phone clicks | Clicks on call actions. Not completed phone conversations. |
| Contact events | Recorded contact interactions; interpret according to the instrumented action, not as automatic patient conversion. |
| Directory clicks | Visits through a tracked directory link. Not proof the directory listing is verified or that a patient booked. |
| Inquiry Pulse | A self-reported inquiry bucket, such as none or a range. It is not an exact count imported from a clinical system. |
| Estimated patient value | Value entered for attribution records. Not verified collections or accounting revenue. |
| Referral conversion rate | Current contacts in the Referring stage divided by total contacts, rounded to a percentage. Not a time-based funnel conversion analysis. |
| Average touchpoints | Recorded contact activities divided by contact count, rounded to one decimal place in the inspected calculation. |
| Time saved | An estimate calculated as monthly contact activities multiplied by ten minutes. Not measured user time saved. |
| Contact health score | A relationship-management heuristic using recency, activities, stage, and contact completeness, capped at 100. Not clinical health. |
| Partner score | Ranking formula: referrals received × 10 + replies × 3 + up to seven touches. Different from lead grade and contact health. |
| Lead grade | Evidence/completeness score from public-source enrichment, capped at 95. “Verified” from 85, “Worth a try” from 60, otherwise “Needs more info.” Not a probability of successful outreach. |
| NAP score | Name/address/phone consistency measure for listings. It is not a Google ranking. |
| Website health score | Automated report of selected website issues. It is not a complete accessibility, security, legal, or clinical review. |

**Source-defined Growth Score weights:** Foundation 20, channel activation 30, momentum/depth 25, Academy progress 25. QA should validate the individual earned conditions rather than assume every feature contributes equally. Hidden or parked features can still appear in the underlying score inputs; this requires product review.

### 6. My Website

**Location:** `/website-builder`, with a separate premium workspace at `/website-builder/premium` where eligible. **Primary use case:** Turn confirmed practice information into a reviewed public practice website.

| Term | Definition |
|---|---|
| Theme / template | Starting design and content arrangement. It is not the final published website. |
| Your focus | Wizard step for conditions/specialties and audience. |
| Your details | Wizard step for essential practice information. |
| Review & build | Wizard step for reviewing the preview and inputs before generation. |
| Your theme bar | Persistent theme control with Full preview, Change or keep, and Start blank instead. Switching themes should retain answers and the current step. |
| Start blank | Exit the guided generation path for the advanced editor; not an instruction to delete an existing site without warning. |
| Draft | Editable, saved or unsaved website work not necessarily visible to public visitors. |
| Starter copy | Initial draft content; separate from a later AI rewrite or manually reviewed text. |
| Write with AI | Drafting/rewrite assistance, subject to access and quotas. It is not publication. |
| Editor canvas | The editable website representation inside the builder. |
| Build / Design / Pages & Reviews / Settings / Site | Horizontal workspace navigation areas. Site is a dropdown rather than a permanent left-side rail. |
| Section | A page block such as hero, about, services, FAQ, or contact. |
| Hero | The first prominent website section, usually containing a headline and primary action. |
| Service page | A separate page describing a service, with its own slug and publication state. |
| Slug | URL-safe identifier for the practice site or service page. It must be unique in the appropriate scope. |
| SEO title / description | Search-preview metadata. Filling them does not guarantee ranking or indexing. |
| Alt text | Text describing an image for accessibility and fallback use. |
| Focal point | The important image area preserved when cropping at different screen sizes. |
| Booking embed | Scheduling experience placed within the page, as distinct from an external booking link. Availability and provider behavior require testing. |
| Sticky booking | A booking action intended to remain conveniently visible during scrolling. |
| Publish | Make the appropriate reviewed draft snapshot available to public visitors. |
| Published snapshot | Saved version served publicly; distinct from later draft edits. Some profile-linked fields require separate verification. |
| Unpublished changes | Draft differences not yet pushed to the public snapshot. |
| Compare | Review draft vs. published differences before publishing. |
| Revert field | Restore one field to its published value; not necessarily restore the whole site. |
| Save draft | Persist work without intentionally publishing it. |
| Version | Stored site snapshot available for recovery/comparison. Not the same as the app’s deployment build. |
| Undo / redo | Navigate editing history; verify persistence and scope rather than assuming it covers every operation. |
| Quality check | Automated check for selected content, formatting, or factual issues. |
| Blocking issue | A problem classified as an error that prevents the applicable publishing action. |
| Warning / Worth checking | Advisory issue that warrants review but is not necessarily a publishing blocker. |
| Publish bar | Compact status/actions area with outstanding items, quality checks, comparison, and the embedded Brand Kit row. |
| Floating publish pill | Bottom-center control shown when the main publish bar is off screen. Must agree with the main bar’s state. |
| Mobile view | Forced preview on screens narrower than 768 pixels. Desktop/mobile/split toggles are hidden there; the prior choice is retained when widening. |
| Existing website link | Optional external site shown in the banner only after the app’s link check accepts it. Do not mistake it for a newly published NP Sprout website. |
| Custom-domain request | A recorded request to use a member-provided web address. Requested and connected are distinct stored states; actual connectivity is outside this source review. |

**Source-defined publication readiness:** The inspected checklist requires name, hero, about, services, and contact. Its current checks accept a name from account/profile fields, a headline of at least eight trimmed characters, an About section of at least eighty trimmed characters, at least one nonblank services line, and either phone or email. Photo, insurance, and booking are additional checklist items. Readiness also checks blocking quality issues. The label “name & credentials” is stricter than the implementation’s name-presence check; flag this difference.

**Expected workflow:** Choose a theme → Your focus → Your details → Review & build → generate → review and edit → satisfy required checks → publish → inspect the public practice page → edit again and verify draft/public separation. Theme changes must not reset the wizard answers. Public `/site/...` links redirect to `/practice/...`.

**QA emphasis:** Save failures, refresh/resume, conflicting edits, invalid slugs and links, empty services, long text, image errors, phone layout, draft/public differences, shared profile changes, and whether first publication and republishing enforce equivalent readiness rules. A format-valid booking link is not an end-to-end scheduling test.

### 7. My Referral Network: discovery, contacts, enrichment, and pipeline

**Location:** `/referrals`. The workspace groups finding/managing partners and reaching out. Supported deep links include discover, contacts/list, pipeline, follow-ups, and send/mail variants.

| Term | Definition |
|---|---|
| Discover | Find potential partners before saving them as contacts. |
| Find referral partners | Search action feeding the discovery results and filters. |
| Verified providers | Registry-backed result category, identified by NPI in the inspected UI. “Verified” here has a different meaning from the enrichment grade label. |
| Nearby practices | Practice/place results associated with the chosen search location. |
| Partner types | Suggested categories of potential partners. A category recommendation is not an identified, verified individual. |
| Location picker | State/city/ZIP controls used to scope searches. Search location and licensed service states are separate concepts. |
| Saved contact / Contacts | A potential or existing partner persisted to the member’s private contact list. |
| Sample contact | Demonstration contact marked as sample. It must not satisfy the first-real-contact setup requirement. |
| Contact detail / contact sheet | View of one contact’s information, notes, activities, outreach, and follow-up context. |
| Pipeline | Board grouping contacts by relationship stage. |
| To Contact | Saved prospect not yet marked as contacted. |
| Contacted | Initial contact has been made or recorded. |
| Warm | Relationship has progressed beyond a cold introduction; not proof of a patient referral. |
| Referring | Contact marked as actively referring. Record actual referral-received activity separately. |
| Touchpoint | Recorded email, call, meeting, visit, card, or another interaction. |
| Referral received | A specific logged activity stating that the partner referred someone. |
| Follow-up due | A relationship needing another action according to scheduling or staleness rules. Home and pipeline calculations differ; see open questions. |
| Last contacted | Timestamp of the most recent recorded outreach. |
| Next follow-up | Scheduled date/time for another touch. |
| Stale contact | Relationship without recent activity, commonly evaluated around a fourteen-day threshold in inspected logic. |
| Follow-up nudge | Suggested next action, urgency, reason, and possible draft text. |
| Network map | Visual representation of contact relationships; not a separate verified provider registry. |
| Export CSV | Tabular export of contacts. Verify ownership, field accuracy, and proper escaping. |

#### Enrichment glossary

| Term | Definition / QA implication |
|---|---|
| Enrichment / Find email & phone | Search for additional contact information from external/public sources. Absence of a result is not permission to invent a value. |
| Manual enrichment | User-triggered lookup for one contact. |
| Bulk enrichment | Lookup requested for selected contacts. |
| Auto enrichment | Background lookup initiated by a saved-contact workflow. |
| Candidate field | A proposed email, phone, website, address, or NPI value with provenance. |
| Evidence / provenance | Source, URL, confidence, and other details explaining why a proposed value was returned. |
| Confidence | High, medium, or low assessment of a candidate match. It is not a guarantee. |
| Business-named email | Business-domain email associated with a named person. |
| General business email | Shared practice/office mailbox, not necessarily the named provider’s direct address. |
| Personal email | Address classified as personal; must not be silently represented as a verified business mailbox. |
| Mail-domain check | Evidence that an email domain accepts mail. It does not prove a specific recipient exists or will read the message. |
| Review | Candidate waiting for a decision. |
| Verified candidate | Candidate considered sufficiently supported by the lookup’s evidence rules; not necessarily applied to the contact. |
| Applied | Candidate accepted into saved contact details. |
| Rejected | Candidate declined and not intended for application. |
| Shared lead library | Reusable public-source facts about a provider, separate from a member’s private notes and typed data. |
| Partial result | Lookup finished with some information missing. |
| Enrichment run | A lookup job with status queued, running, done, failed, or skipped. |
| Address suggestion | Proposed address awaiting review/verification; different from a complete and mail-ready address. |

**Expected workflow:** Choose location → search → inspect source category and identity → request missing details if needed → review evidence → save the intended contact → set stage/notes → take an outreach action → record outcome → follow up. Candidate acceptance and rejection must persist after reload and must not affect another member’s contact.

**QA caution:** The discovery UI calls a per-card enrichment endpoint that was not present in the inspected route inventory. This is a specific source-level concern, not a confirmed deployed failure; test that button before accepting discovery enrichment. Saved-contact enrichment routes do exist.

### 8. Directory Listings and Google presence

**Location:** `/listings`. **Use case:** Choose the channels on which the practice should appear, submit a request, and follow fulfillment and verification progress.

| Term | Definition |
|---|---|
| Directory / publisher / channel | External site or platform displaying a practice listing. The code contains separate channel and publisher catalogs. |
| Standard listing | Channel in the free/standard tier of the current directory catalog. |
| Premium listing | Channel categorized as paid/premium. This classification is separate from the member’s subscription plan. |
| Premium listings for free | Product grouping allowing selected premium channels on all plans. The current allowlist contains Psychology Today. This does not establish that an external publisher waives its own fees. |
| Social channel | Social-media entry in the directory/channel catalog. Selection is not proof of automatic social publishing. |
| Enable / turn on / request | Opt into a directory and create or retain its fulfillment state. It does not immediately create a verified external listing. |
| Disable / turn off | Stop the request preference; non-live work can be paused. Existing live listings are not necessarily removed from external publishers. |
| Listing intake | Information submitted to support done-for-you listing work. |
| Self-service lane | Member performs the publisher steps. |
| Assisted lane / done for you | Staff handles the request using the supplied practice information. |
| Copy pack | Reusable listing text generated from practice facts, with publisher-specific variants. |
| Publisher field limit | Maximum permitted length for a publisher’s field. Truncation must not corrupt essential facts. |
| Assignee | Staff member responsible for a listing request. |
| Needs you / needs NP action | Work is blocked on the member, for example verification or missing information. |
| Evidence URL / profile URL | Link supporting a listing’s existence or status. A status label without evidence is not enough for a verification test. |
| Listing audit | Check whether the practice appears at the expected publisher and whether details agree. |
| NAP | Name, address, and phone consistency across listings. |
| Drift | Previously consistent listing information has changed or no longer matches. |
| Tracked link | App link recording the source of a click before forwarding the visitor. |
| Listings mailbox / alias | Dedicated address used for directory-related communication. Not the member’s login email or referral outreach inbox. |
| Catch-all forwarding | Mail handling for addresses within the listings-mail workflow. Delivery and privacy require an authorized controlled test. |
| Directory account credentials | Publisher login details managed by staff where applicable. They must not appear in screenshots, logs, exports, or ordinary member responses without the intended permission. |
| Google Business Profile / GBP | Google’s business presence used in the Google listing workflow. |
| Google readiness | Questionnaire/tracker for existing profile, verification, office type, address concerns, and recommended setup path. |
| Service-area business | A business serving customers in an area, as used in Google workflow terminology. The app’s recommendation is not proof of publisher eligibility. |
| Verified Google profile | External verification state. Completing an app checklist does not itself verify a profile with Google. |

#### Listing statuses

| Stored status / label | Meaning QA should distinguish |
|---|---|
| `not_started` | No work recorded yet. |
| `assist_requested` / Requested | Member has asked for assistance. |
| `in_progress` / `assist_in_progress` | Work underway; neither means externally live. |
| `submitted` | Submission recorded; publisher approval or verification may still be outstanding. |
| `needs_np_action` / Needs you | Member action required before progress can continue. |
| `live` | Listing recorded as live; verify the evidence and identity. |
| `paused` | Work suspended. |

The current free standard-listing cap is 15. The separately allowed free-premium channel does not count toward that cap. Other catalog entries and legacy publisher rules need reconciliation where they differ. The old `/get-found-on-google` route forwards to `/listings?tab=google` and preserves other query parameters.

**Expected workflow:** Complete the setup prerequisite → request listings from Home’s in-place dialog or the full directory page → see the same request in Listings Ops → staff takes ownership → respond to any member-required action → verify the correct listing → show a supported live state. Requesting a listing completes the relevant setup action without waiting for live status.

### 9. Email outreach, inbox, and sequences

**Location:** My Referral Network → Mail/Send → Email; sequence management also has `/follow-up-sequences`.

| Term | Definition |
|---|---|
| Outreach | Communication aimed at building a referral relationship. Not unsolicited patient marketing using clinical data. |
| Intro email | Initial message introducing the clinician/practice to a potential partner. |
| Composer | Interface for choosing recipients, subject, body, format, and send action. |
| Merge field | Placeholder replaced with contact or practice information. Unresolved merge fields must not reach recipients. |
| Plain email | Non-branded default format. |
| Branded email | HTML layout carrying practice identity; the plan-limit configuration reserves this format for Pro. |
| Format downgrade | A requested branded format is replaced by an allowed format. UI and send result should explain the change. |
| Reply-to | Address where recipient replies are directed. Different from the visible sender and the member’s sign-in email. |
| Outreach mailbox | Per-member mailbox used for referral email conversations. |
| Inbox | Received outreach replies and conversation threads. Distinct from support and listings inboxes. |
| Queued | Send accepted for processing but not yet confirmed sent. |
| Sent | Message handed to the sending system; not proof of delivery or reading. |
| Delivered | Delivery event recorded; not proof the named clinician saw it. |
| Opened / clicked | Tracking events. Privacy protection, scanners, and blocked tracking can affect them. |
| Replied | Reply associated with the conversation/contact. |
| Bounced | Delivery failed or was rejected. |
| Unsubscribed | Recipient opted out. |
| Suppression | Block preventing outreach to an address, globally or for a member. |
| Test email | Controlled send marked as a test; should not inflate real campaign outcomes. |
| Sequence | Reusable ordered follow-up plan. |
| Sequence enrollment / run | One contact executing a sequence; distinct from the reusable template. |
| Step | One action in a sequence, with scheduling and completion state. |
| Send window | Allowed time range for processing scheduled outreach. Time-zone behavior must be verified. |
| Skip-recent rule | Avoid contacting someone too soon after prior outreach. |
| Active / paused / completed / cancelled | Execution states exposed by sequence management. Completion is not equivalent to a successful reply. |
| Step history | Audit of what happened in a run, including skipped or unsuccessful work. |

**Expected workflow:** Select an owned contact → prepare/review message → preview merged content → verify test/live mode → send to an approved test mailbox → inspect send state → receive a controlled reply → confirm correct thread/contact association. For a sequence, enroll a test contact, validate timing, pause/resume, and test reply/opt-out/bounce handling before any real outreach.

**Safety acceptance criteria:** No sending to suppressed contacts; no cross-member inbox access; no duplicated sends from repeated submission; no silent success when delivery fails; no unresolved merge fields; no auto-send merely because a draft was generated. These are QA requirements, not a claim that every safeguard has been executed.

### 10. Handwritten mail, postcards, and credits

| Term | Definition |
|---|---|
| Handwritten mail | Physical postal outreach within the referral workflow. Separate from email. |
| Smart Postcard | Printed handwriting-style postcard. It is not written with a real pen. |
| Premium Note Card | Note card described by the implementation as real pen-and-ink robotic handwriting in an envelope. Provider fulfillment still requires verification. |
| Card Studio / Postcard Studio | Design, message, recipient, and preview workflow for physical outreach. |
| Mail campaign | Bulk-mail system associating pieces with contacts and batches. |
| Mail batch | Group of campaign pieces submitted together. |
| Card order | Separate Card Creator order record. Do not merge its counters/statuses with MailCampaign without checking the intended mapping. |
| Mailing address | Recipient street, city, state, and ZIP required for the selected mail workflow. A contact’s city alone is not mail-ready. |
| Proof | Preview or provider proof showing how the piece should appear. Not evidence it was mailed. |
| Stationery / handwriting style | Visual choices for the physical message. |
| Card credits | Member balance used for physical-mail spending. Different from Daily Moves points and platform billing credits. |
| Credit transaction | Purchase, spend, bonus, or refund entry with the resulting balance. |
| Saved draft | Prepared piece not submitted for physical fulfillment. |
| Test send | Non-production/test-mode submission. Must not be described as a real postal delivery. |
| Printing / being written | Fulfillment processing states. |
| Written, ready to mail | Production completed but mailing not yet established. |
| In the mail | Recorded mailing state. The label map also renders provider `complete` this way, not as Delivered. |
| Delivered | Recorded delivery state; QA must inspect whether it is provider-backed or manually entered. |
| Needs attention | Failed/problem state requiring investigation. |
| Cancelled | Cancelled submission/workflow state. Confirm whether cancellation occurred before external fulfillment. |

**Expected workflow:** Choose approved recipients → validate addresses → choose piece type/design → review message/proof → check available credits → submit only with authorization → see one debit and an order reference → track the provider-backed status. Use a test mode for QA unless the owner explicitly authorizes a paid real mailing.

### 11. Learning, reviews, and extended growth tools

These areas are included for completeness. Their presence in code or an admin roadmap does not prove general member availability.

| Feature / term | Definition and QA focus |
|---|---|
| Growth Academy (`/learning`) | Signed-in learning area with courses, lessons, progress, quizzes, and certificates. Hidden from the normal focused menu but used by Academy accounts and admin roadmap links. |
| Public Academy (`/academy`) | Marketing/catalog entry, separate from a learner’s private progress. |
| Course | Ordered collection of lessons on a growth topic. |
| Lesson | Learning unit with content, takeaways, and possible tool spotlight/quiz. |
| Quiz attempt / score | Recorded assessment attempt/result. Verify completion rules from the actual course flow rather than assume a pass threshold. |
| Quick unlock | One completed lesson in a mapped course can unlock its tool, subject to other access rules. |
| Course certificate | Shareable record associated with course completion. Not automatically a professional license or continuing-education accreditation. |
| Program certificate | Completion credential for a configured grouping of courses; separate from a single-course certificate. |
| Badge tier | Foundation, specialist, or mastery label associated with program credentials. |
| Share token | Identifier used by the public certificate URL; invalid tokens should not expose unrelated records. |
| Growth Guide (`/growth-guide`) | Educational guidance connecting marketing concepts and product actions. |
| Grow My Practice (`/grow`) | Additional journey/growth surface retained in the route inventory, not a core focused navigation item. |
| Reviews / Review Booster (`/reviews`) | Tools for requesting Google reviews, drafting replies, and collecting private feedback. It remains allowed by focused feature rules but is moved to admin Future roadmaps navigation. |
| Review request | Draft request copied/sent through the appropriate workflow. Generating the text does not mean a review exists. |
| Review reply | Suggested response to a published review; must not reveal patient treatment details. |
| Private feedback | Feedback collected outside a public review listing. Not equivalent to a Google review. |
| Testimonial | Quote used on a site or marketing surface. Must not present starter/sample content as a real patient endorsement. |
| Psychology Today Optimizer (`/psych-today`) | Profile-copy and visibility tool, coming soon in focused mode. Separate from requesting a Psychology Today directory listing. |
| PT | Psychology Today, when used in profile/optimizer labels. |
| Headline / first-line hook | Opening profile text intended to make the practice relevant to the reader. |
| ZIP rotation / listing area | Changing or comparing profile service-area ZIPs. Not changing licensure or guaranteeing search rank. |
| Competition capture | Recorded competitor/profile observations used for comparison. |
| Location exploration | Analysis of another location; must remain distinct from the practice’s saved licensed states. |
| Write My Bio (`/bio-generator`) | Dedicated bio-generation tool, coming soon in focused mode. Website About editing is a separate available workflow. |
| Community Groups (`/community-groups`) | Discovery/engagement guidance for local or professional communities; coming soon in focused mode. |
| Content (`/content`, `/social-content`) | Legacy content-generation surfaces, coming soon in focused mode. |
| Content Calendar (`/content-calendar`) | Planned content entries with dates/statuses. A scheduled entry is not proof a social provider posted it. Coming soon in focused mode. |
| Ask the Coach (`/growth-advisor`) | Practice-growth advisory chat; coming soon in focused mode. Different from Ava support and the website editing assistant. |
| My Results (`/analytics`) | Broader marketing-results surface, coming soon in focused mode. Separate from website-specific metrics and referral statistics. |
| Market Intelligence (`/market-intelligence`) | Market/competitor exploration. Pro-gated in feature rules; linked under admin Future roadmaps rather than the focused member sidebar. |
| Opportunity score | Heuristic/analysis of a location’s potential. Not a guaranteed patient-volume or revenue forecast. |
| Competitor profile / market alert | Stored comparison information or change notice, subject to data freshness and source quality. |
| Lead Attribution / Where Patients Come From (`/lead-attribution`) | Records the source associated with a patient outcome; moved to admin Future roadmaps navigation. |
| Attribution channel | Referral partner, Psychology Today, Google Business, social media, website, community group, word of mouth, insurance panel, or other. |
| Templates (`/templates`) | Standalone outreach template library, Pro-gated in the feature map. Do not infer that every template embedded inside another tool has the same access rule. |

**QA workflows:** Resume a lesson and validate saved progress; finish the actual course requirements before accepting a certificate; test invalid certificate links; distinguish review drafts from posted reviews; test source/period filtering for attribution; and verify coming-soon behavior in focused mode before trying full-mode feature tests. Owner approval is required before changing a global release setting.

### 12. Content Studio pilot and parked experiences

The app uses “Content Studio” for more than one surface. QA must identify the route before assigning a defect.

| Surface / term | Definition |
|---|---|
| Legacy Content Studio label | Marketing/feature label associated with `/content` and the social-content gate. Coming soon in focused mode. |
| Member Content Studio (`/content-studio`) | Parked member route that currently redirects to Home. |
| Go Live / Launch Center (`/launch`) | Parked member route; not a synonym for the active website Publish action. |
| Content Studio roadmap | Admin plan at `/admin/future-roadmaps/content-studio`. |
| Admin Content Studio workspace | Restricted pilot at `/admin/future-roadmaps/content-studio/workspace`. |
| Draft revision | Versioned content payload; concurrent edits must not overwrite a newer version silently. |
| Needs review | Draft awaiting review. |
| Blocker | Safety/factual issue that cannot be dismissed through the warning-dismissal path. |
| Warning | Review issue that may require an explicit reason to dismiss. |
| Attestation | Reviewer’s explicit confirmation required for approval or manually marking content posted. |
| Ready to post | Approved draft eligible for permitted copy/export/manual-post actions. Not provider-confirmed publication. |
| Mark posted | User attestation of posting. The live pilot explicitly does not confirm posting with an external social provider. |
| Rejected | Draft declined with a reason; terminal/read-only behavior applies in the inspected transition logic. |
| Archived | Draft removed from the active working view, with restore behavior distinct from deletion. |
| Facts hash | Internal reference tying approval to the practice facts reviewed. A facts change can require renewed review. |
| Audit trail | Record of versioned edits, approvals, rejections, and other actions. |

**QA workflow:** Create/generate a draft → inspect safety flags → edit → review → attest and approve → copy/export or manually mark posted → verify audit history. Test stale versions, incomplete practice facts, unresolved placeholders, non-dismissible blockers, restored drafts, and ordinary-member denial. Do not test this as a public automatic social publisher.

### 13. Support, knowledge, and staff operations

#### 13.1 Support glossary

| Term | Definition |
|---|---|
| Ava | Product-support assistant using support knowledge. Different from Ask the Coach and the website editor assistant. |
| Knowledge Base | Articles and source material used to support answers; admin entry at `/admin/knowledge`. |
| Support article | Help text with category, audience, publication state, keywords, and helpfulness feedback. |
| Knowledge source | Uploaded or crawled source used by support. Merely uploading it does not mean processing completed. |
| Processing / ready / failed | Source-ingestion states. |
| Source passage / chunk | Searchable excerpt of a knowledge source. |
| Citation | Reference supporting an assistant answer. It should actually support the claim and be accessible to the intended reader. |
| Ava-enabled source | Source included in assistant retrieval. Disabled sources should not continue to be used as active guidance. |
| Recrawl | Refresh of a web knowledge source. A configured schedule does not establish that a recent run succeeded. |
| Talk to a human / handoff | Escalation from automated help to a support conversation. |
| Waiting | Conversation awaiting staff handling. |
| Active | Conversation being handled. |
| Closed | Conversation marked finished; not deletion of its history. |
| Claim / assign | Staff takes ownership of a conversation. |
| Internal note | Staff-only content that must not appear in member chat or member emails. |
| Presence | Online/away/offline indicator based on recent staff activity; not a service-level promise. |
| Read/unread | Whether the appropriate party has viewed the latest messages. |
| Rating / helpfulness | Feedback on a conversation or answer, distinct from a public patient review. |
| Support Inbox (`/support`) | Staff support workspace; not a public help article page. Access should be checked at the data boundary as well as the screen. |

**QA workflow:** Member asks a supported question → answer cites the right source → member requests a person → authorized agent sees and claims it → reply appears in the correct member thread → internal note remains private → close and inspect history. Test unsupported questions, outdated knowledge, agent permissions, source failures, and unauthorized conversation IDs.

#### 13.2 Admin Hub and fulfillment glossary

| Area / term | Definition and QA purpose |
|---|---|
| Admin Hub | Operator console. The `/admin` landing redirects to Listings Ops. |
| Listings Ops | Directory-request queue, assignments, status updates, evidence, and operational settings. |
| Queue | Requests awaiting or undergoing work; must reflect current status and assignment. |
| Member-visible update | Message intended for the member, separate from internal staff notes. |
| Fulfillment workspace (`/fulfillment`) | Staff view for handling listing work. Test assigned access and disabled-rep restrictions. |
| People | Member/operator management and member-health views. |
| User health score | Admin engagement/risk indicator, not the clinician’s medical health and not the member’s Growth Score. |
| Gap Finder | Geographic exploration of provider supply and opportunity. Separate from member Market Intelligence. |
| Prescriber / Rx lens | Provider grouping for psychiatric prescribers in Gap Finder. |
| Therapist / Tx lens | Provider grouping for therapists in Gap Finder. |
| Referral-pool lens | View oriented around potential referral supply. |
| Snapshot / vintage | Reference dataset version, not necessarily current live provider status. |
| Live feed | Lookup distinct from the background map snapshot. The two can differ in geography and freshness. |
| Smart ZIP plan | Location recommendations classified as Core, Expansion, Telehealth, Maintain, Deprioritize, License needed, or Out of scope. These are planning labels, not legal or revenue guarantees. |
| Money | Admin orders/financial operations area, not the member points dashboard. |
| Admin Settings / config | Global controls and operational options. Changes can affect all accounts. |
| Behavioral trigger | Rule responding to member behavior; used for nudges/engagement. Triggered does not necessarily mean delivered. |
| Roadmap | Internal product plan. Admin-only; ordinary members are redirected away from the internal roadmap. |
| Future roadmaps | Admin grouping for selected extended tools and the Content Studio plan. |
| Onboarding funnel | Aggregate step progression/drop-off view. Not the same as an individual’s setup gate. |
| Engagement analytics | Admin reporting on use/activity; retained routes may not appear in the current menu. |
| Growth Intelligence | Additional internal insights surface retained in code. |
| Playbook | Internal growth guidance/strategy surface. |
| Audit log / listing event | Trace of staff/member actions and status changes. Sensitive values must not leak into it. |
| Pulse / queue badge | Notification of waiting/new work. A badge is not evidence a request has been handled. |

### 14. Plan limits and billing vocabulary

These are **application quota constants**, not a statement of current subscription prices or external-provider charges. The active account plan, endpoint enforcement, marketing copy, and support knowledge must be compared during QA. A constant alone does not prove all routes enforce it.

| Limit | Free | Starter | Pro |
|---|---:|---:|---:|
| Saved referral contacts | 15 | 75 | Unlimited |
| Discovery searches per day | 3 | 15 | Unlimited |
| AI intro/follow-up drafts per month | 10 | 25 | Unlimited |
| Website AI image generations per month | 0 | 20 | Unlimited |
| Included cards per quarter | 0 | 0 | 25 |
| Outreach emails per day | 10 | 15 | 25 |
| Branded email format | No | No | Yes |
| Simultaneous sequence enrollments | 10 | 30 | 100 |
| Member-created sequences | 1 | 3 | Unlimited |
| Contact enrichments per day | 5 | 15 | 30 |

Manual, bulk, and automatic contact enrichment are intended to share the daily allowance. Single outreach sends and sequence sends are intended to share the email cap. Unlimited in one category does not mean unlimited in another; for example, Pro email sends still have a daily cap.

| Term | Definition |
|---|---|
| Checkout | Purchase/subscription flow. Opening it is not proof payment succeeded. |
| Payment confirmation | Verified payment outcome, distinct from a browser success screen. |
| Subscription status | Stored state such as active, trialing, past due, canceled, unpaid, or incomplete. |
| Plan entitlement | App plan used to determine access. Must agree with confirmed billing state. |
| Cancel at period end | Cancellation instruction taking effect at the end of the recorded billing period, not necessarily immediate loss of access. |
| Webhook | Provider-to-app event used to update billing or delivery state. A retry must not duplicate credits, subscriptions, or orders. |
| Idempotency | Repeating the same request/event does not repeat its business effect. |
| Card-credit purchase | Purchase of mailing balance, not purchase of Daily Moves points. |
| Quota reset | Start of a new usage period. Confirm the application’s time zone and boundary behavior. |

Use authorized sandbox transactions only. Prices and refund policies are intentionally not inferred from old help text, because some inspected support articles conflict with current quota and navigation code.

### 15. Common UI and QA terminology

| Term | Definition |
|---|---|
| Sidebar / navigation | Main links for the current account and release mode. |
| More / More tools | Collapsed navigation group; a hidden group is different from a denied feature. |
| Tab | Sub-view within a workspace. Deep links should open the correct tab. |
| Accordion / collapsible section | Content that expands and collapses in place. |
| Dialog / modal | Overlay requiring a focused interaction. Focus should move into it and return to its trigger on close. |
| Drawer / sheet | Side-panel detail or editing interface. |
| Toast | Temporary success/error feedback. A success toast must correspond to a successful action. |
| Empty state | Useful message and next action when there are no records. |
| Loading state | Explicit feedback while data/action processing is pending. |
| Error state | Honest failure feedback with a safe next step. Not an empty list disguised as success. |
| Deep link | URL opening a specific record, tab, or guide. |
| Responsive layout | UI adapting to screen size without inaccessible controls or unintended overflow. |
| Dirty / unsaved | Local changes not yet persisted. |
| Persistence | Saved data survives reload and the intended session/device scope. Browser-only guide dismissal need not equal account-wide persistence. |
| Source of truth | Canonical record/editor for a fact; for example, Practice Information for practice name. |
| Regression | Previously accepted behavior broken by a later change. |
| Smoke test | Short check of critical paths before detailed testing. |
| End-to-end test | Complete user action through its real dependencies and saved outcome. |
| Acceptance criterion | Observable condition defining a pass. |
| Negative test | Invalid, unauthorized, or failing action that should be safely rejected. |
| Boundary test | Values immediately below, at, and above a limit. |
| Blocked test | Cannot execute because of a missing account, dependency, permission, or environment. Not a pass. |
| Not applicable | Scenario genuinely outside the current approved configuration/scope. Document why. |
| Severity | Impact of a defect; separate from how urgently the team chooses to schedule it. |

**Suggested severity convention for this QA handoff:** Critical = data exposure, unauthorized actions, unintended real charges/sends, or major data loss. High = a core workflow cannot complete. Medium = a substantial incorrect result or confusing state with a workaround. Low = cosmetic/copy issue that does not prevent the task. This convention is a proposed QA reporting aid, not an existing app field.

### 16. Page and feature coverage inventory

This inventory covers the page routes found in the inspected source. It is not proof of published deployment parity. Dynamic placeholders such as `[slug]` mean a valid record-specific value is required. A page and its associated data endpoints must be tested separately for authorization.

| Area | Routes | Coverage / availability note |
|---|---|---|
| Public home | `/` | Marketing entry; signed-in users can be redirected to Home. |
| Marketing explanations | `/how-it-works`, `/how-its-built`, `/practice-websites`, `/referral-network`, `/directory-listings` | Product information, not private member tools. |
| Public comparisons and information | `/compare/listing-services`, `/pricing`, `/testimonials`, `/privacy` | Verify claims, links, and consistency with the approved product rules. |
| Public resources and tools | `/resources`, `/tools`, `/tools/[toolSlug]`, `/practice-websites/checklist`, `/visibility-check` | Discovery/lead-generation surfaces; test each actual form/tool instead of assuming all are static pages. |
| Public Academy | `/academy`, `/academy/[courseSlug]`, `/academy/our-research` | Distinct from private lesson progress. |
| Public/shared records | `/certificate/[token]`, `/certificate/program/[token]` | Valid/invalid token behavior and intended public fields. |
| Public practice site | `/practice/[slug]`, `/practice/[slug]/[serviceSlug]` | Published content, booking/contact links, unpublished/not-found behavior. |
| Legacy site aliases | `/site/[slug]`, `/site/[slug]/[serviceSlug]` | Redirect to corresponding practice routes. |
| Private site preview | `/site-preview/[[...page]]` | Owner/session protection; must not leak drafts. |
| Purchase | `/checkout`, `/checkout/success` | Controlled sandbox test; distinguish navigation success from payment confirmation. |
| Home/setup | `/dashboard`, `/onboarding`, `/academy-onboarding` | Role/source-specific onboarding, journey, and score behavior. |
| Canonical editors | `/practice-info`, `/practice-brand-kit` | Practice facts and Brand Kit, respectively. |
| Website workspace | `/website-builder`, `/website-builder/premium` | Gated builder/editor flows. |
| Directories/Google alias | `/listings`, `/get-found-on-google` | Directory workflow; Google alias redirects into it. |
| Referral workspace | `/referrals`, `/follow-up-sequences`, `/card-orders` | Discovery, contacts, mail, sequences, and separate order history. |
| Account/help navigation | `/settings`, `/guides`, `/release-notes` | Settings, replayable walkthroughs, product update content. |
| Learning | `/learning`, `/learning/[courseSlug]`, `/learning/[courseSlug]/[lessonSlug]`, `/growth-guide` | Access depends on account and release context. |
| Additional growth surface | `/grow` | Retained journey page; not core focused navigation. |
| Coming-soon tools in focused mode | `/psych-today`, `/bio-generator`, `/community-groups`, `/content`, `/social-content`, `/content-calendar`, `/growth-advisor`, `/analytics` | Test coming-soon gates in focused mode; full behavior only when appropriately enabled. |
| Extended/restricted tools | `/reviews`, `/lead-attribution`, `/market-intelligence`, `/templates` | Routes retained; some linked from Future roadmaps and some Pro-gated. |
| Parked member routes | `/content-studio`, `/launch` | Redirect to Home in inspected source. |
| Staff workspaces | `/fulfillment`, `/support` | Fulfillment/support authorization, not public workspaces. |
| Admin entry and primary operations | `/admin`, `/admin/listings`, `/admin/people`, `/admin/gap-finder`, `/admin/support`, `/admin/knowledge`, `/admin/orders`, `/admin/config` | Admin/operator workflows; `/admin` redirects to Listings Ops. |
| Admin pilot | `/admin/future-roadmaps/content-studio`, `/admin/future-roadmaps/content-studio/workspace` | Roadmap and controlled content workspace. |
| Retained admin routes | `/admin/analytics`, `/admin/funnel`, `/admin/growth-intelligence`, `/admin/academy`, `/admin/playbook`, `/admin/knowledge-base`, `/admin/triggers`, `/admin/users`, `/admin/users/[id]` | Some are hidden from the current menu or redirected; user detail redirects into People health view. |
| Internal/public utility surfaces | `/roadmap`, `/product-owner`, `/site-map` | Roadmap is admin-restricted. Product-owner and site-map permissions/content need runtime confirmation; do not assume they are public just because they are outside the admin path. |

The removed admin Practice Toolkit is not an active feature definition in this document. Retained database records do not mean a deleted screen should be restored or tested as currently available.

### 17. QA execution guide and acceptance scenarios

#### 17.1 Before execution

Record the environment URL, deployed version/checkpoint if available, release mode, account role/plan/signup source, setup stage, browser, viewport, and whether external actions are sandboxed. Use dedicated test accounts and synthetic contacts. The application’s development and published environments can share data; do not assume a preview is isolated.

Prepare accounts for a fresh direct Free member, a partially set-up Free member, a completed Free member, Starter, Pro, an Academy learner with no completed courses, an Academy learner with qualifying progress, admin, enabled fulfillment rep, disabled rep, and rep with/without support permission. These are required test fixtures, not accounts created by this documentation task.

For all mutating workflows, reload after success and inspect the saved result. Check invalid input, duplicate submission, unavailable dependency, access denial, and cross-account record IDs. Use controlled recipients for emails and obtain explicit authorization before paid mail or payments.

#### 17.2 Core scenario checklist

All scenarios below are **not executed**. “Expected” combines source-defined rules and explicit QA safety criteria; unresolved conflicts point to Section 18.

| ID | Scenario / action | Expected result / evidence |
|---|---|---|
| QA-01 | Sign in, sign out, and access private pages without a session. | Correct identity and protected private data; no previous member’s data visible after account change. |
| QA-02 | Try member, admin, fulfillment, and support routes with each role. | Authorized users receive only permitted data/actions; changing URLs does not grant access. |
| QA-03 | Fresh Free member opens My Website before saving required basics. | Correct setup lock and guidance to Practice Information. |
| QA-04 | Save basics with missing name, whitespace bio, invalid ZIP, then valid values. | Incomplete data does not advance the journey; valid required basics do. Optional fields do not block. |
| QA-05 | Save a website draft without publishing. | Draft persists; listing stage is not unlocked merely by saving it. |
| QA-06 | Publish a valid website, then reload Home. | Publication evidence and journey progress agree; recap identifies the correct state. |
| QA-07 | Request a first directory from Home. | In-place request dialog; request saved; network unlocks without falsely claiming listing is live. |
| QA-08 | Add a sample contact, then a real contact. | Sample does not satisfy the final real-contact prerequisite; real contact does. |
| QA-09 | Repeat gating with Pro, admin, and Academy users. | Exemptions and Academy-specific gates behave as defined; focused-mode restrictions remain applicable. |
| QA-10 | Follow/replay/stop guides using keyboard and phone layout. | Targets remain actionable, progress is appropriate, and stopping a guide does not complete business tasks. |
| QA-11 | Edit practice facts, display name, and Brand Kit in canonical editors. | Correct dependent summaries update; no duplicate practice or Brand Kit editor is introduced. |
| QA-12 | Switch themes on each wizard step and navigate back/resume. | Answers and step retained; no extra gallery step or unrequested audience-driven theme switch. |
| QA-13 | Exercise website readiness boundaries and quality errors. | Required fields, warnings, blockers, and both publish controls agree; investigate republish differences. |
| QA-14 | Edit a published site without publishing; compare and revert. | Correct draft/public separation and intentional per-field restoration; inspect profile-linked exceptions. |
| QA-15 | Use mobile website preview below the breakpoint and widen it. | Mobile-only controls on phone; chosen wider-screen preview restored; no inaccessible editor actions. |
| QA-16 | Open a published practice and service page as a visitor. | Correct public content and links; no private drafts or other members’ data. |
| QA-17 | Search referral partners with valid, invalid, and empty location input. | Correct scope/filter labels; honest empty/error states; source identity not overstated. |
| QA-18 | Use Find email & phone on discovery results and on saved contacts. | Actual response, evidence, and correct contact association; verify the missing-route concern first. |
| QA-19 | Accept/reject enrichment fields; run bulk lookup at the quota boundary. | Decisions persist, member-entered information is not silently overwritten, shared quota honored. |
| QA-20 | Move contacts through stages, log a referral, schedule a follow-up. | Saved states and metrics correspond to recorded actions; referral count is not inferred solely from stage. |
| QA-21 | Compare Home and pipeline follow-up counts for the same fixture. | Explainable rules or a logged consistency defect; inspect new, overdue, stale, and referring contacts. |
| QA-22 | Preview/send one controlled outreach email and submit twice. | Correct merge fields, permitted format, one intended send, honest status, correct quota use. |
| QA-23 | Receive a controlled reply, bounce, and opt-out. | Correct inbox association and suppression behavior; no message leakage between members. |
| QA-24 | Enroll/pause/resume/cancel a sequence around its send window. | No unintended send while paused/cancelled; explicit scheduling and step history; no duplicate enrollment/send effects. |
| QA-25 | Preview physical mail with incomplete address or insufficient credits. | No accidental paid fulfillment; clear validation and correct piece type. |
| QA-26 | Authorized sandbox mail submission and repeated confirmation. | Correct order/batch distinction, no duplicate credit spend, accurate test/production status labels. |
| QA-27 | Toggle directories, reach the free cap, and turn off an existing live listing. | Cap rules agree; selection does not imply live status; external removal is not falsely claimed. |
| QA-28 | Staff handles request → member action → submission → live evidence. | Queue/member status and assignment agree; private notes/credentials remain protected. |
| QA-29 | Open Daily Moves after setup and attempt the complete task loop. | Confirm task controls actually exist; record the source-observed UI gap if reproduced. Do not accept the welcome alone. |
| QA-30 | Complete the same move repeatedly and across a day boundary. | No unintended reward duplication; correct completion, day, streak, and quota semantics. Current source warrants special attention. |
| QA-31 | Exercise freeze/repair and streak milestones with controlled data. | No multiple freeze consumption on reload; streak values reconcile across Home, rewards, and task endpoint. |
| QA-32 | Compare Growth Score, Profile Strength, mastery, lead grade, and partner score. | Each uses its own documented meaning, range, and evidence; sample leaderboard never treated as actual results. |
| QA-33 | Complete/resume Academy work and open a certificate link. | Correct progress and unlocks; certificates only after qualifying completion; invalid tokens handled safely. |
| QA-34 | Open focused-mode coming-soon, hidden, and parked routes directly. | Correct distinctions; no blanket assumption that hidden means inaccessible or that Pro enables everything. |
| QA-35 | Run admin Content Studio review/approve/copy flow with stale versions and blockers. | Current-version review required; blockers cannot be dismissed as warnings; Mark posted is clearly manual. |
| QA-36 | Ask Ava, escalate, reply as agent, add internal note, and close. | Supported answer or honest uncertainty; proper assignment; internal notes remain staff-only. |
| QA-37 | Process a knowledge source that succeeds, fails, or is disabled. | Correct state/citations and no use of disabled/stale material as current policy without disclosure. |
| QA-38 | Execute authorized sandbox subscription change and repeated provider event. | Plan and billing state reconcile; no duplicate purchase/credits; failure does not appear as success. |
| QA-39 | Change notification settings and trigger only approved test notifications. | Preference respected for the intended notification; no assumption about unrelated mandatory/support messages. |
| QA-40 | Test public forms/tools, invalid slugs, long text, slow requests, and small screens. | Useful errors, preserved input, accessible controls, no secret/PHI exposure, and no fabricated success. |

#### 17.3 Bug report format

For each issue include: **scenario ID and feature; environment and account type; prerequisites; exact steps; expected result; actual result; screenshot/video or sanitized request evidence; frequency; severity; affected data; and whether the issue blocks the next workflow step.** Remove passwords, private messages, patient details, and credentials from attachments.

A source concern is not a reproduced bug. Mark tests Pass, Fail, Blocked, Not executed, or Not applicable with evidence. Do not mark a whole feature passed because its page loads. For external delivery, collect the controlled recipient/provider evidence, not only a success toast.

### 18. Open questions and source-observed risks for QA triage

These are findings from static review, not fixes and not runtime-confirmed defects. They should remain visible in the handoff.

| ID | Observation | QA/product decision needed |
|---|---|---|
| OQ-01 | Daily Moves welcome promises 2–3 tasks and a total under 15 minutes; the API selects up to six with no total-time budget. | Approve one task-count/time rule and reconcile copy with implementation. |
| OQ-02 | DailyMovesClient contains a completion function but its returned UI has no task list or completion control wired to it. | Reproduce after setup; decide whether the missing task UI is a release blocker. |
| OQ-03 | Daily task selection prioritizes static templates; no day-based rotation was found in the inspected API. | Decide whether repeating tasks is intended. Do not promise a fresh rotating plan without implementing/testing it. |
| OQ-04 | The task GET endpoint checks action-type presence for completion, while other calculations filter completed actions. The completion endpoint creates a new log without an evident same-day duplicate guard. | Test incomplete logs, repeat clicks/retries, multiple templates sharing an action type, and duplicate rewards. |
| OQ-05 | Streak lookback and milestone logic differ among the GET endpoint, completion rewards, and Home summary. Freeze handling records a timestamp separately from action-day counting. | Establish a single day/time-zone, streak, milestone, freeze, and repair expectation; test boundaries and reloads. |
| OQ-06 | Setup journey and activation checklist use different requirements. Activation counts a generated website, three listings, five contacts, and a mailed introduction; setup requires publication, one listing request, and one real contact. | Keep them explicitly named and separate in reporting; verify sample-contact and milestone effects. |
| OQ-07 | Discovery-card UI calls `/api/referral-contacts/enrich-provider`, but that route file was absent from the inspected local inventory. | Verify the QA deployment and the exact button response. Do not mark discovery enrichment working from saved-contact enrichment alone. |
| OQ-08 | Reviews, attribution, Market Intelligence, and Academy are moved into admin Future roadmaps navigation, while several remain allowed by feature rules. | Confirm whether the intended restriction is navigation-only or server-enforced access. |
| OQ-09 | Google’s old route redirects to Directory Listings, which unlocks earlier than the final Google/reviews journey feature keys. | Confirm the intended Google tab access stage and test direct links. |
| OQ-10 | Current channel catalog, older publisher registry, and help text have different slugs, tiers, and allowance descriptions. Psychology Today has different slug forms across catalogs. | Validate mapping, quota enforcement, request rows, operator views, and help copy end to end. |
| OQ-11 | Some support articles still direct users to older Settings editors and describe quota amounts that differ from current constants. | Reconcile support knowledge before treating Ava answers or article text as authoritative. No old prices/limits were adopted here. |
| OQ-12 | Website readiness label says name and credentials, but the inspected rule checks a name. Main publish-bar gating treats initial publication and an already-published site differently. | Confirm required credential evidence and republish behavior; test server-side validation too. |
| OQ-13 | Growth Score can count generated-site and historical milestone signals differently from the publication-only setup journey. It also retains contributions from parked/hidden tools. | Decide how scores should be described in focused mode and whether channel-active labels imply more than the evidence supports. |
| OQ-14 | Home/pipeline follow-up rules and some sample-contact inclusion rules differ. | Use identical fixtures to identify expected differences vs. count inconsistencies. |
| OQ-15 | Actor Preview changes displayed/session experience but feature rules also read persisted account data. | Confirm actor limitations; use real-plan accounts for permission, billing, and quota acceptance. |
| OQ-16 | Content Studio has legacy, parked, roadmap, and admin-pilot surfaces with different behavior. | Always include the route in a defect; do not accept a pilot approval as proof of automatic social publishing. |
| OQ-17 | The inspected leaderboard is explicitly fictional/sample data. | Preserve the sample label and prevent its revenue/rank figures from entering real analytics or product evidence. |
| OQ-18 | Source review cannot establish active release configuration, enabled providers, running jobs, current plan prices, or deployment parity. | Record these in the QA environment before acceptance; mark dependent tests Blocked rather than infer success. |

### 19. Evidence map and handoff boundaries

The following source references let a developer trace the definitions without treating this document as an implementation rewrite. Paths are relative to the application source folder.

| Topic | Reviewed source anchors |
|---|---|
| Member navigation and release access | `components/dashboard-shell.tsx`; `lib/feature-access.ts`; `components/actor-preview.tsx` |
| Setup vs. activation vs. mastery | `lib/journey.ts`; `lib/activation.ts`; `lib/mastery.ts`; recorded canonical-editor and onboarding decisions |
| Home and Daily Moves | `app/(dashboard)/dashboard/page.tsx`; `components/daily-moves-client.tsx`; `app/api/daily-moves/route.ts`; `app/api/daily-moves/complete/route.ts`; `app/api/streak/route.ts` |
| Scores and recommendations | `lib/home/dashboard-summary.ts`; `lib/home/results-summary.ts`; `lib/home/next-best-action.ts`; `lib/leaderboard-data.ts`; `components/practitioner-leaderboard.tsx` |
| Website readiness | `components/website-launch-review.tsx`; `components/website-safety-checks.tsx`; `lib/website-copy-playbook.ts`; recorded wizard, publish-bar, and phone-preview rules |
| Referral workspace and metrics | `components/referral-hub-client.tsx`; `components/referral-builder-client.tsx`; `app/api/referral-contacts/stats/route.ts`; `lib/referrals/partner-score.ts` |
| Enrichment | `lib/enrichment/grade.ts`; source references in `lib/enrichment/server.ts`, `queue.ts`, and `pipeline.ts`; saved-contact route inventory |
| Directory definitions | `lib/listings/directory-channels.ts`; `lib/listings/registry.ts`; `app/api/directory/route.ts`; Google redirect page |
| Mail | `lib/postcards.ts`; mail/order/credit data definitions |
| Plan limits | `lib/plan-limits.ts` |
| Learning and extended tools | Page inventory; feature-access maps; learning/certificate records; review, market, and attribution UI labels |
| Content pilot | `lib/content-studio/contracts.ts`; pilot records and route guards |
| Support and staff | `lib/support/shared.ts`; `lib/support/require-agent.ts`; `lib/listings/require-team.ts`; `components/admin-shell.tsx`; `app/admin/layout.tsx` |
| Help-content inconsistencies | `lib/support/articles-seed.ts` compared with current navigation, editor rules, and quota constants |
| Persisted vocabulary | Application data-model definitions for practice, contacts, website, listings, outreach, mail, support, learning, and studio records |

**Covered:** Application-wide product vocabulary, account/release distinctions, member and staff feature purposes, page-route inventory, core source-defined workflows, important limits/statuses, proposed QA checks, and known ambiguities.

**Not performed:** Full line-by-line code audit, exhaustive enumeration of every tooltip or internal identifier, live account/configuration inspection, browser/API execution, provider connectivity checks, security certification, accessibility certification, payment/delivery testing, or confirmation that the published environment matches this source. Those remain QA execution tasks.

**Handoff principle:** Use this document as the shared language and starting acceptance reference. Where a source-observed inconsistency is listed, obtain a product decision and verify the real behavior before calling the feature passed. No application code or live data was changed to prepare this reference.
