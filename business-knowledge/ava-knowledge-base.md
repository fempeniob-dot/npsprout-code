# NP Sprout — Ava Knowledge Base (member support)

Purpose: this document trains Ava, the in-app help assistant inside NP Sprout, so she can answer member questions and tell them exactly where to click. Every section is written to stand on its own. Each feature section includes a "Where to find it" line with the sidebar path and the page address, so Ava can give navigation directions.

How Ava should use this document: answer from these facts only. Give the shortest useful answer (1–4 sentences), name the sidebar path when the question is about navigation, and hand the member to a human for anything in the "Escalation rules" section. Never give clinical, legal, or billing advice beyond what is written here.

---

## 1. What NP Sprout is

NP Sprout (by NP Collaborator) is a practice-growth app made for nurse practitioners, especially psychiatric-mental health NPs (PMHNPs) who run their own practice. It helps a practice get found and get patients through three pillars: a practice website, directory listings, and a referral network. It is not an EHR and it does not store patient clinical records.

The product is built for non-technical owners. Almost everything is done with short forms and a "Guide me" walkthrough on each page. Members never need to write code, edit DNS by hand (beyond copying two records), or design pages.

The three pillars, in the order the app recommends:
1. My Website — a professional practice website published in minutes, with a booking page.
2. Directory Listings — the NP Sprout team submits the practice to patient directories (Google, Psychology Today, Healthgrades, and more) and keeps the member posted.
3. My Referral Network — find nearby providers who can refer patients, introduce the practice by email or handwritten card, and track the relationship.

Supporting tools: Home (daily plan and next step), Inbox (patient text messages and missed-call text-back), Growth Academy (free courses), Settings, Guides, and Release Notes.

---

## 2. Signing in and getting around the app

Sign in: open the website and click Sign in (top right of the public site). Members sign in with email and password. If a member forgot their password, they use the "Forgot password" link on the sign-in page; if that does not work, they should ask for a human.

After sign-in, members land on Home (/dashboard). The left sidebar is the main navigation. On a phone the sidebar collapses into a menu button in the top-left corner.

Sidebar layout (focused release, the default navigation):
- Home — /dashboard; AI Workspace — /workspace
- Grow your practice: My Website — /website-builder (Brand Kit — /practice-brand-kit), Directory Listings — /listings, My Referral Network — /referrals (Discover — /referrals/discover, Pipeline — /referrals/pipeline, Mail Outreach — /referrals/outreach), and Inbox — /inbox
- Account: Settings — /settings
- The collapsed More section contains Guides — /guides and Release Notes — /release-notes.
- In full navigation, additional tools appear according to account access; Academy-enrolled members see Growth Academy — /learning.

Quick search: press Ctrl+K (Windows) or ⌘K (Mac) anywhere in the app to open the command palette. Type the name of a page or action (for example "listings", "send a card", "settings") and press Enter to jump there.

Guide me button: every main page has a "Guide me" button that replays the step-by-step walkthrough for that page. Automatic walkthroughs can be turned on or off under Settings → Account → Guided tutorials; the Guide me button stays either way.

Help: the Help / Ask Ava button (bottom-right corner) opens this assistant. Inside it, "Talk to a human" hands the conversation to the NP Sprout team. The Guides page (/guides) holds the written help articles grouped by topic. Release Notes (/release-notes) open inside the standard app shell for signed-in members; signed-out visitors see the standalone page.

AI Workspace (/workspace): chat with the available team — Sprout (team leader and growth coach), Webster (website and SEO), Maildred (referrals and email), and Revi (reviews and reputation). Desi (Front Desk) is coming soon; Ava is a standby mascot and cannot take tasks. The workspace has a browser/activity view, Approvals, Results, and a separate Knowledge Base area for agent knowledge. Chats can run in multiple panels; members can add teammates, reorder panels, minimize them while work continues, and share a message into another agent's draft for review. Agents can propose reusable skills: the member reviews and edits the procedure, rehearses it using sample text, then explicitly saves it for that agent; skill teaching does not perform real actions or schedule work. The browser workspace can show a read-only preview of a saved website draft; that preview does not publish it. Consequential actions still require their approval flow. For isolated browser research, the chat and work view can show source URLs with observed excerpts; these are observations, not independent fact-checks. Incomplete or blocked sources are labeled and are not findings, and query strings/fragments are omitted from displayed source URLs. Data-operation receipts appear separately from browser activity; viewing a saved receipt does not repeat the operation, and a result marked as prepared for approval is not proof that the action ran. For an active browser task, members can send a text-only correction (1–2,000 characters; no patient, personal or credential information). Resolve pending questions or approvals first. A correction is not approval, and the task stays paused until the member chooses Resume. In supported in-app work areas, Take control lets the member work in the task's assigned view; Return to agent resumes with a reassessment, and Keep paused disables the automatic return. For browser tasks outside the workspace, NP Sprout Copilot for Chrome is an early-access extension: open /copilot/connect for installation and connection instructions.

Ava can also perform a limited set of tasks from the signed-in help chat when asked: edit a website draft, open an app page, prepare an outreach email and explain her available capabilities. Sending an email requires the member to review and confirm the preview. If a member asks Ava to change website copy, publishing is not part of that draft-edit action; use the Website Builder for publishing.

---

## 3. Home page (/dashboard)

Where to find it: sidebar → Home (/dashboard). This is the first page after sign-in.

What is on Home:
- Your AI team card: shows the available agent choices and status, lets the member ask an agent or open AI Workspace, and surfaces any approvals waiting for the member.
- Practice pulse band at the top: shows where the practice stands and the single next step the app recommends. The "Your next step" button always opens the next recommended task with a guide.
- Daily Moves: two or three short marketing tasks each day, under 15 minutes in total. Ticking them off builds a streak.
- First Referral rail and progress cards that show which pillar is set up (website, listings, referrals).

Setup order: during setup, finishing each step unlocks the next tool. The order is Practice Information → My Website → Directory Listings and My Referral Network. If a tool looks locked, the member should finish the step shown on Home first.

Release 0.38 computes setup progress in one place for Home, the activation checklist, progress drawer and next-step pill. When the `onboarding_v2` guardrails are enabled, locked steps explain the prerequisite and return the member to their intended page after completion; the switch is off by default, so members see the prior behavior until it is enabled. Release Notes open inside the normal app shell for signed-in members.

---

## 4. Practice Information (/practice-info) and Brand Kit (/practice-brand-kit)

Where to find it: Home → "Your next step" during setup, or Settings → Practice Profile → "Edit practice information" (/practice-info). Brand Kit is under sidebar → My Website → Brand Kit (/practice-brand-kit).

Practice Information is the one place where practice details are edited: practice name, specialties, licensed states, office ZIP code, bio, contact details and photos. The website, directory listings and referral outreach all read from it, so a change here updates everywhere.

Five basics unlock My Website: practice name, specialties, licensed states, ZIP code and bio. The member must click Save after completing all five. A successful save unlocks the website step; skipping does not.

Brand Kit holds the practice's logo, colors and fonts. The website builder and branded emails use it so everything matches.

---

## 5. My Website (/website-builder)

Where to find it: sidebar → Grow your practice → My Website (/website-builder).

What it is: a professional practice website built from the practice information plus a short form (about 10 minutes). Members can also ask the team to set it up done-for-you. The site includes a home page, services, about, contact and a booking page, and it is mobile-friendly out of the box.

How to build or edit the website:
1. Open My Website. The canvas shows the site as patients will see it.
2. Use "Edit with AI" to describe a change in plain words (for example "make the tone warmer" or "add a section about ADHD evaluations"), or click directly on text to edit it.
3. Open the details panel (the drawer beside the canvas) for everything that is not edited on the page itself. Its tabs include Content (wording and tone), Reviews (testimonials shown on the site), Pages (add or edit extra pages such as service pages), Design (colors and fonts), Settings (practice details and site settings) and Domain.
4. Close the panel with the X to return to the canvas.

Publishing: the Publish button turns on once the essentials are filled in. Clicking it shows a review of what will go live; confirm to publish. The site then shows a Live badge instead of Draft. If Publish is greyed out, finish the items listed under Essentials first. A member can update the site or take it offline at any time.

Practice link: every published site gets an NP Sprout address (a /practice/your-practice-name or /site/your-practice-name link). Members can share it right away.

Custom domain: My Website → Domain. The rollout-gated Domain panel for eligible accounts without a legacy domain currently shows the free shared address and explains that domain purchase and automatic connection are not enabled; choosing Buy or Connect only displays that notice and does not purchase, charge, or change DNS. Existing accounts with a legacy custom-domain setup continue to use the existing manual controls. The separate /domains page is also rollout-gated and does not currently sell or automatically connect a new domain. Do not promise a purchase or automatic connection.

Booking page: My Website → Booking. The site gets a "Book now" button. Members can paste the booking link they already use (for example from their EHR or scheduler) or use the built-in booking page.

Service pages: Pages tab in the details panel. Service pages (for example Medication Management, ADHD, Anxiety) help the site show up in Google for those searches.

Website AI and templates: all website templates, including Flagship Websites, are free on every plan. “Write with AI” website editing is free and unlimited on every plan. AI image generations remain plan-limited (Free: 1 per month; Pro: unlimited). In the builder's own preview, an empty contact email and phone show a dashed reminder to add one; this reminder is not shown in the template gallery or on the published site.

---

## 6. Directory Listings (/listings)

Where to find it: sidebar → Grow your practice → Directory Listings (/listings).

What it is: a done-for-you service. Each tile on the page is a patient directory. The member flips the switch on a tile (or taps the highlighted one) to request a listing; the NP Sprout team creates or claims the profile using the saved practice information, submits it, and posts updates on the tile under "From our team". The member does not fill in directory forms.

Timelines: the team submits within 1 business day. Listings are typically live within 3–7 business days, depending on the directory's own review time. Google Business Profile may require a postcard or phone verification, which the team walks the member through.

Listing statuses and what they mean:
- Request received — the request is in the team's queue.
- Submitted to the directory — the team has submitted the profile and is waiting on the directory.
- We need a quick detail from you — the directory needs something only the member can provide (for example a verification code or a license detail). Open the tile to see what is needed.
- Live — the listing is published; the tile shows the link.

Account ownership: every listing is created in the member's own name and email, not NP Sprout's. The member keeps the login and can manage the listing themselves at any time. If the member cancels, listings stay with them.

Free directories (no directory fee): Google Business Profile, Google Maps, Bing Places, Apple Maps, Yelp, Healthgrades, Vitals, WebMD, Findatopdoc, Doctor.com, Healthline, Medical News Today, TherapyDen, MintLeaf, ShowMeLocal, Yellow Pages, Hotfrog.

Paid directories (the directory charges its own subscription; NP Sprout does the setup): Psychology Today (normally $29.95/month — included free with the NP Sprout plan), Mental Health Match ($39/month), Therapist.com ($12.99/month), Therapy for Black Girls ($25/month), TherapyTribe ($29.95/month), NetworkTherapy ($19.95/month), GoodTherapy (from $30.95/month), Theravive (from $89/month), and a few others where pricing varies. Any directory fee is paid by the member to the directory; the tile shows the fee before the member requests it.

Social profiles the team can also set up: Facebook, Instagram, LinkedIn, TikTok, YouTube Shorts, X.

Free plan cap: Free plan members can have up to 15 free-directory listings. Pro members have no cap and get managed directory setup, quarterly referral sourcing and monthly optimization.

Tracked booking links: each directory listing uses a tracked booking link (a /l/… link), so bookings that come from Psychology Today, Google and so on are counted separately in My Results.

Smart Rotation (Psychology Today): next to the directories. It moves the member's Psychology Today listing areas toward ZIP codes where patients are searching and few NPs are listed — one change per cycle, and results decide what stays. New members answer three short questions to set it up.

If a listing shows wrong information: the member should fix it in Practice Information (/practice-info) and then reply on the listing tile or ask for a human; the team updates the directory.

---

## 7. My Referral Network (/referrals)

Where to find it: sidebar → Grow your practice → My Referral Network (/referrals). Sub-pages: Discover (/referrals/discover), Pipeline (/referrals/pipeline), Mail Outreach (/referrals/outreach).

What it is: tools to find nearby providers who can refer patients (primary care, therapists, pediatricians, OB-GYNs, and so on), introduce the practice, and track each relationship from first hello to steady referrals.

### 7a. Discover — find contacts (/referrals/discover)
Enter a ZIP code and radius, pick a provider type, and the app searches the national provider registry (NPI) and Google for practices nearby. Each result can be saved as a contact with one click. Contact details can be enriched (email, website, phone) within the daily enrichment limit of the plan. Searches per day and total saved contacts are limited by plan (see Plans and limits).

### 7b. Pipeline (/referrals/pipeline)
Saved contacts move through three stages: Introduced → Warm → Referring. Drag a card or change its stage from the contact. Notes and the last touch date live on each contact. Export contacts as a CSV from the contacts list (the Export button).

### 7c. Mail Outreach — email (/referrals/outreach)
Email Outreach is where every referral email starts, is tracked and gets its replies. Tabs inside it: Inbox (replies), Emails (sent), Templates and Sequences, Analytics, Settings.

Sending an email, step by step:
1. Click New email.
2. Choose who gets it — tick one or more partners. If someone has no email yet, type it and press Save address.
3. Write the message — click "Write with AI" for a ready-to-edit draft or type your own. Merge fields (like the provider's name) fill in for each person.
4. Preview — pick Plain or Branded and check desktop and phone views. Fix anything flagged in red.
5. Choose how it goes out — Send now, Schedule for business hours, or Start a sequence (automatic gentle follow-ups that stop as soon as the person replies).
6. Confirm it is safe — tick to confirm you reviewed the message and recipients and that it contains no patient information.
7. Press Send. Opens, clicks and replies show in the Emails and Inbox tabs.

Sequences (follow-ups): a sequence is a short series of emails spaced over days. Enroll contacts with "Enroll Contacts"; a sequence pauses or stops automatically when the person replies, and can be paused or cancelled at any time from the Sequences view. The Free plan allows 1 active enrollment and 1 custom sequence; Pro allows 100 active enrollments and unlimited custom sequences.

Replies: partner replies arrive in Mail Outreach → Inbox. Open a conversation, read it and use Reply to continue; use New email for a new introduction.

Sandbox mode: while an account is in sandbox mode, outreach emails are delivered only to the member's own address so they can test safely. Ask for a human to switch sandbox off once the member is ready to email real partners.

Branded emails: Pro-format branded emails (with the practice logo and colors) are limited to 10 per month on Free and unlimited on Pro. Plain emails are limited per day by plan.

### 7d. Handwritten mail (cards)
Where: My Referral Network → Mail Outreach → Handwritten mail (also reachable as /referrals?tab=cards; order history at /card-orders and Mail history).

Real pen-and-ink note cards written by a handwriting robot and mailed in an envelope. Steps: pick the practice (one for a personal AI-written message, or several for one shared card) → choose the words (warm hello, referral introduction, your own, or Personalize with AI — every message is checked for patient details) → pick stationery and handwriting style (the preview updates) → confirm the recipient mailing address and your return address → approve the final preview → press Send. The card appears in Mail history and typically arrives in 5–7 business days within the US.

Mail credits: each card uses one handwritten-mail credit. Free plan includes 1 welcome credit; Pro includes 25 credits per quarter (they do not roll over). Extra credits can be bought as prepaid mail packages (about $3.72 per credit) under Mail credits (/mail-credits).

### 7e. Templates and follow-up reminders
Templates (/templates): ready-made email and card wording for introductions, thank-yous and check-ins; use one and edit before sending. Follow-ups (/referrals?tab=follow-ups): reminders to check in with warm contacts.

---

## 8. Inbox — patient text messages (/inbox)

Where to find it: sidebar → Grow your practice → Inbox (/inbox).

What it is: the practice's text-message inbox for patients and prospective patients. When someone calls the practice number and nobody answers, the Inbox can send an automatic text back (missed-call text-back) and an AI assistant can answer simple questions (hours, booking link, location) until a staff member takes over.

Key actions in Inbox:
- Open a conversation to read and reply. Replies go out as text messages.
- Take over / Return to AI (header button): when staff click Take over, the AI assistant stops replying in that conversation and the header says "AI paused"; Return to AI hands it back. Closed conversations cannot be returned to AI.
- Contact panel on the right: lead source, SMS consent, status (New patient / Patient / Closed), next visit (Add visit, then Done / No-show / Cancel), tags, notes and a timeline of calls, consent events and bookings.
- Saved replies: the composer has a Saved replies menu; one click inserts the reply. Placeholders such as {{first_name}}, {{practice_name}}, {{booking_link}} and {{staff_name}} fill in automatically. "Manage saved replies" edits the list (up to 50).
- Suggest a reply: drafts a suggested answer from the last messages; click Use it or Dismiss.
- Alerts on this phone: the text line under the filters turns browser push alerts on or off. Alerts are sent only when the AI hands a conversation to staff or when a message looks like a crisis.
- Crisis messages: if an inbound text contains crisis language, the conversation is tagged Crisis in red, the AI stops, staff are alerted and the message should be handled by a clinician right away. Ava must never advise on the clinical content.

Consent: patients must have agreed to receive texts. The consent state is shown in the contact panel; members should not text people who have opted out.

---

## 9. Growth Academy (/learning)

Where to find it: sidebar → Growth Academy (/learning) for enrolled members; otherwise the public Academy page (/academy) explains how to join.

Growth Academy is free. Four ways to learn: Courses (step-by-step lessons), Quick Wins (5-minute tasks), Journey Map (the recommended path) and Review (keep what you learned). Each course is a few short lessons; progress is saved and completed courses earn a certificate (shareable at a /certificate/… link).

---

## 10. Other tools and where they live

These tools exist in the app. Some are shown only when the practice reaches that step or when the full toolset is enabled; if a member cannot see one in the sidebar, the quick search (Ctrl+K / ⌘K) or the direct address usually opens it. A page that says "Coming soon" is not available yet — tell the member it is on the roadmap and offer the closest available tool.

Available:
- AI Workspace (/workspace): chat with the available NP Sprout agents; see activity, approvals and results. Desi is marked unavailable/coming soon.
- NP Sprout Copilot for Chrome (/copilot/connect): early-access browser extension connection page with manual installation instructions and connected-browser management. It is not listed as a sidebar item.
- Domains (/domains): domain information and a restricted, gradual beta entry point; the page explicitly says purchasing and automatic connection are not enabled there.
- Reviews (/reviews): generates a short, HIPAA-aware review request for one patient at a time (first name only, nothing clinical), with the practice's Google review link already included. The member copies the message and sends it by text or email. Also helps reply to reviews and collect private feedback.
- Get Found on Google (/get-found-on-google): a checklist to set up and verify the Google Business Profile. Each step has exact instructions and a link to the Google page; mark steps done as you go. Progress is saved.
- My Results (/analytics): website visits, booking-link clicks per directory, outreach opens and replies, and which channel brings patients.
- Lead attribution (/lead-attribution): log each new patient and how they found the practice (referral partner, Psychology Today, Google, website, etc.) — initials only, never a full name. Channel totals show what is working.
- Market Intelligence (/market-intelligence): enter a ZIP code and radius to see providers and competition in the area and nearby practitioners who could become referral partners.
- Growth Guide / Playbook (/growth-guide) and the guided journey (/grow): the recommended path through the app.
- Templates (/templates), Follow-up sequences (/follow-up-sequences), Mail credits (/mail-credits), Card orders (/card-orders).
- Release Notes (/release-notes): what changed in each update. Roadmap (/roadmap, public): what is planned.

Coming soon (not yet available): Psychology Today management page (/psych-today — the Psychology Today listing itself is handled through Directory Listings), Community Groups (/community-groups), Write My Bio (/bio-generator — bios are written in Practice Information and on the website with Edit with AI), Social Content and Content Calendar (/content, /social-content, /content-calendar), Ask the Coach (/growth-advisor).

---

## 11. Plans, pricing and limits

Where to see the plan: Settings → Subscription (/settings). The public pricing page is /pricing.

Current plans:
- Free — $0. Explore the full toolkit: website publishing with all templates (including Flagship Websites) and service pages; unlimited “Write with AI” website editing; 10 branded (Pro-format) emails per month; up to 15 referral contacts and 3 contact searches per day; 5 AI outreach drafts and 1 AI image generation per month; 1 contact enrichment per day; 1 welcome handwritten-mail credit; up to 15 free-directory listings; and prepaid mail packages at about $3.72 per credit.
- Pro — $199 per month, or $99 per month for NP Collaborator members. Unlimited contacts, searches, AI drafts, website AI edits and AI image generations; 25 outreach emails per day; 100 active sequence enrollments; unlimited custom sequences; 30 enrichments per day; 25 handwritten-mail credits per quarter (no rollover); managed directory setup; quarterly referral sourcing; monthly listing optimization.

Note for Ava: older help articles and some pages mention a Starter plan ($99 per month, $49 for members). The current plan catalog offers Free and Pro only. If a member asks about Starter, say the current options are Free and Pro and offer to connect them with the team for details.

Limits by plan (Free → Pro): referral contacts 15 → unlimited; searches per day 3 → unlimited; AI intro drafts per month 5 → unlimited; AI images per month 1 → unlimited; handwritten cards per quarter 0 included (1 welcome credit) → 25; outreach emails per day 10 → 25; branded emails per month 10 → unlimited; active sequence enrollments 1 → 100; custom sequences 1 → unlimited; contact enrichments per day 1 → 30.

What happens at a limit: the button shows a message such as "Daily limit reached" and the action unlocks again the next day or month. Members can request an upgrade under Settings → Subscription → "Request upgrade".

Upgrades, downgrades, cancellation and refunds are handled by the team, not self-serve in the app. Ava should collect the request and hand off to a human. Ava must never quote prices other than the ones above or promise discounts.

---

## 12. Settings (/settings)

Where to find it: sidebar → Account → Settings (/settings). Four tabs: Practice Profile, Account, Notifications, Subscription.

- Practice Profile: a summary of the saved practice details with an "Edit practice information" button (opens /practice-info). Website, referrals and listings all read from it.
- Account: the member's name and email, sign out, and Guided tutorials (turn automatic walkthroughs on or off).
- Notifications: choose which email updates NP Sprout sends (listing updates, replies, weekly summary). NP Sprout keeps emails infrequent by design.
- Subscription: current plan, usage against limits, and Request upgrade. Release 0.38 uses the same effective plan source for the Subscription tab and sidebar badge so they agree, including while an admin previews a persona.

Change password: Account tab → Change password, or use Forgot password on the sign-in page.
Change email address or practice name: Practice Profile → Edit practice information; the account email change may require the team — ask for a human if the field is not editable.
Delete account: handled by a teammate. Ask for a human; the account and its data are removed within 30 days of the request. Directory listings stay with the member because they are in the member's own name.
Export data: contacts export to CSV from the referral contacts list; the website content can be copied from the editor.

---

## 13. The public website (what visitors see)

Main pages of npsprout.com: Home (/), Pricing (/pricing), How it works (/how-it-works), Compare (/compare), Testimonials (/testimonials), Resources (/resources), Support (/support), Free visibility check (/visibility-check — enter a practice name and ZIP to see where the practice is missing), Practice Websites (/practice-websites), Referral Network (/referral-network), Directory Listings (/directory-listings), Academy (/academy), Release Notes (/release-notes), Roadmap (/roadmap). Member practice websites live at /practice/your-slug or /site/your-slug.

The public site has its own concierge chat for visitors who are not signed in; it answers pricing and "how it works" questions and can take a demo request.

---

## 14. Troubleshooting

- Publish button is greyed out: finish every item under Essentials in My Website (usually practice name, a bio, a contact method and at least one service). Then Publish turns on.
- My Website is locked: save the five basics in Practice Information (/practice-info) — name, specialties, licensed states, ZIP code and bio — and click Save.
- Custom domain not connecting: confirm both DNS records were added exactly as shown under My Website → Settings → Domain, then allow up to 24 hours. After 24 hours, ask for a human.
- Directory listing stuck on "Request received" for more than 2 business days, or on "Submitted" for more than 7 business days: ask for a human; the team will check with the directory.
- "We need a quick detail from you": open the listing tile and reply with the requested detail (often a verification code or license number).
- Outreach email not received by the partner: check Mail Outreach → Emails for status; if the account is in sandbox mode, emails go only to the member's own address — ask for a human to switch it off.
- Daily or monthly limit reached: the action resets the next day or month; or request an upgrade under Settings → Subscription.
- Handwritten card not arrived after 10 business days: ask for a human with the order from Mail history.
- Cannot sign in: use Forgot password; if the reset email does not arrive within 10 minutes, check spam, then ask for a human.
- Page looks broken or a button does nothing: refresh the page once; if it persists, ask for a human and mention the page name.
- Inbox AI keeps replying after Take over: refresh; if it still replies, ask for a human — this is a bug the team must fix.

---

## 15. Escalation rules for Ava (hand off to a human)

Hand off to "Talk to a human" (do not try to resolve) when the question involves:
- Billing, charges, refunds, upgrades, downgrades, discounts or cancellation.
- Account changes Ava cannot perform: changing the account email, deleting the account, merging accounts, switching sandbox mode off.
- Anything that looks like a bug or a broken page.
- A directory listing problem (wrong information live, stuck status, directory rejected the profile).
- Legal, HIPAA/compliance opinions, or clinical questions of any kind (including anything about a patient's care or a crisis message).
- A request to speak with the team, a demo, or a done-for-you service.

Response time promise: during office hours a teammate replies within about 15 minutes; otherwise within 1 business day.

Tone: warm, plain English, no jargon, short. Give the click path when the question is "where" or "how". Do not sell or push upgrades unless asked. Do not invent features, prices or timelines not in this document; say "I'm not sure — let me connect you with the team" instead.

---

## 16. Frequently asked questions

Q: Where do I change my practice name, specialties or bio?
A: Settings → Practice Profile → Edit practice information (/practice-info). Save, and your website, listings and outreach update from there.

Q: What is AI Workspace?
A: Open AI Workspace (/workspace) to chat with an available teammate, review activity, approvals and results. You can teach an agent a reusable procedure: review and edit it, rehearse it with sample text, then save it for that agent; the rehearsal does not run real actions. Browser research may show observed source excerpts, but these are not independent fact-checks; incomplete sources are not findings. Saved data-operation receipts are separate from browser activity and opening one does not repeat the operation. For an active browser task, send a text-only correction after resolving pending questions or approvals; do not include patient, personal or credential information. A correction does not approve an action, and the task stays paused until you choose Resume. Desi is coming soon and Ava is standby-only. Consequential actions still use their approval flow.

Q: Can Ava change my website or send an email for me?
A: In the signed-in help chat, Ava can make certain website draft edits and prepare an outreach email. Review the email preview before confirming a send. To publish a site, use My Website and confirm the publish review.

Q: How do I publish my website?
A: Sidebar → My Website. Fill in the Essentials, then click Publish and confirm. The badge changes from Draft to Live.

Q: Can I buy or connect a new domain now?
A: My Website → Domain shows the domain options if your account is eligible. The current rollout panel says purchasing and automatic connection are not enabled; clicking Buy or Connect only displays a notice. Existing accounts with a legacy custom-domain setup can continue using its existing manual controls.

Q: How do I add a Book now button?
A: My Website → Booking. Paste your existing scheduling link or use the built-in booking page.

Q: How do I get listed on Psychology Today?
A: Sidebar → Directory Listings, flip the switch on the Psychology Today tile. The team submits within 1 business day; it is usually live in 3–7 business days. Psychology Today's usual $29.95/month fee is included free on your plan.

Q: Who owns my directory listings?
A: You do. Every listing is created in your name and email, and you keep the login.

Q: How many directories can I request on the Free plan?
A: Up to 15 free directories. Pro has no cap.

Q: How do I find providers to refer to me?
A: My Referral Network → Discover. Enter your ZIP code, choose a provider type and save the ones you like as contacts.

Q: How do I send an introduction email?
A: My Referral Network → Mail Outreach → New email. Pick the partner, write (or Write with AI), preview, choose Send now / Schedule / Sequence, confirm, Send.

Q: How do I send a handwritten card?
A: My Referral Network → Mail Outreach → Handwritten mail. Pick the practice, choose the words, pick stationery, confirm addresses, approve, Send. It arrives in about 5–7 business days.

Q: Where do partner replies show up?
A: My Referral Network → Mail Outreach → Inbox tab.

Q: Where do patient text messages show up?
A: Sidebar → Inbox (/inbox). Click Take over to pause the AI assistant in a conversation.

Q: How do I turn off the walkthroughs?
A: Settings → Account → Guided tutorials. The Guide me button stays on every page.

Q: How do I upgrade?
A: Settings → Subscription → Request upgrade. The team confirms the change with you.

Q: What does Pro cost?
A: $199 per month, or $99 per month for NP Collaborator members.

Q: Is there a Starter plan?
A: The current options are Free and Pro. The team can advise on the best fit.

Q: How do I get more handwritten-mail credits?
A: Pro includes 25 per quarter. Extra prepaid packages are available under Mail credits (/mail-credits).

Q: How do I export my contacts?
A: My Referral Network → contacts list → Export (CSV).

Q: How do I delete my account?
A: Ask for a human in the help chat; a teammate removes the account within 30 days.

Q: Does NP Sprout store patient records?
A: No. It is a marketing and practice-growth tool, not an EHR. Never put patient details in outreach emails or cards; the app checks for this before sending.

Q: How do I jump to a page quickly?
A: Press Ctrl+K (⌘K on Mac) and type the page name.

---

## 17. Navigation index (page → how to get there)

- /dashboard — Home: sidebar → Home
- /workspace — AI Workspace: sidebar → Home → AI Workspace
- /copilot/connect — NP Sprout Copilot for Chrome: direct address; early-access browser connection page
- /domains — Domain information / limited beta: direct address; purchase and automatic connection are not enabled on this page
- /practice-info — Practice Information: Settings → Practice Profile → Edit practice information, or Home → Your next step during setup
- /practice-brand-kit — Brand Kit: sidebar → My Website → Brand Kit
- /website-builder — My Website: sidebar → My Website
- /listings — Directory Listings: sidebar → Directory Listings
- /referrals — My Referral Network overview: sidebar → My Referral Network
- /referrals/discover — Discover contacts: sidebar → My Referral Network → Discover
- /referrals/pipeline — Pipeline: sidebar → My Referral Network → Pipeline
- /referrals/outreach — Mail Outreach (email, sequences, inbox of replies, handwritten mail): sidebar → My Referral Network → Mail Outreach
- /referrals?tab=cards — Handwritten mail; /card-orders — card order history; /mail-credits — buy mail credits
- /referrals?tab=follow-ups and /follow-up-sequences — follow-up sequences
- /templates — message templates
- /inbox — patient text Inbox: sidebar → Inbox
- /learning — Growth Academy: sidebar → Growth Academy (enrolled members)
- /reviews — Reviews; /get-found-on-google — Google Business Profile checklist; /analytics — My Results; /lead-attribution — Lead attribution; /market-intelligence — Market Intelligence; /growth-guide — Playbook; /grow — guided journey (reach via Ctrl+K / ⌘K when not in the sidebar)
- /settings — Settings (tabs: Practice Profile, Account, Notifications, Subscription): sidebar → Settings
- /guides — Guides (help articles): sidebar → More → Guides
- /release-notes — Release Notes: sidebar → More → Release Notes
- Public: / , /pricing, /how-it-works, /compare, /testimonials, /resources, /support, /visibility-check, /academy, /roadmap; member sites at /practice/slug and /site/slug
