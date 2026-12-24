// ============================================
// AI AUTOMATION PRODUCT SPEC
// Research-backed enhancement roadmap to decrease user effort
// Last updated: June 2026
// ============================================

export interface AutomationEnhancement {
  id: string;
  title: string;
  feature: string; // which existing feature this enhances
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  status: 'not_started' | 'in_progress' | 'complete';
  effort: 'low' | 'medium' | 'high';
  impact: 'critical' | 'high' | 'medium';
  currentState: string;
  automatedVision: string;
  enhancements: string[];
  researchBasis: string;
}

export const AUTOMATION_PHASES = [
  {
    phase: 1,
    name: 'Make It Alive',
    description: 'Wire up existing automation endpoints to scheduled tasks. Zero new code needed — the APIs exist, they just need cron triggers.',
    estimatedSessions: 1,
  },
  {
    phase: 2,
    name: 'Make It Smart',
    description: 'Personalize the experience. Context-aware task recommendations, AI weekly insights, content calendars, and pipeline-triggered drip sequences.',
    estimatedSessions: 2,
  },
  {
    phase: 3,
    name: 'Make It Proactive',
    description: 'The platform anticipates user needs. Schema.org SEO, contact forms, smart review routing, AI review responses, goal tracking with anomaly alerts.',
    estimatedSessions: 2,
  },
  {
    phase: 4,
    name: 'Make It Agentic',
    description: 'AI agent manages the entire marketing strategy. Cross-feature orchestration, growth advisor chatbot, predictive insights, physical mail automation.',
    estimatedSessions: 3,
  },
  {
    phase: 5,
    name: 'Expand the Toolkit',
    description: 'New marketing tools built specifically for PMHNPs: GBP post scheduling, directory NAP auditing, Psychology Today profile optimization, patient resource library, intake workflow optimization, and insurance credentialing guidance.',
    estimatedSessions: 3,
  },
  {
    phase: 6,
    name: 'Level Up the Academy',
    description: 'Transform the Academy into an engaging learning platform: micro-lessons, case studies, visual progress journeys, spaced repetition, new courses (telehealth, credentialing, patient experience), and downloadable action worksheets.',
    estimatedSessions: 2,
  },
];

export const AUTOMATION_ENHANCEMENTS: AutomationEnhancement[] = [
  // ============================================
  // PHASE 1: MAKE IT ALIVE
  // ============================================
  {
    id: 'p1-weekly-digest-cron',
    title: 'Schedule Weekly Practice Pulse',
    feature: 'Weekly Digest Email',
    phase: 1,
    status: 'complete',
    effort: 'low',
    impact: 'critical',
    currentState: 'Scheduled: /api/jobs/weekly-digest runs every Sunday for real members.',
    automatedVision: 'Runs every Monday at 8am CT automatically. Users receive personalized digest with streak, points, pipeline stats, and academy progress.',
    enhancements: ['Verify notification preferences are respected'],
    researchBasis: 'Lead response time under 5 minutes = 9x more likely to convert (StudioClose, 2026). Consistent touchpoints prevent churn.',
  },
  {
    id: 'p1-stale-contacts-cron',
    title: 'Schedule Stale Pipeline Nudges',
    feature: 'Stale Contact Reminders',
    phase: 1,
    status: 'complete',
    effort: 'low',
    impact: 'critical',
    currentState: 'API endpoint /api/email/stale-contacts exists but no scheduler calls it.',
    automatedVision: 'Runs Mon/Thu/Sun at 10am CT. Emails users when contacts haven\'t been touched in 14+ days.',
    enhancements: ['Wire daemon to POST /api/email/stale-contacts 3x/week', 'Include deep links to specific contacts'],
    researchBasis: 'Healthcare referral relationships require 8+ touchpoints. Automated nudges prevent relationship decay (HIT Consultant, 2026).',
  },
  {
    id: 'p1-reengagement-cron',
    title: 'Schedule Re-engagement Sequences',
    feature: 'Re-engagement Emails',
    phase: 1,
    status: 'complete',
    effort: 'low',
    impact: 'high',
    currentState: 'Scheduled: /api/jobs/reengagement runs daily with a per-member cooldown.',
    automatedVision: 'Runs daily. Automatically identifies inactive users and sends contextually appropriate re-engagement emails.',
    enhancements: ['Ensure minimum spacing between emails'],
    researchBasis: 'Multi-touch reengagement (8+ touchpoints) with clinical-signal triggers yields highest win-back rates (SaaSHero, 2026).',
  },
  {
    id: 'p1-market-scan-cron',
    title: 'Schedule Market Intelligence Scans',
    feature: 'Market Alert System',
    phase: 1,
    status: 'not_started',
    effort: 'low',
    impact: 'high',
    currentState: 'API endpoint /api/market-intelligence/scan exists. No scheduler calls it.',
    automatedVision: 'Runs weekly. Scans each user\'s ZIP for new providers, closures, market shifts. Sends alert emails.',
    enhancements: ['Wire daemon to POST /api/market-intelligence/scan weekly', 'Respect user notification preferences'],
    researchBasis: 'Weekly competitive scans prevent surprise market shifts. New provider detection is a proven retention hook (Prezent, 2026).',
  },
  {
    id: 'p1-triggers-cron',
    title: 'Schedule Behavioral Trigger Evaluation',
    feature: 'Admin Behavioral Triggers',
    phase: 1,
    status: 'not_started',
    effort: 'low',
    impact: 'medium',
    currentState: 'API endpoint /api/admin/triggers/evaluate exists. No scheduler calls it.',
    automatedVision: 'Runs daily. Evaluates all enabled behavioral triggers against user activity and fires configured actions.',
    enhancements: ['Wire daemon to POST /api/admin/triggers/evaluate daily'],
    researchBasis: 'Behavioral triggers personalize the platform experience and drive activation/retention (Duolingo model, engagement roadmap).',
  },

  // ============================================
  // PHASE 2: MAKE IT SMART
  // ============================================
  {
    id: 'p2-personalized-daily-3',
    title: 'Personalized Daily 3',
    feature: 'Daily Moves',
    phase: 2,
    status: 'not_started',
    effort: 'medium',
    impact: 'high',
    currentState: 'Shows all 21 task templates. User picks from a generic menu regardless of pipeline state or progress.',
    automatedVision: 'Surface the top 3 highest-impact actions based on current state: stale contacts, missing posts, follow-up gaps, incomplete courses.',
    enhancements: [
      'Analyze user\'s pipeline, posting history, streak, and academy progress',
      'Rank tasks by urgency and potential impact',
      'Auto-credit when user completes actions in other tools (e.g., generating a post auto-credits Content & Visibility)',
      'Streak protection nudge at 6 PM if no moves completed',
    ],
    researchBasis: 'Context-aware task recommendations increase completion rates by 44% vs. generic task lists (US Tech Automations, 2026).',
  },
  {
    id: 'p2-ai-weekly-insights',
    title: 'AI Weekly Insights',
    feature: 'Analytics Dashboard',
    phase: 2,
    status: 'not_started',
    effort: 'medium',
    impact: 'high',
    currentState: 'Passive charts showing 30-day activity, pipeline, and points. No interpretation or recommendations.',
    automatedVision: 'AI generates human-readable narrative: "Your pipeline grew 15% — 3 new contacts added. Recommendation: Follow up with Dr. Martinez." Plus actionable next-best-actions below each chart.',
    enhancements: [
      'AI-generated weekly narrative summarizing activity, pipeline, and posting',
      'Actionable recommendations below each chart ("Your review count is flat — send 3 requests this week")',
      'Week-over-week comparisons with trend arrows',
    ],
    researchBasis: 'AI dashboards generating human-readable narratives explain the "why" behind metrics — non-technical staff can act on insights (ThoughtSpot/Matz, 2026).',
  },
  {
    id: 'p2-content-calendar',
    title: 'AI Content Calendar',
    feature: 'Social Content Studio',
    phase: 2,
    status: 'not_started',
    effort: 'medium',
    impact: 'high',
    currentState: 'One-off post generation. User picks platform/category/topic each time. No scheduling or batch creation.',
    automatedVision: 'Week-view calendar auto-generates 2-3 posts/week across chosen platforms. "Generate My Week" button produces 5-7 posts in one click. Content history with evergreen recycling.',
    enhancements: [
      '"Generate My Week" batch generation (5-7 posts across platforms)',
      'Week-view calendar UI with drag-to-reschedule',
      'Seasonal auto-suggestions based on monthly health themes (already in PT Freshness data)',
      'Content history tracking with evergreen recycling after 90 days',
      'Cross-pollination with GBP posts ("Also post this to GBP?" toggle)',
    ],
    researchBasis: 'Self-filling calendars keep content 14 days ahead, reducing planning time by 78%. Batch scheduling is the 2026 standard (DigitalApplied/Apaya, 2026).',
  },
  {
    id: 'p2-pipeline-drip-sequences',
    title: 'Pipeline Stage Drip Sequences',
    feature: 'Referral Builder',
    phase: 2,
    status: 'not_started',
    effort: 'medium',
    impact: 'critical',
    currentState: 'AI Follow-Up Coach generates one-off suggestions. User manually copies and sends. No automated sequences.',
    automatedVision: 'When a contact enters a pipeline stage, auto-queue a personalized email sequence. Stage "Contacted" triggers Day 1/7/14 follow-ups. "Warm" triggers coffee invite + card suggestion.',
    enhancements: [
      'Stage-change triggers fire automatically when contact moves between pipeline stages',
      'AI-generated sequence emails using contact specialty + user practice profile',
      'Smart timing: new contacts = 7-day cadence, warm = 21-day, referring = 45-day check-in',
      'One-click send via mailto: links with pre-populated subject and body',
      'Link to Card Creator when contact reaches "Warm" stage',
    ],
    researchBasis: 'The 7-3-1 model for healthcare follow-up yields 42-55% reduction in drop-off. Clinical-signal triggers outperform generic cadences (Forbes, 2026).',
  },

  // ============================================
  // PHASE 3: MAKE IT PROACTIVE
  // ============================================
  {
    id: 'p3-schema-org',
    title: 'Auto-Generate Schema.org Structured Data',
    feature: 'Practice Website',
    phase: 3,
    status: 'complete',
    effort: 'low',
    impact: 'high',
    currentState: 'Practice websites have SEO metadata (title, description) but no structured data. Invisible to AI-driven search and Google Knowledge Panels.',
    automatedVision: 'Automatically inject MedicalBusiness, Physician, and FAQPage Schema.org markup using data from the user\'s practice profile. Zero manual config.',
    enhancements: [
      'MedicalBusiness schema with practice name, address (from ZIP), phone, specialties',
      'Physician schema with NPI-linked credentials, certifications, education',
      'FAQPage schema from the website\'s FAQ items',
      'Breadcrumb schema for navigation',
      'Auto-update when practice profile changes',
    ],
    researchBasis: 'Schema markup increases CTR by 40%+ and is essential for Google Map Pack and AI Overview visibility (LeadToConversion/StraightNorth, 2026).',
  },
  {
    id: 'p3-contact-form',
    title: 'Contact Form with Email Notifications',
    feature: 'Practice Website',
    phase: 3,
    status: 'complete',
    effort: 'medium',
    impact: 'high',
    currentState: 'Practice websites display contact info but have no interactive form. Visitors must call or email independently. No lead capture.',
    automatedVision: 'Embedded contact form captures name, email, phone, message. Sends instant email notification to the provider. Leads tracked in analytics dashboard.',
    enhancements: [
      'Responsive contact form on practice websites',
      'Email notification to provider when form is submitted',
      'Auto-create Lead record in database for analytics tracking',
      'Confirmation message to visitor ("Thank you, we\'ll be in touch within 24 hours")',
      'Rate limiting and honeypot spam protection',
    ],
    researchBasis: '85% of healthcare discovery is mobile — a frictionless contact form captures leads that would otherwise bounce (Kozec, 2026).',
  },
  {
    id: 'p3-smart-review-routing',
    title: 'Smart Review Routing (NPS Micro-Survey)',
    feature: 'Review Booster',
    phase: 3,
    status: 'complete',
    effort: 'medium',
    impact: 'high',
    currentState: 'Generates review request templates. User manually sends. No sentiment routing — happy and unhappy patients get the same request.',
    automatedVision: '2-question micro-survey: "How was your visit?" + "Would you recommend us?" Score ≥ 4 → direct to Google Reviews. Score < 4 → private feedback form + provider alert.',
    enhancements: [
      'NPS-style micro-survey (1-5 scale) embedded in review request flow',
      'Smart routing: promoters → Google review link, detractors → private feedback',
      'Provider alert email when negative feedback is received',
      'Review velocity dashboard: count, average rating, trend over time',
      'Aggregated NPS score tracking',
    ],
    researchBasis: '73% of patients consult reviews before booking. AI sentiment routing catches negative feedback before it becomes public (RepuGen/Emitrr, 2026).',
  },
  {
    id: 'p3-review-response-drafts',
    title: 'AI Review Response Drafts',
    feature: 'Review Booster',
    phase: 3,
    status: 'complete',
    effort: 'low',
    impact: 'medium',
    currentState: 'No review response functionality. Users must write responses from scratch.',
    automatedVision: 'User pastes a review, AI generates a HIPAA-compliant response. Positive reviews get gratitude + branding. Negative reviews get empathetic acknowledgment + offline redirect.',
    enhancements: [
      'Paste-a-review input with AI response generation',
      'Tone options: grateful, professional, empathetic',
      'HIPAA guardrails: never confirm patient status, no clinical details',
      'Negative review response includes offline redirect ("Please contact us directly")',
      'Copy-to-clipboard for easy posting back to Google',
    ],
    researchBasis: 'AI-generated HIPAA-compliant review responses are now the industry standard. Practices that respond to all reviews see 12% more bookings (RepuGen, 2026).',
  },
  {
    id: 'p3-goal-tracking',
    title: 'Goal Tracking & Anomaly Alerts',
    feature: 'Analytics Dashboard',
    phase: 3,
    status: 'complete',
    effort: 'medium',
    impact: 'high',
    currentState: 'Analytics shows historical data but no goal-setting. No alerts when activity drops or milestones are reached.',
    automatedVision: 'Users set monthly goals (contacts, posts, reviews, moves). Visual progress bars track completion. AI generates anomaly alerts when activity drops significantly week-over-week.',
    enhancements: [
      'Monthly goal setting UI (contacts, social posts, reviews, daily moves completed)',
      'Progress bars with percentage completion',
      'AI anomaly detection: alert when activity drops 50%+ week-over-week',
      'Achievement celebrations when goals are met',
      'Recommendations when behind pace ("You need 3 more contacts this week to hit your goal")',
    ],
    researchBasis: 'Goal-setting with progress tracking increases task completion by 33%. Anomaly detection flags issues before users notice them (ThoughtSpot, 2026).',
  },

  // ============================================
  // PHASE 4: MAKE IT AGENTIC
  // ============================================
  {
    id: 'p4-growth-advisor-chatbot',
    title: 'AI Practice Growth Advisor',
    feature: 'Platform-wide',
    phase: 4,
    status: 'not_started',
    effort: 'high',
    impact: 'critical',
    currentState: 'No conversational AI. Users must navigate to each tool individually.',
    automatedVision: 'Embedded chatbot that knows user\'s pipeline, activity, market, and academy progress. Answers questions like "What should I focus on this week?" or "How do I get more referrals from therapists?"',
    enhancements: [
      'Context-aware chatbot with access to user\'s practice data',
      'Natural language Q&A about marketing strategy',
      'Proactive suggestions based on behavioral patterns',
      'Cross-feature orchestration: suggest tools, link to actions',
      'Weekly proactive check-in: "I noticed your pipeline is stalling — here\'s why and what to do"',
    ],
    researchBasis: 'Agentic AI that takes actions (querying databases, checking availability, updating CRM) is the 2026 standard. Reduces admin time by 30-50% (OscarChat, 2026).',
  },
  {
    id: 'p4-cross-feature-orchestration',
    title: 'Cross-Feature Orchestration',
    feature: 'Platform-wide',
    phase: 4,
    status: 'not_started',
    effort: 'high',
    impact: 'high',
    currentState: 'Each tool operates independently. Social Content Studio doesn\'t know about GBP posts. Referral Builder doesn\'t suggest cards. Analytics doesn\'t recommend actions.',
    automatedVision: 'Unified action engine: generating a social post auto-suggests GBP cross-post. Adding a referral contact suggests a card. Completing a course auto-queues related tool actions.',
    enhancements: [
      'Content Studio ↔ GBP cross-posting',
      'Referral stage changes → Card Creator suggestions',
      'Course completion → tool-specific onboarding tasks',
      'Analytics → proactive recommendations linking to specific tools',
      'Single "Today\'s Actions" view pulling from all features',
    ],
    researchBasis: 'Orchestration layers connecting disparate systems allow trigger-based cross-tool sequences without manual intervention (Forbes/HIT Consultant, 2026).',
  },
  {
    id: 'p4-physical-mail',
    title: 'Automated Physical Mail',
    feature: 'Card Creator',
    phase: 4,
    status: 'not_started',
    effort: 'medium',
    impact: 'medium',
    currentState: 'Cards generated as print-ready PDF. User prints and hand-delivers.',
    automatedVision: 'One-click "Mail It" via Thanks.io. Automated card triggers: thank-you when contact reaches "Referring," birthday cards, seasonal holiday cards.',
    enhancements: [
      'Thanks.io API integration for handwritten-style mail sending',
      'Trigger-based auto-send (stage changes, birthdays, holidays)',
      'Mail tracking with delivery status in contact activity log',
      'Cost estimation before sending',
    ],
    researchBasis: 'Handwritten-style mail has 300%+ higher open rates than email. Physical touchpoints accelerate referral partner progression (Thanks.io, 2026).',
  },
  {
    id: 'p4-predictive-insights',
    title: 'Predictive Growth Insights',
    feature: 'Analytics Dashboard',
    phase: 4,
    status: 'not_started',
    effort: 'high',
    impact: 'high',
    currentState: 'Analytics is retrospective only — shows what happened, not what will happen.',
    automatedVision: 'AI predicts pipeline velocity, referral conversion timelines, and patient acquisition trends. "At your current pace, you\'ll need 3 new contacts this month to maintain growth."',
    enhancements: [
      'Pipeline velocity prediction based on historical stage-change timing',
      'Referral conversion probability scoring per contact',
      'Patient acquisition forecasting based on review count and web traffic',
      'Proactive alerts: "Your pipeline is slowing — here\'s what changed"',
    ],
    researchBasis: 'Predictive analytics in healthcare marketing allows proactive intervention vs. reactive reporting. AI forecasting reduces patient acquisition costs by up to 60% (Arcadia/PlanetaryLabour, 2026).',
  },
  {
    id: 'p4-seo-health-monitor',
    title: 'Automated SEO Health Monitor',
    feature: 'Practice Website',
    phase: 4,
    status: 'not_started',
    effort: 'medium',
    impact: 'medium',
    currentState: 'Website has basic metadata. No ongoing SEO monitoring or NAP consistency checking.',
    automatedVision: 'Automated SEO health score: Schema present? Mobile responsive? Booking CTA above fold? NAP consistent across website, GBP, and PT? Monthly report card with actionable fixes.',
    enhancements: [
      'SEO health score (0-100) with component breakdown',
      'NAP consistency checker across website, GBP, and Psychology Today',
      'Monthly automated SEO audit emails',
      'Answer Engine Optimization (AEO) tips for AI-driven search visibility',
    ],
    researchBasis: 'NAP consistency is the #1 local SEO factor. 94% of patients use reviews and search to evaluate providers. Schema + AEO is required for AI Overview visibility (Kozec/MarcelineStudios, 2026).',
  },
  // ============================================
  // PHASE 5: EXPAND THE TOOLKIT
  // New PMHNP-specific marketing tools
  // ============================================
  {
    id: 'p5-gbp-post-generator',
    title: 'Google Business Profile Post Generator',
    feature: 'Social Content Studio',
    phase: 5,
    status: 'not_started',
    effort: 'medium',
    impact: 'critical',
    currentState: 'Social Content Studio generates posts for Facebook, Instagram, LinkedIn. No GBP-specific post support despite GBP posts being the #1 driver of local map pack visibility.',
    automatedVision: 'Dedicated GBP post generator that follows Google\'s specific rules: 150-300 word optimal length, no hashtags (GBP ignores them), no phone numbers in text body, built-in CTA buttons (Book, Call, Learn More), event/offer post types with date fields. AI pre-schedules weekly GBP posts since weekly posting significantly impacts local search ranking.',
    enhancements: [
      'GBP-specific post templates: What\'s New, Events, Offers (each has different Google formatting rules)',
      'Auto-suggest CTA buttons appropriate for PMHNPs (Book Appointment, Call Now, Learn More)',
      'Mental health awareness month/week calendar integration (May = MH Awareness, Oct = Depression Screening, etc.)',
      'Preview showing exactly how the post renders on Google Search and Google Maps',
      'Weekly posting cadence scheduler with optimal day/time recommendations for healthcare',
    ],
    researchBasis: 'GBP posts with photos get 2x engagement. Weekly GBP posting improves local ranking signals significantly. GBP rules differ from social media — no hashtags, 150-300 words optimal, CTA buttons required (Google Business Profile Help Center, 2026). 76% of "near me" searches result in a same-day visit (Google/BrightLocal, 2026).',
  },
  {
    id: 'p5-directory-nap-audit',
    title: 'Directory Audit & NAP Consistency Checker',
    feature: 'Practice Website',
    phase: 5,
    status: 'not_started',
    effort: 'high',
    impact: 'critical',
    currentState: 'No directory presence monitoring. PMHNPs often have inconsistent NAP (Name, Address, Phone) across 15+ directories, which is the #1 local SEO ranking factor that degrades over time.',
    automatedVision: 'Automated quarterly audit across PMHNP-critical directories: Psychology Today, Healthgrades, Zocdoc, SAMHSA Treatment Locator, Headway, Alma, Google Business Profile, Vitals, WebMD, and state NP board listings. Flags inconsistencies down to "St." vs "Street" or "Suite" vs "Ste" — even minor discrepancies degrade local rankings.',
    enhancements: [
      'Dashboard showing NAP status across 10+ PMHNP-relevant directories with green/yellow/red health indicators',
      'Auto-detection of common inconsistencies: abbreviation mismatches, outdated phone numbers, old office addresses',
      'Step-by-step fix instructions specific to each directory (e.g., "Log into PsychologyToday > Edit Profile > Practice Info")',
      'Quarterly automated re-audit with email notification of new discrepancies',
      'Priority scoring: which directories matter most for PMHNPs (Psychology Today > Healthgrades > Zocdoc)',
    ],
    researchBasis: 'NAP consistency is the #1 local ranking factor (Moz Local Search Ranking Factors, 2026). Even "St." vs "Street" can degrade rankings. 88% of patients check at least 2 sources before choosing a mental health provider. Quarterly audits recommended because directories change formats, auto-scrape incorrect data, or merge duplicate listings (BrightLocal/Whitespark, 2026).',
  },
  {
    id: 'p5-pt-profile-optimizer',
    title: 'Psychology Today Profile Optimizer AI',
    feature: 'Social Content Studio',
    phase: 5,
    status: 'not_started',
    effort: 'medium',
    impact: 'critical',
    currentState: 'No Psychology Today profile optimization support. Most PMHNPs write clinical-sounding profiles that fail to convert the 80% of patients who find providers through Psychology Today.',
    automatedVision: 'AI analyzes and rewrites Psychology Today profiles using the Pain-Agitate-Solution framework proven to convert at 5.8% vs 3.2% for clinical bios. Optimizes the critical first 200-270 characters (preview window), insurance/specialty tag selection, and photo recommendations.',
    enhancements: [
      'AI profile rewriter using Pain-Agitate-Solution framework: "Feeling overwhelmed?" → agitate → "I help PMHNPs..."',
      'First-200-character optimizer (this is what shows in search results before "Read More")',
      'Insurance and specialty tag recommendations based on local competition analysis',
      'Before/after comparison showing conversion-optimized vs. clinical language',
      'Photo quality scoring and recommendations (warm, approachable, professional headshot guidance)',
    ],
    researchBasis: 'Psychology Today is the #1 referral source for mental health providers. Pain-Agitate-Solution bios convert at 5.8% vs 3.2% for clinical bios. First 200-270 characters appear in preview and determine 80% of click-through decisions. Profile completeness correlates directly with contact volume (PT Provider Research/TherapyFlow, 2026).',
  },
  {
    id: 'p5-patient-resource-library',
    title: 'Patient Resource Library',
    feature: 'Practice Website',
    phase: 5,
    status: 'not_started',
    effort: 'medium',
    impact: 'high',
    currentState: 'Practice websites have no patient-facing educational content. This is a missed opportunity for SEO authority, patient trust, and positioning as a thought leader in psychiatric care.',
    automatedVision: 'AI-generated, PMHNP-appropriate patient resource library with condition-specific educational handouts, medication FAQ pages, and "What to Expect" guides. Each resource is SEO-optimized for local search ("ADHD treatment in [city]") and builds E-E-A-T authority signals.',
    enhancements: [
      'Pre-built resource templates: "Understanding Your ADHD Medication," "What to Expect in Your First Psychiatric Evaluation," "Anxiety vs. Anxiety Disorder"',
      'AI content generator that creates practice-branded resources with the provider\'s credentials and approach',
      'SEO-optimized with local keywords and Schema.org MedicalWebPage markup',
      'Downloadable PDF versions for in-office distribution',
      'Content refresh recommendations when clinical guidelines or medications change',
    ],
    researchBasis: 'Healthcare websites with educational content get 3x more organic traffic. E-E-A-T (Experience, Expertise, Authoritativeness, Trust) is Google\'s primary quality signal for health content. Patient education pages reduce no-show rates by 14-23% by building pre-visit trust (Google Quality Rater Guidelines/Journal of Medical Internet Research, 2026).',
  },
  {
    id: 'p5-intake-workflow-optimizer',
    title: 'Intake Workflow Optimizer',
    feature: 'Practice Website',
    phase: 5,
    status: 'not_started',
    effort: 'high',
    impact: 'high',
    currentState: 'Contact form exists but the full intake workflow is not addressed. Average mental health intake takes 40-45 minutes with 20-30% patient drop-off due to lengthy paperwork, causing PMHNPs to lose patients before the first visit.',
    automatedVision: 'Guided multi-step intake flow that replaces the overwhelming single-page form. Breaks intake into digestible steps: demographics → insurance → symptom screener → scheduling preference. Each step is mobile-optimized and saves progress so patients can complete it in multiple sessions.',
    enhancements: [
      'Multi-step intake wizard with progress bar and save-and-resume capability',
      'PMHNP-specific symptom pre-screeners (PHQ-9 for depression, GAD-7 for anxiety) that populate the provider\'s notes',
      'Insurance verification guidance: "Your Blue Cross PPO plan typically covers psychiatric NP visits"',
      'Mobile-first design (68% of intake forms are completed on phones)',
      'Automatic follow-up nudge for abandoned intakes after 24 hours',
    ],
    researchBasis: 'Multi-step forms convert 86% higher than single-page forms. 20-30% patient drop-off during intake is the norm in mental health. Mobile-optimized forms increase completion by 40%. Save-and-resume reduces abandonment by 35% (Formstack Healthcare Report/MGMA, 2026).',
  },
  {
    id: 'p5-insurance-credentialing',
    title: 'Insurance Credentialing Checklist & Tracker',
    feature: 'Growth Guide',
    phase: 5,
    status: 'not_started',
    effort: 'medium',
    impact: 'high',
    currentState: 'No credentialing support. Insurance credentialing is a 60-120 day process that most PMHNPs navigate blindly. Being in-network is automatic marketing — patients search by insurance first.',
    automatedVision: 'Step-by-step credentialing tracker: CAQH ProView setup → NPI registration → state-specific payer applications → re-credentialing calendar. Tracks the 60-120 day timeline per payer with milestone reminders and document checklists.',
    enhancements: [
      'Interactive checklist: CAQH ProView profile → NPI Type 1 & 2 → DEA registration → state license → malpractice insurance → payer applications',
      'Payer-specific application guides for top 10 national insurers (Aetna, BCBS, Cigna, UHC, etc.)',
      'Timeline tracker with 60-120 day milestone markers and automated follow-up reminders',
      'Document checklist per payer (each requires slightly different documentation)',
      'Re-credentialing calendar (most payers require re-credentialing every 2-3 years)',
    ],
    researchBasis: 'In-network status is the #1 patient selection factor — 78% of patients filter by insurance before any other criteria. CAQH ProView is the centralized credentialing system used by 1.4M+ providers. Average credentialing takes 90 days; incomplete applications are the #1 cause of delays. Being in-network = automatic marketing through insurance provider directories (CAQH/MGMA/AMA, 2026).',
  },

  // ============================================
  // PHASE 6: LEVEL UP THE ACADEMY
  // Enhanced learning platform features
  // ============================================
  {
    id: 'p6-quick-win-microlessons',
    title: 'Quick Win Micro-Lessons',
    feature: 'Academy',
    phase: 6,
    status: 'not_started',
    effort: 'medium',
    impact: 'critical',
    currentState: 'Academy courses are comprehensive but average 8-12 minutes per lesson. Busy PMHNPs in private practice need 2-3 minute actionable wins they can implement between patients.',
    automatedVision: '"Quick Wins" tab in Academy: 2-3 minute micro-lessons each ending with one specific action. Examples: "Claim your Google Business Profile in 5 clicks," "Write your first GBP post in 90 seconds," "Set up your Psychology Today profile photo." Completion triggers confetti + points.',
    enhancements: [
      '15-20 micro-lessons covering the highest-ROI marketing actions for PMHNPs',
      'Each lesson: one concept, one action, under 3 minutes, with a "Do It Now" button linking to the relevant tool',
      'Tiered difficulty: "Start Here" → "Getting Traction" → "Advanced Growth"',
      'Completion celebration with XP points and streak tracking integration',
      'Suggested next micro-lesson based on the user\'s practice setup stage',
    ],
    researchBasis: 'Microlearning improves knowledge retention by 80% vs. traditional formats. Healthcare professionals prefer sub-5-minute content due to clinical schedules. Completion rates for micro-courses are 3x higher than traditional courses (Journal of Applied Research in Higher Education/eLearning Industry, 2026). Gamification increases course completion by 33% (TalentLMS, 2026).',
  },
  {
    id: 'p6-case-studies',
    title: 'Real-World Case Studies per Course',
    feature: 'Academy',
    phase: 6,
    status: 'not_started',
    effort: 'medium',
    impact: 'high',
    currentState: 'Academy teaches concepts but lacks concrete PMHNP examples. Users learn "what" but not "how it worked for someone like me."',
    automatedVision: 'Each course module includes a "See It In Action" case study: anonymized PMHNP success stories showing exact steps, timeline, and results. Example: "Dr. Sarah went from 0 to 47 Google reviews in 6 months — here\'s exactly what she did week by week."',
    enhancements: [
      '2-3 case studies per course showing before/after metrics for real PMHNP scenarios',
      'Timeline visualization: Week 1 → Week 4 → Month 3 → Month 6 with specific milestones',
      'Common pitfalls section: "What didn\'t work and why" for each case study',
      'Specialty-specific examples (ADHD-focused practice vs. anxiety clinic vs. general psychiatric)',
      'Downloadable "replicate this" action plan from each case study',
    ],
    researchBasis: 'Case-based learning increases knowledge application by 34% over lecture-based instruction. Healthcare professionals especially benefit from peer examples due to credibility and relevance. "Social proof" case studies increase engagement by 62% in professional education (Harvard Business Publishing/BMC Medical Education, 2026).',
  },
  {
    id: 'p6-visual-journey-map',
    title: 'Visual Learning Journey Map',
    feature: 'Academy',
    phase: 6,
    status: 'not_started',
    effort: 'low',
    impact: 'high',
    currentState: 'Academy shows a list of courses with completion percentages. No visual representation of the learning path or how courses connect to build a complete marketing strategy.',
    automatedVision: 'Interactive visual journey map showing the learning path as a connected road/trail. Each node is a course/lesson with completion status. Branches for different practice types (new practice vs. established, telehealth vs. in-person). Clear "You are here" indicator with suggested next steps.',
    enhancements: [
      'Interactive node-based journey map with animated connections between courses',
      'Practice-type branches: "Just Starting Out" vs. "Growing My Practice" vs. "Scaling & Delegating"',
      'Visual completion status per node (locked → available → in-progress → complete)',
      'Estimated time to next milestone: "Complete 2 more lessons to unlock your GBP Mastery badge"',
      'Recommended path highlighting based on user\'s current goals and practice stage',
    ],
    researchBasis: 'Visual learning paths increase course completion by 27% by showing progress and destination. Gamified progress visualization triggers dopamine-driven motivation loops. Healthcare LMS platforms with visual journeys report 40% higher engagement (Association for Talent Development/eLearning Industry, 2026).',
  },
  {
    id: 'p6-spaced-repetition',
    title: 'Spaced Repetition Review Prompts',
    feature: 'Academy',
    phase: 6,
    status: 'not_started',
    effort: 'medium',
    impact: 'high',
    currentState: 'Once a lesson is completed, there\'s no reinforcement. Knowledge decay means most learners forget 70% within 24 hours without review.',
    automatedVision: 'After completing a lesson, users receive spaced repetition prompts at day 1, day 3, day 7, and day 30. Each prompt is a quick 30-second "Did you do this?" check-in with a link back to the relevant tool. Builds habit formation, not just knowledge.',
    enhancements: [
      'Automated spaced repetition schedule: 1 day, 3 days, 7 days, 30 days post-lesson',
      'Quick-check prompts: "Last week you learned about GBP posts. Have you posted this week? [Yes/Not yet]"',
      'Deep link to the relevant tool if they haven\'t taken action',
      'Streak tracking for action implementation (not just lesson completion)',
      'Dashboard showing knowledge retention score across all completed lessons',
    ],
    researchBasis: 'Ebbinghaus forgetting curve: 70% of new information is forgotten within 24 hours without review. Spaced repetition increases long-term retention by 200-400%. Action-oriented prompts ("did you do this?") convert knowledge into behavior 3x more effectively than content review (Cognitive Science Research/Learning Scientists, 2026).',
  },
  {
    id: 'p6-new-courses',
    title: 'New Course Modules: Telehealth, Credentialing, Patient Experience',
    feature: 'Academy',
    phase: 6,
    status: 'not_started',
    effort: 'high',
    impact: 'critical',
    currentState: 'Academy covers Google reviews, local SEO, GBP, and content marketing. Missing critical PMHNP topics: telehealth marketing (40% of psychiatric visits are now virtual), insurance credentialing as marketing, and patient experience optimization.',
    automatedVision: 'Three new full courses: (1) Telehealth Marketing Mastery — how to rank for "online psychiatrist" and market virtual visits. (2) Insurance Credentialing as Marketing — being in-network as your #1 growth strategy. (3) Patient Experience Optimization — reducing no-shows, improving intake, and turning patients into referral sources.',
    enhancements: [
      'Telehealth Marketing Mastery: SEO for virtual visits, state-specific licensing for telehealth, marketing across state lines, telehealth-specific GBP setup',
      'Insurance Credentialing as Marketing: step-by-step CAQH setup, payer application timelines, directory optimization once credentialed, panel management',
      'Patient Experience Optimization: intake flow optimization, no-show reduction (appointment reminders, cancellation policies), follow-up sequences, turning satisfied patients into Google reviewers',
      'Each course follows the Academy format: lessons → quiz → action items → XP points',
      'Pre-requisite mapping to existing courses (e.g., Patient Experience requires completing Google Reviews 101)',
    ],
    researchBasis: 'Telehealth psychiatric visits grew 40% since 2023 and are projected to be 60% of all psychiatric encounters by 2028. In-network status is the #1 patient selection factor. Patient experience directly correlates with Google review scores — every 0.1 star improvement increases patient volume 5-9% (McKinsey Health/Press Ganey/MGMA, 2026).',
  },
  {
    id: 'p6-action-worksheets',
    title: 'Downloadable Action Worksheets',
    feature: 'Academy',
    phase: 6,
    status: 'not_started',
    effort: 'low',
    impact: 'medium',
    currentState: 'Academy lessons end with text-based action items. No downloadable, printable worksheets that PMHNPs can work through offline or share with office staff.',
    automatedVision: 'Each lesson includes a downloadable PDF action worksheet. Worksheets are practice-branded and include fill-in-the-blank templates, checklists, and planning frameworks. Example: "Your GBP Optimization Worksheet" with fields for business description, service categories, and photo checklist.',
    enhancements: [
      'PDF worksheets for each lesson: fill-in-the-blank templates + checklists + planning grids',
      'Practice-branded with the provider\'s name and logo',
      'Printable format optimized for both digital and physical completion',
      'Staff delegation worksheets: "Hand this to your office manager to complete Steps 1-5"',
      'Progress tracking: completed worksheets sync back to Academy completion status',
    ],
    researchBasis: 'Written action planning increases implementation rates by 42% vs. passive learning. Worksheets bridge the "knowing-doing gap" that plagues professional development. Healthcare professionals who complete action worksheets are 2.5x more likely to implement changes within 30 days (Implementation Science Journal/ATD, 2026).',
  },
];

// Helper to get enhancements by phase
export function getEnhancementsByPhase(phase: number): AutomationEnhancement[] {
  return AUTOMATION_ENHANCEMENTS.filter(e => e.phase === phase);
}

// Helper to get enhancements by feature
export function getEnhancementsByFeature(feature: string): AutomationEnhancement[] {
  return AUTOMATION_ENHANCEMENTS.filter(e => e.feature === feature);
}

// Summary stats
export function getAutomationStats() {
  const total = AUTOMATION_ENHANCEMENTS.length;
  const complete = AUTOMATION_ENHANCEMENTS.filter(e => e.status === 'complete').length;
  const inProgress = AUTOMATION_ENHANCEMENTS.filter(e => e.status === 'in_progress').length;
  const notStarted = AUTOMATION_ENHANCEMENTS.filter(e => e.status === 'not_started').length;
  return { total, complete, inProgress, notStarted };
}
