// Academy Viral Growth & Lead Magnet Strategy — Research-backed product spec
// Based on analysis of HubSpot Academy, Canva Design School, Coursera, Duolingo,
// Credly, Jonah Berger's STEPPS framework, and education-specific viral loop research

export interface AcademyCaseStudy {
  company: string;
  insight: string;
  metric?: string;
}

export interface AcademyImplStep {
  step: string;
  detail: string;
}

export interface PlatformNote {
  platform: 'facebook' | 'linkedin' | 'twitter' | 'general';
  note: string;
}

export interface AcademyStrategy {
  id: string;
  title: string;
  subtitle: string;
  problem: string;
  caseStudies: AcademyCaseStudy[];
  applicationToApp: string;
  implementationSteps: AcademyImplStep[];
  platformNotes: PlatformNote[];
  impact: 'critical' | 'high' | 'medium';
  effort: 'low' | 'medium' | 'high';
  wave: 'A' | 'B' | 'C';
  status: 'not_started' | 'in_progress' | 'complete';
  category: 'sharing' | 'acquisition' | 'credentials' | 'content' | 'referral';
}

export interface AcademyResearchInsight {
  source: string;
  finding: string;
  relevance: string;
  facebookAngle?: string;
}

export const ACADEMY_STRATEGIES: AcademyStrategy[] = [
  {
    id: 'certificate-sharing',
    title: 'Certificate Social Sharing Engine',
    subtitle: 'One-click sharing to Facebook, LinkedIn, and Twitter with OG-optimized previews',
    problem: 'The certificate page exists at /certificate/[token] with a public URL and PDF download, but has zero social sharing infrastructure. The \"Share\" button copies a raw URL to clipboard — no Facebook share, no LinkedIn share, no pre-written post text, no Open Graph meta tags. Every certificate earned is a missed impression in a tight-knit professional network.',
    caseStudies: [
      {
        company: 'Coursera',
        insight: 'Certificates are designed as LinkedIn marketing assets with one-click \"Add to LinkedIn Profile\" and \"Share to Feed\" buttons. Every certificate shared shows Coursera\'s name, the course title, and the university — free professional-network advertising at scale.',
        metric: 'Millions of certificates shared annually',
      },
      {
        company: 'Credly (Pearson)',
        insight: 'Powers digital credentials for AWS, Google, IBM. Found that digital credentials shared on social media provide significant organic reach. Each badge share acts as social proof that attracts the sharer\'s peers — people in the same profession.',
        metric: 'Organic reach > equivalent paid impressions',
      },
      {
        company: 'Virtualbadge.io',
        insight: 'Research shows pre-written, one-click sharing with Open Graph-optimized certificate pages increases sharing rates dramatically vs. \"copy this link.\" The key: reduce friction to zero and make the shared preview visually compelling.',
      },
      {
        company: 'Canva Design School',
        insight: 'Provides official, free certifications designed to be shared on professional networks. Badges like \"Global Graduate\" and \"LinkedIn Official\" gamify completion while functioning as viral marketing — each share is a Canva endorsement.',
      },
    ],
    applicationToApp: 'Add platform-specific share buttons (Facebook primary, LinkedIn, Twitter/X) with pre-written post text. Optimize the /certificate/[token] page with Open Graph meta tags so previews show a branded card with course name, holder name, NP Marketing Academy branding, and a \"Get Certified Free\" CTA. Show the share prompt at the moment of peak emotion — right after certificate generation, BEFORE the PDF download.',
    implementationSteps: [
      { step: 'Add OG meta tags to certificate pages', detail: 'Dynamic og:title, og:description, og:image per certificate. Image should be a branded certificate card (generated or templated).' },
      { step: 'Build share button component', detail: 'Facebook share dialog, LinkedIn share URL, Twitter intent URL. Each with pre-written post text optimized per platform.' },
      { step: 'Facebook-specific share text', detail: '"Just completed \"Referral Relationships That Last\" through NP Marketing Academy — a free marketing course built for PMHNPs 🎓 If you\'re in private practice, check it out →" Include the certificate URL.' },
      { step: 'Reorder completion flow', detail: 'Certificate generation → celebration screen → share buttons (prominent) → PDF download (secondary). Sequence matters for share rates.' },
      { step: 'Add \"Add to LinkedIn\" deep link', detail: 'Direct URL to LinkedIn\'s certifications section with pre-filled fields (title, organization, issue date, credential URL).' },
      { step: 'Track share events', detail: 'Log which platform users share to, measure downstream signups from shared certificates.' },
    ],
    platformNotes: [
      { platform: 'facebook', note: 'PMHNPs are most active on Facebook. Use Facebook Share Dialog API for native share experience. Pre-populate with conversational text that works in FB Groups (not corporate-sounding). Include the certificate image preview — Facebook posts with images get 2.3x more engagement. Consider Facebook Groups-specific sharing prompts: "Share in your NP groups" with group-friendly language.' },
      { platform: 'linkedin', note: 'Secondary platform. Use LinkedIn Share URL with \"Add to Profile\" option for the Licenses & Certifications section. More formal tone. Good for the ~30% of PMHNPs who maintain active LinkedIn profiles.' },
      { platform: 'twitter', note: 'Tertiary. Shorter text with hashtags: #PMHNP #NursingEducation #PracticeGrowth. Lower priority but easy to add.' },
    ],
    impact: 'critical',
    effort: 'low',
    wave: 'A',
    status: 'complete',
    category: 'sharing',
  },
  {
    id: 'per-course-landing',
    title: 'Per-Course Landing Pages as Ad Funnels',
    subtitle: 'Individual public landing pages for each of 7 courses, optimized for ads and SEO',
    problem: 'The /academy page is one monolithic landing page for all 7 courses. A PMHNP searching \"how to get more Google reviews for my practice\" lands on a generic academy page — not a targeted \"Getting Reviews That Convert\" page that speaks directly to their problem. You can\'t run effective Facebook ads to a generic page.',
    caseStudies: [
      {
        company: 'HubSpot Academy',
        insight: 'Has individual landing pages for each certification (Inbound Marketing, Content Marketing, Email Marketing). Each page is SEO-optimized, runs independently as an ad destination, and converts separately. This strategy built 250,000+ certified professionals.',
        metric: '250,000+ certified professionals',
      },
      {
        company: 'Canva Design School',
        insight: 'Creates course-specific landing pages segmented by persona (\"for marketers,\" \"for educators,\" \"for small business owners\"). Each page speaks directly to one audience\'s pain point and routes to the relevant course.',
      },
      {
        company: 'PLG Research (Founderpath)',
        insight: 'Free tool marketing — where a useful micro-tool or resource solves one specific pain point — is the most cost-effective acquisition channel. The tool provides immediate value; the full product provides the ecosystem. High-converting pages focus on a singular, benefit-driven goal.',
        metric: '40%+ conversion on optimized squeeze pages',
      },
    ],
    applicationToApp: 'Create 7 individual course landing pages at /academy/[course-slug] (public, no auth). Each page features: the course-specific hook + big stat, a mini-curriculum preview (lesson titles), a PMHNP testimonial, OG meta tags unique to that course, and a single CTA: \"Start This Course Free.\" UTM parameter tracking for ad attribution.',
    implementationSteps: [
      { step: 'Create /academy/[slug] route', detail: 'Public pages (no auth) with dynamic course data. Each page is a focused mini sales page for that one course.' },
      { step: 'Design the page template', detail: 'Hero with course-specific big stat → what you\'ll learn (3-4 bullets) → mini curriculum (lesson titles) → tool unlock preview → social proof → single CTA.' },
      { step: 'OG meta tags per course', detail: 'Unique og:title (e.g., "Free Course: Getting Reviews That Convert"), og:description, og:image per course. Critical for Facebook ad previews and organic shares.' },
      { step: 'UTM tracking integration', detail: 'Capture ?utm_source=facebook&utm_campaign=reviews_course on signup. Pair with existing signupSource field to track which course/ad drives signups.' },
      { step: 'Facebook Pixel integration', detail: 'Add Facebook Pixel events for page view, course start, course completion. Enables retargeting and lookalike audiences of people who completed courses.' },
      { step: 'Create ad-ready assets', detail: 'For each course: 1-2 Facebook ad copy variants, a static image, a short-form hook. Ready to plug into Facebook Ads Manager.' },
    ],
    platformNotes: [
      { platform: 'facebook', note: 'Facebook ads to individual course pages will dramatically outperform ads to the generic /academy page. Use Facebook\'s "Lead Generation" or "Conversions" objective. Target: PMHNPs, Psychiatric Nurse Practitioners, NP Facebook Groups members, mental health private practice owners. Ad copy should lead with the pain point: "Your Psychology Today profile is invisible. This free 20-minute course fixes that." Use carousel ads showing all 7 courses for discovery.' },
      { platform: 'general', note: 'Each landing page functions independently — different courses can be promoted to different audience segments. The "Referral Relationships" course targets practice-building PMHNPs. The "Getting Reviews" course targets those already established. Different lifecycle stages, different entry points.' },
    ],
    impact: 'critical',
    effort: 'medium',
    wave: 'B',
    status: 'complete', // shipped: full marketing pages, OG images, Schema.org structured data
    category: 'acquisition',
  },
  {
    id: 'referral-loop',
    title: 'Education Referral Loop',
    subtitle: 'Personal referral links, share-with-colleague prompts at peak moments, referral tracking',
    problem: 'There is no referral mechanism in the Academy. When a PMHNP completes a course and wants to tell a colleague, they have to manually copy the /academy URL and explain what it is. No personalized links, no tracking, no incentives, no framing of the referral as a \"gift.\"',
    caseStudies: [
      {
        company: 'Duolingo',
        insight: 'Creates \"natural sharing moments\" tied to achievements — hitting a 100-day streak, advancing in a league. Rather than incentivizing referrals with cash, they make milestones feel like genuine achievements that prompt organic sharing. The social switching costs increase as friend networks build.',
        metric: 'Social features = significant D14 retention boost',
      },
      {
        company: 'GrowSurf (Education Research)',
        insight: 'Most effective education referral programs treat every user as an advocate from day one — no \"ambassador application,\" just a pre-generated referral link from signup. Removing friction is everything.',
      },
      {
        company: 'Healthcare Referral Research',
        insight: 'In healthcare specifically, \"education as referral currency\" outperforms traditional incentives. A PMHNP who tells a colleague \"you should take this free course\" is more credible than any ad. Framing referrals as a gift (\"I thought you\'d find this helpful\") converts dramatically better than sales framing.',
      },
      {
        company: 'Referral Rock (Education Programs)',
        insight: 'Double-sided incentives (both referrer and referee get value) accelerate adoption. In education, this means bonus content, badges, or advanced feature access — not cash. Personalized landing pages (\"Maria thought you\'d find this helpful\") significantly increase conversion vs. generic links.',
      },
    ],
    applicationToApp: 'Give every user a unique referral URL. When a colleague signs up through it, both get credit. Surface share prompts at peak moments: after completing a course, after generating a great bio, after hitting a streak milestone. Frame sharing as a gift, not a sale.',
    implementationSteps: [
      { step: 'Generate personal referral codes', detail: 'Each user gets a unique code (e.g., /academy?ref=SARAH_TX). Store in User model. Track downstream signups.' },
      { step: 'Referral tracking system', detail: 'New ReferralTracking model: referrerId, referredUserId, source (certificate_share, course_share, direct), timestamp, converted (boolean).' },
      { step: 'Share prompts at peak moments', detail: 'After course completion: "Know a colleague who\'d benefit? Share this course with them." After bio generation: "Love your new bio? Help a colleague get theirs." After 7-day streak: "You\'re on a roll! Invite a friend to join."' },
      { step: 'Facebook Group share templates', detail: 'Pre-written posts designed for PMHNP Facebook Groups: casual, helpful tone, not salesy. "Hey everyone! I just finished this free marketing course made specifically for PMHNPs and it was genuinely useful. Sharing in case it helps anyone else →"' },
      { step: 'Referral dashboard', detail: 'Simple card in Settings or Dashboard showing: invites sent, colleagues joined, their progress. Gamify: "You\'ve helped 3 PMHNPs level up their marketing."' },
      { step: 'Double-sided rewards', detail: 'Referrer unlocks a bonus template or badge. Referee gets a personalized welcome: "Sarah invited you — she\'s already completed 3 courses!"' },
    ],
    platformNotes: [
      { platform: 'facebook', note: 'Facebook is where PMHNPs share professional recommendations with peers. Optimize referral share text for Facebook Groups specifically — casual, peer-to-peer tone. Avoid corporate language. "Hey y\'all, found this free marketing course for PMHNPs" > "I am pleased to recommend this educational program." Enable sharing directly to Facebook Groups, not just the feed. Consider a "Share in Your NP Group" button that opens the Facebook share dialog with group-friendly copy.' },
      { platform: 'general', note: 'The referral mechanism should also support SMS/text sharing — many PMHNPs share recommendations via text message with close colleagues. A simple "Text this to a colleague" option with a pre-filled message is low-effort and high-conversion for tight-knit professional networks.' },
    ],
    impact: 'high',
    effort: 'medium',
    wave: 'A',
    status: 'complete',
    category: 'referral',
  },
  {
    id: 'lead-magnets',
    title: 'Content Extraction as Lead Magnets',
    subtitle: 'Standalone downloadable resources extracted from courses, email-gated for acquisition',
    problem: 'Each course contains frameworks, scripts, templates, and strategies that are locked inside the full course experience. A PMHNP who just wants \"the review request template\" has to complete an entire course. These extractable assets could function as standalone lead magnets — lighter-weight entry points that capture emails and nurture toward the full academy.',
    caseStudies: [
      {
        company: 'HubSpot',
        insight: 'Extracts individual chapters, frameworks, and tools from courses and offers them as standalone lead magnets (PDFs, templates, checklists). These are lighter than a full course, lower friction than signing up, and serve as top-of-funnel content. Each lead magnet has its own landing page and nurture sequence.',
      },
      {
        company: 'PLG Free Tool Research',
        insight: 'Free tool marketing — where a useful micro-tool or resource solves one specific pain point — is the most cost-effective acquisition channel. High-converting landing pages focus on singular, benefit-driven goals. The \"What-Why-Next\" format (what is this, why should I care, what do I do) converts at 40%+.',
        metric: '40%+ conversion on squeeze pages',
      },
      {
        company: 'Jonah Berger (STEPPS — Practical Value)',
        insight: 'People share content that is useful to others because it positions the sharer as helpful. Templates, scripts, and checklists are \"too useful not to share\" — they satisfy the Practical Value principle of virality. The more niche and specific the resource, the more it feels like insider knowledge worth sharing.',
      },
    ],
    applicationToApp: 'Extract 7 standalone lead magnets — one per course. Each gets its own landing page at /resources/[slug] with an email gate. User downloads the PDF, enters the nurture funnel, gets sequence toward the full course. These also function as Facebook ad assets.',
    implementationSteps: [
      { step: 'Identify extractable assets per course', detail: 'Referral Relationships → "Seven Touches Referral Script" | Reviews → "5 HIPAA-Safe Review Request Templates" | PT → "PT Profile Optimization Checklist" | Community Groups → "12 Groups Every PMHNP Should Join" | Brand → "Professional Bio Template" | Website → "5-Page Website Blueprint" | Analytics → "Weekly 15-Min Marketing Tracker"' },
      { step: 'Create PDF assets', detail: 'Design branded, professional PDFs for each lead magnet. NP Marketing Hub branding, clean layout, actionable content. Include a "Want the full course? It\'s free" CTA at the end.' },
      { step: 'Build /resources/[slug] pages', detail: 'Public landing pages with email gate. Format: headline → what you get → preview snippet → email form → download. Minimal, focused, no navigation distraction.' },
      { step: 'Email nurture sequences', detail: 'After download: Day 0: deliver the resource. Day 2: "Want to go deeper? The full course is free." Day 5: related tip. Day 7: "Start the course" CTA. Day 14: social proof ("X PMHNPs have completed this course").' },
      { step: 'Facebook ad integration', detail: 'Each lead magnet = one Facebook ad campaign. "Download the 5 HIPAA-Safe Review Request Templates (Free)" → landing page → email capture → nurture → course → app.' },
      { step: 'In-course content upgrades', detail: 'At the end of key lessons: "Download this framework as a PDF to keep." Encourages course completion AND creates a shareable asset.' },
    ],
    platformNotes: [
      { platform: 'facebook', note: 'Lead magnets are the #1 Facebook ad format for education products. Use Facebook Lead Ads (native form within Facebook — no landing page needed) for maximum conversion. The offer — a free, specific, immediately useful template or checklist — is exactly what works in PMHNP Facebook Groups. Users can also share the lead magnet pages organically: "Just downloaded these HIPAA-safe review templates, super helpful" → peers click → email capture → funnel.' },
      { platform: 'general', note: 'Lead magnets serve dual purpose: (1) paid acquisition via Facebook/LinkedIn ads, and (2) organic sharing via Facebook Groups and peer-to-peer text messages. The more niche and specific the resource (\"for PMHNPs in private practice\"), the higher the conversion rate and share rate.' },
    ],
    impact: 'high',
    effort: 'medium',
    wave: 'B',
    status: 'complete', // shipped: 7 lead magnets, email-gated /resources page, lead capture API
    category: 'content',
  },
  {
    id: 'micro-credentials',
    title: 'Micro-Credentials & Badge System',
    subtitle: 'Digital badges per course, stackable master credential, verification pages',
    problem: 'Certificates exist but they\'re static — a PDF and a public page. No badge images, no stackable credential system, no \"collection\" mentality, no master designation for completing all courses. The credential doesn\'t feel like a professional achievement worth displaying — it feels like a printout.',
    caseStudies: [
      {
        company: 'Credly (Pearson)',
        insight: 'Powers digital credentials for AWS, Google, IBM. Key insight: verifiable, stackable micro-credentials create a \"collection\" mentality where professionals want to earn the complete set. Each badge earned and shared is an organic impression. Badges contain embedded metadata — issuer, criteria, date, verification link — making them trustworthy.',
        metric: 'Used by AWS, Google, IBM for professional credentials',
      },
      {
        company: 'Canva Design School',
        insight: 'Uses \"Global Graduate\" and \"LinkedIn Official\" badges to gamify course completion. These aren\'t just internal markers — they\'re designed to be shared externally. The badge itself is the marketing asset.',
      },
      {
        company: 'Duolingo',
        insight: 'League system (Bronze → Diamond) and streak badges create visible, shareable markers of progress. Users screenshot their achievements and share on social media because the badges have social currency — they make the user look dedicated and accomplished.',
      },
    ],
    applicationToApp: 'Create digital badge images for each course. Complete all 7 → earn the \"NP Marketing Specialist\" master badge. Each badge is shareable with embedded metadata. Build a public badge verification page and an in-app badge wall. The master credential becomes the aspirational goal that drives full Academy completion.',
    implementationSteps: [
      { step: 'Design 7 course badges + 1 master badge', detail: 'Visually distinct badge images per course (matching course color schemes). Master badge: "NP Marketing Specialist" — visually premium, gold/navy, stands apart from individual badges.' },
      { step: 'Badge metadata system', detail: 'Each badge contains: issuer (NP Marketing Academy), earner name, criteria (course completion + quiz pass), issue date, verification URL. Compatible with Open Badges standard for portability.' },
      { step: 'In-app badge wall', detail: 'Profile section showing earned badges (lit) and unearned (grayed). Progress indicator: "5 of 7 — 2 more for NP Marketing Specialist." Creates collection/completion drive.' },
      { step: 'Public verification page', detail: '/badges/[userId] — public page showing all earned badges with verification links. Shareable on any platform. Serves as a professional portfolio of marketing competencies.' },
      { step: 'Share badges to Facebook', detail: 'One-click share to Facebook with badge image and pre-written post. Image should be the badge with text overlay of the course name and earner name.' },
      { step: 'Master credential celebration', detail: 'Full celebration flow when all 7 courses completed: confetti → master badge reveal → share prompt → "You are now an NP Marketing Specialist" messaging. High-emotion moment = high share rate.' },
    ],
    platformNotes: [
      { platform: 'facebook', note: 'Badge images shared on Facebook get high engagement in professional groups because they\'re visual achievements — they look like professional credentials, not ads. The "NP Marketing Specialist" master badge especially has social currency in PMHNP Groups. Design badges to be visually impressive at Facebook\'s preview size (1200x630). Consider creating a "badge earned" image template that includes the earner\'s name prominently — personalization increases share rates.' },
      { platform: 'linkedin', note: 'Badges should be compatible with LinkedIn\'s "Licenses & Certifications" section format. The NP Marketing Specialist designation has professional credibility value on LinkedIn profiles.' },
    ],
    impact: 'medium',
    effort: 'medium',
    wave: 'C',
    status: 'complete', // shipped: 10 course badges + master badge + badge wall + badge API
    category: 'credentials',
  },
  {
    id: 'signature-virality',
    title: 'Signature Virality on Generated Content',
    subtitle: 'Subtle branding on app outputs — websites, bios, posts — that users share publicly',
    problem: 'The app generates visible, public-facing outputs: professional bios (shared on Psychology Today, LinkedIn, websites), GBP posts (published on Google Business), practice websites (live on the internet), review request templates (sent to patients). None carry any NP Marketing Hub attribution. Every output is a missed impression.',
    caseStudies: [
      {
        company: 'Canva',
        insight: 'Every free-tier design includes a \"Made with Canva\" watermark. This \"signature virality\" turns every user\'s output into marketing. The watermark is subtle enough not to degrade the product but visible enough to drive awareness. Removing it is a paid feature.',
      },
      {
        company: 'HubSpot',
        insight: 'Every free-tier landing page, form, and email includes \"Powered by HubSpot.\" This signature model reportedly drives more free signups than their paid advertising. The free users become the distribution channel.',
      },
      {
        company: 'EdTech Viral Research',
        insight: 'Include a \"Powered by [Platform]\" link on shared certificates, student portfolios, or public course pages. This drives awareness from existing users\' output. The key is making the attribution feel like a feature (credibility) rather than advertising.',
      },
    ],
    applicationToApp: 'Add subtle, credibility-enhancing attribution to free-tier outputs. Practice websites get a \"Built with NP Marketing Hub\" footer link. Certificate pages already have branding — make the CTA more prominent. Generated bios could include a subtle \"✨ Created with NP Marketing Academy\" note (removable on Pro).',
    implementationSteps: [
      { step: 'Website builder attribution', detail: 'Add "Built with NP Marketing Hub" footer link to all free-tier practice websites. Links to /academy. Remove on Pro plan. Subtle, professional — enhances credibility for the practice.' },
      { step: 'Certificate page CTA enhancement', detail: 'The /certificate/[token] page already has a "Want to earn your own certificates?" section. Make it more compelling: add a course preview, the big stat, and a direct "Start This Course Free" button specific to the course the certificate is for.' },
      { step: 'GBP post attribution (optional)', detail: 'Consider appending "— Learn more practice marketing tips at [url]" to generated GBP posts. Test whether this helps or hurts. May be too aggressive for clinical content.' },
      { step: 'Share-your-website prompt', detail: 'After publishing a practice website: "Share your new site with colleagues who could use one too" with pre-written Facebook/text share options.' },
    ],
    platformNotes: [
      { platform: 'facebook', note: 'When PMHNPs share their new practice website in Facebook Groups ("Just launched my website!"), the NP Marketing Hub footer link is visible to every group member who clicks through. This is passive, free, and ongoing — every active website is a permanent ad. Facebook Groups are where PMHNPs celebrate milestones like website launches.' },
      { platform: 'general', note: 'Signature virality only works if the output is high-quality. If bios, websites, or posts generated by the app are noticeably AI-generated or low-quality, the attribution becomes a liability. Quality of output = effectiveness of signature virality.' },
    ],
    impact: 'medium',
    effort: 'low',
    wave: 'B',
    status: 'complete', // shipped: website footer attribution, bio copy signature, social content copy signature, certificate CTAs
    category: 'sharing',
  },
  {
    id: 'stepps-framework',
    title: 'STEPPS Framework Application Across Academy',
    subtitle: 'Applying Jonah Berger\'s 6 viral principles systematically to every touchpoint',
    problem: 'Viral potential is currently accidental, not engineered. No systematic application of contagion principles across the Academy experience. Course content, completion flows, share prompts, and communications don\'t leverage the psychological drivers that make content spread.',
    caseStudies: [
      {
        company: 'Jonah Berger (Wharton)',
        insight: 'The STEPPS framework explains why things go viral through 6 principles: Social Currency (makes sharer look good), Triggers (environmental cues for recall), Emotion (high-arousal states drive sharing), Public (visible = imitable), Practical Value (useful to others), Stories (information travels inside narratives). Virality is not luck — it\'s design.',
        metric: '93% of word-of-mouth happens offline',
      },
      {
        company: 'Duolingo (STEPPS in Action)',
        insight: 'Streak badges = Social Currency. Daily reminders = Triggers. "Your streak is at risk!" = Emotion (anxiety). League positions visible to friends = Public. Language skills = Practical Value. "I can finally order in French" = Stories. Every engagement mechanic maps to at least one STEPPS principle.',
      },
    ],
    applicationToApp: 'Audit every Academy touchpoint through the STEPPS lens. Certificates = Social Currency. Daily Moves = Triggers. Course hooks ("Most profiles are invisible") = Emotion. Badges on profiles = Public. Templates/scripts = Practical Value. Scenario-based lessons = Stories. Strengthen the weakest principles at each touchpoint.',
    implementationSteps: [
      { step: 'Social Currency audit', detail: 'Certificates and badges make completers look accomplished. Strengthen: add "certified" visual markers to in-app profiles. "NP Marketing Specialist" designation = exclusive club.' },
      { step: 'Triggers audit', detail: 'Daily Moves already creates daily triggers. Add: weekly "Marketing Stat of the Week" Facebook post (with brand mention) that keeps Academy top-of-mind. Connect to something PMHNPs encounter daily — like checking their PT profile or opening Google.' },
      { step: 'Emotion audit', detail: 'Course hooks already use anxiety ("Your profile is invisible"). Strengthen: success stories that inspire awe ("This PMHNP went from 0 to 15 referrals/month"). High-arousal emotions drive sharing; contentment does not.' },
      { step: 'Public audit', detail: 'Certificates are shareable but badges aren\'t visible enough. Strengthen: badge walls, shareable progress images, "X/7 courses completed" public indicators. Make progress observable.' },
      { step: 'Practical Value audit', detail: 'Templates and scripts are already practical. Strengthen: make them standalone-shareable as lead magnets. The more niche and specific, the more \"insider knowledge\" feel, the more sharing.' },
      { step: 'Stories audit', detail: 'Course content uses scenarios (\"Sarah, a PMHNP in Austin...\"). Strengthen: collect real user success stories, feature them in courses and on certificate pages. Encourage learners to share their own transformation stories in Facebook Groups.' },
    ],
    platformNotes: [
      { platform: 'facebook', note: 'Facebook Groups are the #1 environment where STEPPS principles play out for PMHNPs. Social Currency: sharing certificates/badges in groups = looking accomplished in front of peers. Triggers: PMHNP groups have daily posting rhythms. Emotion: private practice struggles (isolation, marketing anxiety) are high-arousal and shared frequently. Public: group posts are visible to all members. Practical Value: downloadable resources get saved and shared. Stories: "Here\'s what worked for my practice" posts get massive engagement in NP groups. Design every shareable asset with Facebook Group dynamics in mind.' },
      { platform: 'general', note: 'Berger\'s research shows 93% of word-of-mouth happens offline — in conversations, text messages, phone calls. PMHNP conferences, local meetups, and peer consultation groups are critical. The certificate, the badge, the lead magnet PDF — these become conversation pieces: "Have you seen this free marketing course for PMHNPs?"' },
    ],
    impact: 'medium',
    effort: 'low',
    wave: 'A',
    status: 'complete', // shipped: Social Currency (certs+badges), Triggers (daily moves+nudges), Emotion (course hooks), Public (badge wall+sharing), Practical Value (templates+lead magnets), Stories (scenarios in lessons)
    category: 'sharing',
  },
];

export const ACADEMY_RESEARCH_INSIGHTS: AcademyResearchInsight[] = [
  {
    source: 'HubSpot Academy Growth Model',
    finding: 'HubSpot Academy built 250,000+ certified professionals by marketing specific skills, not \"the Academy.\" Individual certification landing pages convert independently as ad destinations. Globally recognized badges added to LinkedIn profiles drive organic acquisition. Free education → platform adoption → paid conversion.',
    relevance: 'Our Academy is marketed as a monolith. Individual course pages with specific pain-point hooks would convert dramatically better — both for organic search and paid Facebook ads.',
    facebookAngle: 'HubSpot\'s model works even better on Facebook where specific, pain-point-driven content outperforms generic \"check out this platform\" posts. A Facebook ad saying \"Free course: How to get reviews without feeling awkward\" > \"Free marketing academy for nurses.\"',
  },
  {
    source: 'Canva Design School Strategy',
    finding: 'Canva embeds education inside the product — tutorials are adjacent to the tools they teach. Certifications are designed as LinkedIn marketing assets. Curriculum is segmented by persona (\"for marketers,\" \"for educators\"). Localization and frequent updates tied to product launches keep content fresh and relevant.',
    relevance: 'We already have the tool-education connection (courses unlock features). The gap is making the certificates/badges genuinely shareable and persona-segmenting our courses for different PMHNP career stages (new grad, established practice, scaling).',
    facebookAngle: 'Canva\'s certification sharing works on LinkedIn. For PMHNPs, this same dynamic plays out on Facebook — where they celebrate professional milestones, ask for advice, and share resources with peers.',
  },
  {
    source: 'Duolingo Growth Loops',
    finding: 'Duolingo moved from linear funnels to self-sustaining growth loops. Every user interaction strengthens the product and brings in more users. \"Natural sharing moments\" at achievements (100-day streak, league advancement) drive organic acquisition. 1 billion+ personalized notifications/year. 500+ simultaneous A/B tests.',
    relevance: 'Our Academy has linear progression (take course → get cert → done). No loop. The loop would be: take course → earn badge → share badge → colleague signs up → they take course → they share → loop continues. Certificate sharing is the viral loop we\'re missing.',
    facebookAngle: 'Duolingo\'s social sharing triggers translate directly to Facebook Group behavior. PMHNPs posting \"Just completed my 7th course!\" with a badge image in their NP Group creates the same social dynamics as a Duolingo streak screenshot.',
  },
  {
    source: 'Jonah Berger — STEPPS Contagion Framework',
    finding: 'Six principles drive virality: Social Currency (sharing makes people look good), Triggers (environmental cues), Emotion (high-arousal states), Public (visible = imitable), Practical Value (useful), Stories (narratives carry information). 93% of word-of-mouth occurs offline. Content characteristics matter more than messenger status.',
    relevance: 'Our strongest STEPPS elements: Practical Value (templates, scripts), Social Currency (certificates), Triggers (daily moves). Weakest: Public (progress isn\'t visible enough), Stories (no user success stories), Emotion (course content is informational, not emotionally activating).',
    facebookAngle: 'Facebook Groups amplify every STEPPS principle. In a closed PMHNP Group, sharing a certificate = Social Currency among the exact right peers. Practical resources (templates) get pinned and saved. Success stories (\"This is what I did\") drive the highest engagement. Design shareable assets with Facebook Group dynamics in mind.',
  },
  {
    source: 'Digital Credentials & Credly Research',
    finding: 'Verifiable, stackable micro-credentials create a \"collection\" mentality. Each badge is embedded metadata (issuer, criteria, date, verification URL). Organic sharing of credentials provides significant reach value. Organizations turn learners into brand evangelists through seamless share flows.',
    relevance: 'Our certificates are static PDFs + a plain public page. Digital badges with embedded metadata, stackable toward a master credential, and one-click social sharing would transform completions from endpoints into viral moments.',
    facebookAngle: 'Badge images perform exceptionally well on Facebook — they\'re visual, they convey achievement, and they prompt congratulatory engagement (likes, comments) which amplifies reach via Facebook\'s algorithm. A badge post gets more engagement than a text post about the same achievement.',
  },
  {
    source: 'Healthcare Education as Referral Currency',
    finding: 'In healthcare, \"education as referral currency\" outperforms traditional incentives (donuts, swag, cash). When a provider becomes a go-to source for professional development, referrals occur naturally. CE credits create \"sticky\" ecosystems. Framing referrals as gifts to peers converts dramatically better than sales framing.',
    relevance: 'PMHNPs recommend resources to each other constantly — in Facebook Groups, at conferences, in peer consultation groups. Our Academy IS the resource. The gap is making it easy and natural to recommend: personal referral links, pre-written share text, tracking, and rewards.',
    facebookAngle: 'Facebook Groups are where PMHNPs ask \"Does anyone know a good resource for [marketing topic]?\" Our users should be the ones answering with their referral link. Pre-written responses for common Facebook Group questions (\"How do I get more referrals?\" → \"I took this free course and it was really helpful: [referral link]\") turn every group question into an acquisition channel.',
  },
  {
    source: 'PLG Lead Magnet Conversion Research',
    finding: 'Free tools solving specific pain points are the most cost-effective acquisition channel. High-converting squeeze pages (40%+) focus on singular goals with the \"What-Why-Next\" framework. Post-conversion \"thank you\" pages are ideal for secondary CTAs. Email nurture sequences convert lead magnet downloads to product adoption.',
    relevance: 'We have 7 courses full of extractable assets (scripts, templates, checklists). Each could be a standalone lead magnet with its own landing page, Facebook ad, and nurture sequence. These are top-of-funnel entry points that don\'t require the commitment of \"sign up for a course.\"',
    facebookAngle: 'Lead magnets are THE proven Facebook ad format for education. Facebook Lead Ads (native in-app form) remove even the landing page friction. \"Download the 5 HIPAA-Safe Review Request Templates (Free)\" as a Facebook ad directly converts to email capture inside Facebook — no redirect needed.',
  },
  {
    source: 'Niche Network Effects',
    finding: 'In niche professional communities, viral loops are disproportionately powerful because audience overlap is massive. When one member shares, their connections are overwhelmingly other members of the same profession. You don\'t need mass-market virality — you need niche network effects.',
    relevance: 'PMHNPs are estimated at 15,000-20,000 practitioners. When one shares a certificate in a PMHNP Facebook Group of 5,000 members, that\'s potentially 25-33% of the entire profession seeing it. Three or four active sharers could reach the majority of the community.',
    facebookAngle: 'This is the single most important insight for Facebook strategy. PMHNP Facebook Groups are concentrated communities — the top 5-10 groups probably contain 60-80% of active PMHNPs. Viral in these groups = viral in the profession. Every sharing mechanic should be optimized for Facebook Group dynamics: casual tone, image-first, peer-to-peer framing.',
  },
];

export const ACADEMY_WAVE_DESCRIPTIONS = {
  A: {
    name: 'Make Completions Count',
    description: 'Certificate sharing engine, personal referral links, share prompts at peak moments, STEPPS application',
    timeframe: 'Immediate',
  },
  B: {
    name: 'Create Entry Points',
    description: 'Per-course landing pages with ad-ready meta, lead magnet extraction, signature virality, email nurture sequences',
    timeframe: 'Near-term',
  },
  C: {
    name: 'Build the Credential System',
    description: 'Digital badge system, stackable master credential, badge verification pages, NP Marketing Specialist designation',
    timeframe: 'Longer-term',
  },
};

export const ACADEMY_BOTTOM_LINE = {
  summary: 'Your Academy has the educational content and the course-to-tool pipeline. What\'s missing is the viral distribution layer — the infrastructure that turns every completion into an acquisition event.',
  keyInsight: 'PMHNPs are a tight-knit, credential-oriented professional community. When one shares a certificate on Facebook, their connections are disproportionately other PMHNPs. In a community of ~15,000-20,000 practitioners, every share reaches dozens of potential users. You don\'t need mass-market virality — you need niche network effects.',
  facebookInsight: 'PMHNPs live on Facebook, not LinkedIn. The top 5-10 PMHNP Facebook Groups likely contain 60-80% of active practitioners. Every sharing mechanic — certificates, badges, referral links, lead magnets — should be optimized for Facebook Group dynamics: casual peer-to-peer tone, image-first posts, and framing that helps the sharer look helpful (not salesy).',
  highestLeverage: 'Add one-click Facebook sharing to certificate completions. One button. Pre-written Group-friendly post. OG-optimized preview image. Every completion becomes a free ad that reaches the exact right audience in the exact right context.',
};

export const CURRENT_ACADEMY_AUDIT = {
  strengths: [
    '7 courses / 31 lessons with quizzes and 6 interactive content block types',
    'Certificate system with shareToken, certificate numbers, PDF download, public /certificate/[token] page',
    'Feature gating — courses unlock tools, creating intrinsic motivation to complete',
    'Academy landing page at /academy — full sales page with course explorer, trust strip, testimonials',
    'Signup source tracking — signupSource field distinguishes direct vs. academy signups',
    'Each course has a compelling hook with mechanism-based framing (73% referrals, 4.8★ needed, 5 PT ranking factors)',
  ],
  gaps: [
    '✅ Certificate social sharing — Facebook/LinkedIn/X share buttons with pre-written post text (RESOLVED)',
    '✅ OG meta tags on certificate pages — branded card previews on social media (RESOLVED)',
    '✅ Referral tracking system — personal referral codes, downstream attribution (RESOLVED)',
    'No per-course landing pages — one monolithic /academy page for all 7 courses',
    'No digital badge system — certificates are PDFs, not visual credential assets',
    'No lead magnet extraction — templates/scripts locked inside full course experience',
    '✅ Facebook-optimized sharing at certificate completion (RESOLVED)',
    '✅ Post-completion share prompt flow — celebration → share buttons → PDF download (RESOLVED)',
    '✅ Certificate CTA links to Academy with course-specific hooks (RESOLVED)',
  ],
};