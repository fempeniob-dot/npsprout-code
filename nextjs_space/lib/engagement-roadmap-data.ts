// Engagement Strategy Roadmap — Research-backed product spec
// Based on analysis of Duolingo, Canva, HubSpot, Slack, Noom, Peloton, Notion

export interface CaseStudy {
  company: string;
  insight: string;
  metric?: string;
}

export interface ImplementationStep {
  step: string;
  detail: string;
}

export interface EngagementOpportunity {
  id: string;
  title: string;
  subtitle: string;
  problem: string;
  caseStudies: CaseStudy[];
  applicationToApp: string;
  implementationSteps: ImplementationStep[];
  impact: 'critical' | 'high' | 'medium';
  effort: 'low' | 'medium' | 'high';
  wave: 1 | 2 | 3;
  status: 'not_started' | 'in_progress' | 'complete';
  category: 'activation' | 'retention' | 'engagement' | 'reengagement';
}

export interface ResearchInsight {
  source: string;
  finding: string;
  relevance: string;
}

export const ENGAGEMENT_OPPORTUNITIES: EngagementOpportunity[] = [
  {
    id: 'aha-moment',
    title: 'Define the Aha Moment',
    subtitle: 'Identify the single activation event that predicts retention',
    problem: 'The Getting Started Checklist has 6 milestones, but there\'s no clarity on which action actually predicts whether a user stays or churns. All first actions are treated as equal — they\'re not.',
    caseStudies: [
      {
        company: 'Slack',
        insight: 'Discovered that teams who exchanged 2,000 messages had a 93% retention rate. That single metric reshaped their entire product strategy — every onboarding decision became "how do we get teams to 2,000 messages faster?"',
        metric: '2,000 messages → 93% retention',
      },
      {
        company: 'Facebook',
        insight: 'Found that 7 friends in 10 days was their magic number. Every feature, notification, and suggestion algorithm served that one goal.',
        metric: '7 friends in 10 days',
      },
      {
        company: 'Duolingo',
        insight: 'Their CURR (Current User Retention Rate) framework showed that reducing churn among existing users was 5x more impactful than acquiring new ones. They optimize for keeping users who already activated.',
        metric: 'CURR: retention 5x > acquisition',
      },
    ],
    applicationToApp: 'Use the Admin Intelligence Hub health score data to identify which early actions correlate most strongly with 30-day retention. Hypothesis: completing 3 Daily Moves within the first 7 days is likely the activation event, because it creates the habit loop before novelty wears off.',
    implementationSteps: [
      { step: 'Analyze retention data', detail: 'Query users retained 30+ days vs. churned. Compare their first-week actions.' },
      { step: 'Identify the correlation', detail: 'Which action (Daily Moves, bio generation, first referral) has the strongest correlation with retention?' },
      { step: 'Redesign onboarding around it', detail: 'Every nudge, email, and CTA should push users toward this one action in their first week.' },
      { step: 'Track it as a north star', detail: 'Add an admin metric showing % of new users hitting the Aha Moment within 7 days.' },
    ],
    impact: 'critical',
    effort: 'low',
    wave: 1,
    status: 'complete', // shipped: activation funnel, retention correlation, north star metric in admin Growth Intelligence tab
    category: 'activation',
  },
  {
    id: 'tool-sandbox',
    title: 'Let Users Touch Tools Before Earning Them',
    subtitle: 'Preview/sandbox mode for gated features',
    problem: 'Feature gating requires completing courses before accessing features. A user who signed up to improve their Google reviews has to complete two full courses before they can even try the Review Booster. This creates a wall between users and the value they came for.',
    caseStudies: [
      {
        company: 'Canva',
        insight: 'Lets users create a design within 23 seconds of landing. No tutorial. Templates are pre-loaded — click one, start editing. Learning happens through doing, not before it.',
        metric: '23 seconds to first creation',
      },
      {
        company: 'Notion',
        insight: 'Built a template gallery that lets new users start with a pre-built workspace. Users experience value immediately, then learn the system by customizing.',
      },
      {
        company: 'Canva (Activation Team)',
        insight: 'Found that reducing friction to first creation drove 10%+ lifts in activation rates through rapid experimentation. Their "Bowling Alley" framework: product is the ball, onboarding bumpers only where needed.',
        metric: '10%+ activation rate lifts',
      },
    ],
    applicationToApp: 'Add a "sandbox" or "preview" mode for gated features. Let someone generate a sample bio (with limited output) before Course 1. Let them see what a GBP post looks like with their practice name before Course 4. The course becomes "here\'s how to get MORE out of this tool you already like" instead of a wall.',
    implementationSteps: [
      { step: 'Add preview mode to feature gates', detail: 'Each gated feature gets a "Try It" button that runs a demo with sample/limited output.' },
      { step: 'Bio Generator sandbox', detail: 'Generate one sample bio with a watermark or "preview" badge. Full access after Course 1.' },
      { step: 'Review Booster preview', detail: 'Show a sample review request template. Full customization after course completion.' },
      { step: 'Track sandbox-to-course conversion', detail: 'Measure how many users who try sandbox mode then complete the required course.' },
    ],
    impact: 'critical',
    effort: 'medium',
    wave: 2,
    status: 'complete', // shipped: interactive sandbox previews for Bio Generator, Review Booster, Referral Builder — replaces lock screen for academy users
    category: 'activation',
  },
  {
    id: 'loss-aversion-streaks',
    title: 'Add Loss Aversion to Streaks',
    subtitle: 'Streak freezes, repairs, visual urgency, and streak milestones',
    problem: 'The streak system tracks daily moves completion but it\'s passive. Users see their streak count — that\'s it. There\'s no cost to breaking it, no urgency around maintaining it, no recovery mechanism.',
    caseStudies: [
      {
        company: 'Duolingo',
        insight: 'Streak Freeze: users can protect their streak for one day (costs gems). This creates anxiety about not having a freeze active. Streak Repair: 24-hour window to pay gems to restore a broken streak. Users with a 30-day streak will do almost anything to not lose it.',
        metric: 'Streaks = primary DAU growth driver',
      },
      {
        company: 'Duolingo (Visual)',
        insight: 'The streak icon literally catches fire at higher counts. At risk of breaking? Push notification: "Your 14-day streak is in danger! 🔥" Streak Society: special badge for 365+ day streaks — social proof that makes breaking feel like leaving an exclusive club.',
      },
      {
        company: 'Duolingo (CURR)',
        insight: 'Credits streak mechanics as a primary driver of DAU growth. Their CURR framework showed reducing churn among existing users was 5x more impactful than acquiring new ones.',
        metric: 'Churn reduction 5x > acquisition',
      },
    ],
    applicationToApp: 'Transform the passive streak counter into an emotional asset. Add streak freeze (earned by completing extra moves), streak repair (within 24 hours of breaking), and escalating visual celebration at milestones (7, 14, 30, 60, 90 days).',
    implementationSteps: [
      { step: 'Streak freeze mechanic', detail: 'Users earn 1 freeze per 7-day streak. Can use it to preserve streak for 1 missed day.' },
      { step: 'Streak repair window', detail: '24-hour grace period after breaking streak. Complete a move to restore it.' },
      { step: 'Visual escalation', detail: 'Streak icon changes at milestones: 7d=warm, 14d=hot, 30d=fire, 60d=blaze, 90d=inferno.' },
      { step: 'Streak milestone celebrations', detail: 'Full-screen confetti + badge award at 7, 14, 30, 60, 90, 180, 365 days.' },
    ],
    impact: 'high',
    effort: 'medium',
    wave: 1,
    status: 'complete', // shipped: streak freezes (earned every 7d), 24h repair window, visual tier escalation (7 tiers), milestone celebrations
    category: 'retention',
  },
  {
    id: 'variable-rewards',
    title: 'Build Variable Rewards Into Daily Moves',
    subtitle: 'Surprise elements, bonus multipliers, daily variety',
    problem: 'Every Daily Move session is predictable. Complete the tasks, get credit, streak increments. There\'s no surprise, no "what will I get today?" anticipation. Predictable rewards lose motivational power over time (hedonic adaptation).',
    caseStudies: [
      {
        company: 'Nir Eyal (Hook Model)',
        insight: 'Three types of variable rewards: Rewards of the Tribe (social validation), Rewards of the Hunt (unexpected bonuses), Rewards of the Self (mastery/completion). The most engaging products combine all three.',
      },
      {
        company: 'Noom',
        insight: 'Uses "Noom Coins" — virtual currency earned through health tasks, with occasional bonus multipliers and surprise rewards. Users don\'t know exactly how many coins they\'ll earn each session.',
        metric: 'D30 engagement as key metric',
      },
      {
        company: 'Peloton',
        insight: 'Post-workout badges that sometimes surprise users — "You hit a personal best!" or rare milestone badges not listed anywhere. Separates consistency rewards from performance rewards.',
      },
    ],
    applicationToApp: 'Add occasional "bonus moves" (1 in 5 sessions), surprise XP multipliers, a rotating "marketing insight of the day" with varying perceived value. Key insight from research: anticipation of a reward triggers more dopamine than the reward itself.',
    implementationSteps: [
      { step: 'Bonus move system', detail: '20% chance of a bonus move appearing each day with 2x points. Visual sparkle effect.' },
      { step: 'Surprise XP multipliers', detail: 'Random 1.5x or 2x point days. User sees "⚡ Double Points Day!" on dashboard.' },
      { step: 'Marketing insight of the day', detail: 'Rotating tips/stats that vary in depth. Some days a quick stat, some days a mini case study.' },
      { step: 'Hidden achievements', detail: 'Undiscovered badges for specific combinations (e.g., complete all 7 categories in one week).' },
    ],
    impact: 'medium',
    effort: 'medium',
    wave: 2,
    status: 'complete', // shipped: 7-tier streak multipliers (1.1x-3x) + surprise rewards (~15% chance, +15 to +100 pts)
    category: 'engagement',
  },
  {
    id: 'social-proof',
    title: 'Add Social Proof and Peer Comparison',
    subtitle: 'Anonymous benchmarking, activity feeds, cohort challenges',
    problem: 'PMHNPs are a tight-knit professional community, yet the app feels like a solo experience. No visibility into what peers are doing, no benchmarking, no "you\'re not alone" signals. Community Groups exists but functions as a directory, not a social experience.',
    caseStudies: [
      {
        company: 'Duolingo',
        insight: 'League System groups users into competitive tiers (Bronze → Diamond). Users see a leaderboard of ~30 peers and compete weekly. Top performers advance; bottom performers drop.',
        metric: '17% increase in time spent, significant D14 retention boost',
      },
      {
        company: 'Peloton',
        insight: '"Here Now" feature shows other users currently in the same workout. Even without communication, knowing others are there increases completion rates.',
      },
      {
        company: 'Noom',
        insight: 'Groups users into small coaching pods (10-15 people) where they share progress. Peer accountability drives consistency more than self-motivation alone.',
      },
    ],
    applicationToApp: 'Anonymous peer benchmarking: "PMHNPs average 4.2 referrals/month. You\'re at 3." Anonymized activity feed: "A PMHNP in Texas just hit a 30-day streak." Monthly cohort challenges: "Together, our community generated 847 GBP posts this month."',
    implementationSteps: [
      { step: 'Aggregate benchmarks', detail: 'Calculate community averages for key metrics. Show "You vs. Community" cards on dashboard.' },
      { step: 'Anonymized activity feed', detail: 'Sidebar or dashboard widget showing recent community achievements (no names, just state/specialty).' },
      { step: 'Monthly challenges', detail: 'Community-wide goals (e.g., "1,000 Daily Moves this month"). Progress bar visible to all.' },
      { step: 'Leaderboard (opt-in)', detail: 'Optional weekly leaderboard. Users choose display name. Top 3 get badge.' },
    ],
    impact: 'medium',
    effort: 'high',
    wave: 3,
    status: 'not_started',
    category: 'engagement',
  },
  {
    id: 'personalized-dashboard',
    title: 'Personalize the Post-Onboarding Experience',
    subtitle: 'Route users to relevant features based on their stated goals',
    problem: 'Onboarding asks about biggest challenge (Step 4) and generates a personalized plan (Step 5). But once onboarding ends, the dashboard looks identical for everyone. The personalization data collected doesn\'t visibly shape the experience.',
    // SHIPPED: preferredGoal → Daily Moves sorting, Dashboard insight cards, Academy "For You" badges, course reordering, differentiated Academy vs Direct onboarding paths
    caseStudies: [
      {
        company: 'Canva',
        insight: 'Asks "What will you use Canva for?" during signup and immediately routes to relevant templates. "Social media" → Instagram templates. "Presentations" → pitch decks. Experience feels custom from second one.',
      },
      {
        company: 'Noom',
        insight: 'Uses intake questionnaire to create a personalized curriculum. Two users doing Noom simultaneously might be on completely different lesson tracks based on answers.',
      },
      {
        company: 'HubSpot',
        insight: 'Setup Guides adapt based on indicated needs. Email marketing focus → email tools first. CRM focus → CRM setup first. The product reconfigures around the user\'s stated intent.',
      },
    ],
    applicationToApp: 'If someone says their biggest challenge is "getting more patient referrals," their dashboard should lead with referral actions, Daily Moves should emphasize referral tasks, and course recommendations should prioritize Referral Network Mastery over GBP Domination.',
    implementationSteps: [
      { step: 'Map challenges to features', detail: 'Create a challenge→feature priority matrix from onboarding Step 4 responses.' },
      { step: 'Reorder Command Center', detail: 'Dashboard Command Center cards reorder based on user\'s primary challenge.' },
      { step: 'Personalized Daily Moves', detail: 'Surface moves from the user\'s challenge category first, with a "Recommended for you" tag.' },
      { step: 'Course recommendations', detail: 'Academy page shows "Recommended based on your goals" section highlighting the most relevant course.' },
    ],
    impact: 'critical',
    effort: 'medium',
    wave: 1,
    status: 'complete',
    category: 'activation',
  },
  {
    id: 'empty-states',
    title: 'Design Intentional Empty States',
    subtitle: 'Sample data, social proof, and clear CTAs on first visit',
    problem: 'When a user first visits a feature page (Referral CRM, Review Booster), they see empty tables or blank dashboards. These "empty states" are where 80% of first-week users decide whether a feature is worth their time.',
    caseStudies: [
      {
        company: 'Industry Best Practice',
        insight: 'The "What-Why-Next" framework: What is this page? (one sentence) → Why should I care? (benefit with a number) → Next step? (single prominent CTA). 80% of users drop off in week 1 without activation.',
        metric: '80% week-1 drop-off without activation',
      },
      {
        company: 'Notion',
        insight: 'Fills empty workspaces with templates and example pages. Users never face a blank screen — they see possibilities.',
      },
      {
        company: 'Airtable',
        insight: 'Pre-populates new bases with sample data so users understand the structure before adding their own content.',
      },
    ],
    applicationToApp: 'Every feature page needs a "first visit" state with sample/demo data. Referral CRM should show 3 example partners with realistic data. Analytics should show projected metrics: "PMHNPs who use Growth Academy see a 23% increase in referrals within 90 days."',
    implementationSteps: [
      { step: 'Audit all feature pages', detail: 'Visit each gated page as a new user. Document current empty states.' },
      { step: 'Design "What-Why-Next" for each', detail: 'Write one sentence, one benefit stat, one CTA per page.' },
      { step: 'Add sample/demo data', detail: 'Pre-populate key features with realistic example data (marked as samples).' },
      { step: 'Add social proof numbers', detail: 'Include aggregate community stats: "2,400+ GBP posts generated by PMHNPs using this tool."' },
    ],
    impact: 'medium',
    effort: 'medium',
    wave: 2,
    status: 'complete', // shipped: community counters + dual social proof (aggregate stats + benefit stats) on all 6 FirstTimeExperience instances
    category: 'activation',
  },
  {
    id: 'contextual-nudges',
    title: 'Create In-App Contextual Nudges',
    subtitle: 'Behavior-triggered prompts inside the app, not just email',
    problem: 'Behavioral triggers (admin) only fire emails. When a user is inside the app, there are no contextual prompts guiding them toward high-value actions. A user who just completed a course doesn\'t get a "now try the tool you just unlocked" prompt.',
    // PARTIALLY SHIPPED: NudgeBanner component live on Dashboard, in-app nudge system with dismissal. Remaining: course-completion contextual triggers, page-context-aware prompts
    caseStudies: [
      {
        company: 'Duolingo',
        insight: 'In-app notifications that feel conversational: "You\'re on fire! 🔥 Just 5 more minutes to hit your daily goal." Notifications are timed to moments of momentum, not interruption.',
      },
      {
        company: 'Canva',
        insight: 'Contextual tips when hovering unused features: "Did you know you can animate this text? Try it →" Discovery happens naturally during use.',
      },
      {
        company: 'HubSpot',
        insight: 'In-app product tours that highlight underused features based on usage patterns, not calendar time. The right feature at the right moment.',
      },
    ],
    applicationToApp: 'After completing Course 1 and unlocking Bio Generator: toast → "You just unlocked the Bio Generator! Create your professional bio in under 60 seconds →". After 2 weeks without GBP posts: card → "Your last GBP post was 14 days ago. Practices that post weekly see 3x more profile views."',
    implementationSteps: [
      { step: 'Define nudge triggers', detail: 'Map user behaviors to contextual prompts (course completion, feature inactivity, milestone proximity).' },
      { step: 'Build nudge system', detail: 'Lightweight toast/banner component with dismissible, contextual messaging.' },
      { step: 'Post-unlock nudges', detail: 'Immediately after unlocking a feature, show a CTA to try it with expected time commitment.' },
      { step: 'Inactivity nudges', detail: 'Dashboard cards for features unused in 14+ days with social proof stat.' },
    ],
    impact: 'high',
    effort: 'medium',
    wave: 1,
    status: 'complete', // shipped: 13 contextual nudge rules with 4 new evaluators (course completion, milestone proximity, feature inactivity, content staleness)
    category: 'engagement',
  },
  {
    id: 'welcome-back',
    title: 'Build a Welcome Back Re-Engagement Flow',
    subtitle: 'In-app experience for returning lapsed users',
    problem: 'Re-engagement is email-only (5 stages). When a lapsed user actually returns — the moment you\'ve been emailing about — nothing happens. Same dashboard, broken streak, stale data. No acknowledgment, no recovery path.',
    caseStudies: [
      {
        company: 'Duolingo',
        insight: 'Dedicated welcome back experience: "We missed you! Your streak was broken, but here\'s a special offer to repair it." Reduces lesson difficulty for returning users to rebuild confidence.',
      },
      {
        company: 'Peloton',
        insight: 'Recommends beginner-friendly classes to returning users rather than showing advanced content they left off at. Meets users where they are, not where they were.',
      },
      {
        company: 'Noom',
        insight: 'Reactivates returning users with a shorter "refresher" onboarding that acknowledges previous progress: "Welcome back! You completed 40% of your program. Let\'s pick up where you left off."',
      },
    ],
    applicationToApp: 'When a user returns after 7+ days: acknowledge it ("Welcome back! We saved your progress."), offer streak repair, show a simplified re-entry action (one quick Daily Move), highlight what\'s new, suppress overwhelming data.',
    implementationSteps: [
      { step: 'Detect returning users', detail: 'Check lastActiveAt on dashboard load. If 7+ days gap, trigger welcome back flow.' },
      { step: 'Welcome back modal', detail: 'Show progress preserved, streak repair option, and one simplified action.' },
      { step: 'Reduced friction re-entry', detail: 'Offer a single "quick win" move instead of the full daily set. Build momentum gradually.' },
      { step: '"What\'s new" summary', detail: 'Show new features, courses, or content added since their last visit.' },
    ],
    impact: 'medium',
    effort: 'medium',
    wave: 2,
    status: 'not_started',
    category: 'reengagement',
  },
  {
    id: 'endowed-progress',
    title: 'Implement the Endowed Progress Effect',
    subtitle: 'Show users how far they\'ve already come',
    problem: 'Users don\'t feel momentum. They don\'t know how far they\'ve come or how close they are to the next meaningful milestone. Progress feels invisible.',
    caseStudies: [
      {
        company: 'Car Wash Study (Endowed Progress)',
        insight: 'Group A: blank 8-stamp card. Group B: 10-stamp card with 2 pre-filled. Both needed 8 more stamps. Group B completed at 34% vs 19% — nearly double — because they felt they\'d already started.',
        metric: '34% vs 19% completion rate',
      },
      {
        company: 'Peloton',
        insight: 'Club Peloton loyalty program has 11 tiers. New users start at Tier 1 (not 0) and get immediate credit for their first class. Message: "You\'ve already begun."',
      },
      {
        company: 'LinkedIn',
        insight: '"Your profile is 70% complete" drives users to fill the remaining 30% far more effectively than "complete your profile." Progress framing > action framing.',
        metric: 'Profile completeness drives engagement',
      },
    ],
    applicationToApp: 'The moment onboarding finishes: "You\'re already 15% through your marketing transformation." Growth Guide phases become progress markers: "You\'ve completed Phase 1: Foundation. Phase 2: Growth is 4 courses away." Give credit for everything already done.',
    implementationSteps: [
      { step: 'Calculate transformation score', detail: 'Weight all user actions into a 0-100% "Marketing Transformation" progress score.' },
      { step: 'Post-onboarding celebration', detail: 'Show "You\'re already 15% there!" with a progress ring immediately after onboarding.' },
      { step: 'Dashboard progress indicator', detail: 'Persistent progress bar or ring on dashboard showing overall journey completion.' },
      { step: 'Phase progression messaging', detail: 'Growth Guide phases with clear "You are here" markers and "X actions to next phase" counters.' },
    ],
    impact: 'high',
    effort: 'low',
    wave: 1,
    status: 'complete', // shipped: Marketing Transformation Score with 13 weighted milestones, SVG progress ring, 5 phase labels, social proof messaging
    category: 'retention',
  },
];

export const RESEARCH_INSIGHTS: ResearchInsight[] = [
  {
    source: 'Duolingo (CURR Framework)',
    finding: 'Retaining current users is 5x more impactful than acquiring new ones. Their Current User Retention Rate (CURR) metric reshaped product priorities away from growth hacking toward churn prevention.',
    relevance: 'Our engagement emails and streak system are the right instinct. The gap is making streaks emotionally valuable (loss aversion) and bringing behavioral triggers into the app itself, not just email.',
  },
  {
    source: 'Canva (Bowling Alley Framework)',
    finding: 'Product is the bowling ball, onboarding bumpers only where users actually veer off. Value within 5-15 minutes = 3x retention. Every form field = friction. Template-first creation means learning through doing.',
    relevance: 'Our course-gating model is the opposite of this — it puts learning BEFORE doing. The sandbox/preview approach brings us closer to Canva\'s model while keeping our educational value.',
  },
  {
    source: 'Noom (4-Cs Framework)',
    finding: 'Clinicians + Coaching + Community + Content. D30 engagement is the key metric. CBT-based behavior change works better than motivation alone. Gamification (Noom Coins) adds variable reward layer.',
    relevance: 'Maps to our architecture: AI Coach (bio/content gen), Community (groups), Content (Academy), Clinical Tools (all features). The missing C is real community interaction.',
  },
  {
    source: 'Peloton (Consistency > Performance)',
    finding: 'Club Peloton 11-tier loyalty separates consistency rewards from performance rewards. The "Endowed Progress Effect" — starting users at Tier 1 instead of 0 — doubles completion rates.',
    relevance: 'Our points system rewards performance (task completion) but not consistency (showing up). Adding streak-based rewards and progress framing addresses this gap directly.',
  },
  {
    source: 'Slack (Free-to-Value)',
    finding: 'Let users experience the product before requiring investment. The 2,000-message threshold was discovered by analyzing retained vs. churned teams — not designed upfront.',
    relevance: 'We need to analyze our own data to find our equivalent of "2,000 messages." The Admin Intelligence Hub has the data — we just haven\'t asked the right question yet.',
  },
  {
    source: 'Variable Reward Psychology',
    finding: 'Anticipation of reward triggers more dopamine than receipt. Three reward types (tribe/hunt/self) — the most engaging products combine all three. Predictable rewards lose power via hedonic adaptation.',
    relevance: 'Our Daily Moves are entirely predictable. Adding even small elements of surprise (bonus moves, 2x days, hidden achievements) would significantly increase the pull to return.',
  },
  {
    source: 'SaaS Empty State Research',
    finding: '80% of users drop off in week 1 without activation. The "What-Why-Next" framework (what is this, why should I care, what do I do next) is the gold standard for empty states. Demo data > blank screens.',
    relevance: 'Most of our feature pages show empty tables on first visit. Adding sample data and clear value propositions would reduce the week-1 drop-off significantly.',
  },
  {
    source: 'HubSpot (PQL Scoring)',
    finding: 'Product-Qualified Leads combine engagement + fit + intent signals. Behavior-triggered workflows beat calendar-based outreach. 2-5% freemium conversion is the SaaS benchmark.',
    relevance: 'Our health score system is a proto-PQL. Adding intent signals (which features they explore, how often they return) would let us identify users ready for Pro conversion.',
  },
];

export const WAVE_DESCRIPTIONS = {
  1: {
    name: 'Make What Exists Work Harder',
    description: 'Leverage current architecture — endowed progress, streak enhancement, personalization, Aha Moment analysis',
    timeframe: 'Immediate',
  },
  2: {
    name: 'Remove Friction, Add Pull',
    description: 'New mechanics — feature sandbox, contextual nudges, intentional empty states, variable rewards, welcome back flow',
    timeframe: 'Near-term',
  },
  3: {
    name: 'Deepen the Loop',
    description: 'Retention deepening — social proof, peer benchmarking, community challenges',
    timeframe: 'Longer-term',
  },
};

export const BOTTOM_LINE = {
  summary: 'Your app has the infrastructure for engagement — courses, streaks, milestones, triggers, emails. What\'s missing is the psychology.',
  keyInsight: 'Duolingo doesn\'t win because it has streaks. It wins because losing a streak hurts. Canva doesn\'t win because it has templates. It wins because you\'re creating something within 23 seconds.',
  gap: 'The gap between your app and these benchmarks isn\'t features — it\'s emotional design.',
  highestLeverage: 'Let users experience tool value before requiring course completion. Every other recommendation amplifies retention. This one fixes the activation bottleneck that determines whether users ever get to the retention phase at all.',
};

// =====================================================================
// GUIDED JOURNEY RESEARCH (2026) — User journey & ease-of-use study
// Deep analysis of best-in-class apps for wayfinding, momentum, and
// perceived-effort reduction. Maps directly to the "Guided Journey"
// roadmap phase (Next Best Action, In-Context Proof, Command Search,
// Conversational Website Edits).
// =====================================================================

export const JOURNEY_RESEARCH_INSIGHTS: ResearchInsight[] = [
  {
    source: 'Duolingo — Streak Freeze & Loss Aversion',
    finding: 'Duolingo runs a cue → routine → reward habit loop, but the real engine is loss aversion: protecting a streak beats earning new points. Streak Freezes (up to 2 held) add "slack" that — per Penn/UCLA studies — actually increases long-term persistence. A tiered notification system separates gentle "routine" reminders from urgent "save your streak" alerts, and hitting a 7-day streak is the critical retention milestone.',
    relevance: 'Our streak + variable-rewards engine is Duolingo-adjacent, but the day\'s ask is still fuzzy. The Always-On Next Best Action chip should reduce each day to ONE obvious move, and we should add a streak-freeze/repair mechanic plus a gentle-vs-urgent reminder tier so a missed day doesn\'t feel like failure.',
  },
  {
    source: 'SaaS Activation — Next Best Action & the Aha Moment',
    finding: 'Best-in-class onboarding has shifted from static tours to dynamic, behavior-based guidance that drives users to their "Aha Moment" (the action most correlated with retention) within 5–15 minutes. Winning patterns: guided first tasks (learn-by-doing beats passive tours), progressive disclosure, endowed-progress checklists (Zeigarnik effect), and contextual triggers that surface the next action based on real-time behavior rather than scheduled pop-ups.',
    relevance: 'Directly validates the Always-On Next Best Action chip. It should read progress across all 5 growth channels and surface the single highest-value move from any page — adapting as channels get activated. Pairs with our existing Growth Channels Checklist (endowed progress) and First-Run Router (guided first task).',
  },
  {
    source: 'Command Palette — Linear, Superhuman, Raycast, Slack',
    finding: 'A keyboard-first command palette (de-facto Cmd/Ctrl+K) is the standard for keeping power one keystroke away without cluttering the UI. Best practices: global toggle that returns focus on close, fuzzy matching + aliases (find "Archive" by typing "Mark Done"), never show an empty state (surface recent/suggested commands), boost commands by current context, index ACTIONS not just pages, and show keyboard hints to grow power users. Anti-pattern: dumping every setting into it.',
    relevance: 'Blueprint for Universal Command Search. As our sidebar grows past a dozen tools, a Cmd+K palette lets NPs jump to any tool, task, or setting instantly — keeping the interface simple for beginners while preserving full power. Must be tap-friendly on mobile, and should surface the Next Best Action as the top suggested command on open.',
  },
  {
    source: 'Conversational Website Builders — Wix AI (Aria), Framer AI',
    finding: 'The category moved from rigid question flows (retired Wix ADI) to conversational "describe-your-change" agents with a describe → generate → preview loop, while keeping manual drag-and-drop controls available. Output quality scales with prompt specificity, and the "80/20 problem" means AI handles ~80% but the final 20% needs human fine-tuning — so keeping manual controls and previews is essential, not optional.',
    relevance: 'Confirms the design for Conversational Website Edits: let NPs refine their practice site in plain language ("make it warmer," "add an anxiety section") with a preview before applying, while every manual control stays. Extends our existing one-click website into an ongoing easy button. Guardrails + preview keep a non-designer NP feeling safe.',
  },
  {
    source: 'In-Context Proof — LinkedIn SSI, Grammarly inline impact',
    finding: 'LinkedIn\'s Social Selling Index is a 0–100 diagnostic across 4 equally-weighted pillars, updated on a rolling 90-day window. It works because it is framed as a diagnostic ("improve your weakest pillar for 14–21 days"), rewards consistency over bursts, and shows benefit inline where action happens (Grammarly-style). Treated as a vanity KPI it fails; treated as a habit diagnostic it drives behavior.',
    relevance: 'Foundation for In-Context Proof & Forecasts. Each easy button should show a plain-language, HIPAA-safe "what this does for you" (expected reach, inquiries, time saved) with conservative framing and no guarantees. A composite "Practice Growth Score" across our 5 channels — pointing NPs at their weakest channel — would turn scattered tools into one finishable diagnostic.',
  },
  {
    source: 'Healthcare Practitioner SaaS — SimplePractice, Alma, Headway',
    finding: 'Clinician platforms win by reducing administrative load and guiding providers through complex multi-step processes (e.g., insurance paneling) step-by-step. Trust is anchored in explicit compliance framing (HIPAA, BAAs, encryption, audit logging) and mature, uncluttered dashboards. Data portability and "no vendor lock-in" are recurring trust signals; anything that feels "salesy" erodes credibility with a clinical audience.',
    relevance: 'Our audience is PMHNPs — growth guidance must feel clinical and trustworthy, never markety. Keep HIPAA-safe language on every forecast/proof, present the Next Best Action as a calm "recommended next step" (not a hype nudge), and lean on the guided, multi-step framing NPs already trust from tools like SimplePractice and Alma.',
  },
  {
    source: 'Friction Reduction & Smart Empty States',
    finding: 'Friction = any unnecessary step, field, or decision that delays value; leading teams target a low "friction score" via SSO, smart defaults, and deferring non-essential setup until after first value. Blank dashboards are converted into instructional "What-Why-Next" empty states with a single clear CTA rather than leaving users to figure out what to do.',
    relevance: 'Reinforces the whole Guided Journey phase: every page should answer "what now?" with one action (Next Best Action), defer optional setup, and replace any remaining blank states with a single-CTA prompt. We already do this on several feature pages — the gap is making it universal and always-on.',
  },
];

export interface JourneyPlanItem {
  feature: string;
  roadmapStatus: 'planned' | 'in_progress' | 'complete';
  priority: 'now' | 'next' | 'later';
  principle: string;
  plan: string;
  steps: string[];
}

export const JOURNEY_PLAN: JourneyPlanItem[] = [
  {
    feature: 'Uncluttered Tool Pages + One Easy-Button Hero',
    roadmapStatus: 'complete',
    priority: 'now',
    principle: 'First-visit clarity (one obvious action beats many) + progressive disclosure. Piloted on the PT Optimizer, rolling out tool-by-tool.',
    plan: 'Every tool page opens on a single primary “easy button” hero (e.g. “Optimize my whole profile”) instead of stacked banners and competing wizards. The compact ToolHeader carries the title + a “How it works” side-sheet; motivational proof strips show first-run only. The hands-on, step-by-step builder is never removed — it stays one calm click away for people who prefer to shape each section themselves. Results are fully editable: every narrative box can be copied, inline-edited, or regenerated with a short feedback note (“make it warmer”, “emphasize trauma work”), and nothing saves to the live profile until the user reviews and applies.',
    steps: [
      'Replace stacked FeatureTour + ProofForecast banners with one compact ToolHeader + How-it-works side-sheet (ProofForecast first-run only)',
      'Make the one-click optimizer the single hero; demote the 4-question wizard to a calm always-present “review & edit yourself” path',
      'Smart-readiness branching: lead with the easy button when the profile has specialties + location, gently nudge setup when sparse',
      'Per-section inline edit + “regenerate this section” with a feedback note; keep review-then-apply so the live profile never changes without confirmation',
      'Roll the pattern to Bio Generator, Referral Builder, and Community Groups after the PT pilot is validated',
    ],
  },
  {
    feature: 'Compliant “Analyze What You Have” (Paste, Never Scrape)',
    roadmapStatus: 'complete',
    priority: 'now',
    principle: 'Context beats a blank page — but only via human-in-the-loop paste. Psychology Today’s Terms of Use prohibit automated scraping and competitive benchmarking, so we never auto-fetch a directory page.',
    plan: 'On the PT Optimizer, NPs can optionally paste their current live profile (headline + the 3 narrative boxes). The AI then produces a genuine before → after gap analysis in a constructive coaching tone — affirming what works, framing gaps as easy wins — alongside the optimized rewrite. Leaving the paste boxes empty falls back to the standard generate-from-profile flow. This is the reusable, compliant pattern for “analyze my existing thing” across future modules.',
    steps: [
      'User-paste only (headline + 3 boxes); explicitly no crawling/scraping of PT pages from a URL',
      'Backend gap analysis with coaching tone, HIPAA-safe, no guarantees or invented facts',
      'Show a plain-language before → after summary per section above the editable rewrite',
      'Reuse the paste-baseline pattern for Bio refreshes and other “improve what I already have” flows',
    ],
  },
  {
    feature: 'Dynamic “What We Know About You” + Progressive Profiling',
    roadmapStatus: 'complete',
    priority: 'now',
    principle: 'Never make a user wonder “how did it know that?”, and never re-ask for data we already hold. Show what we already have, confirm it, then collect only the gaps — one or two at a contextually relevant moment (progressive profiling). Branch by entry point so thin-data signups aren’t dropped into an empty tool.',
    plan: 'A reusable ProfileGapCard reads the real practice profile and renders the captured fields (specialties, location, insurance, years) as confirmable chips, then asks only for high-impact missing fields (insurance panels, fee model, years in practice) inline. Crucially, the compliant “paste your Psychology Today profile” flow now double-duties as a rich data-capture: the same AI pass extracts insurance, fees, credentials, education, and languages from the pasted text and offers a one-tap “save these to my profile” — filling data we never gathered at signup. Nothing is written without confirmation and we never overwrite fields the user already provided. Built config-driven so it drops into other tools next.',
    steps: [
      'Reusable ProfileGapCard: “here’s what we already know” confirmable chips + progressive gap questions (entry-point aware, adapts to data-rich vs thin signups)',
      'Paste-to-profile extraction: PT paste flow returns a sanitized extractedProfile (insurance, feeModel, yearsExperience, education, certifications, languages) — only fields we don’t already have',
      'One-tap enrichment save writes to the shared profile; a profile-updated event keeps the knows-you card and readiness in sync across the page',
      'Fast follow: layer a short interactive coach-mark tour (spotlight hero → editable sections → paste → apply) on the existing TOURS config',
      'Roll ProfileGapCard + extraction pattern to Bio Generator, Referral Builder, and Community Groups',
    ],
  },
  {
    feature: 'Always-On Next Best Action',
    roadmapStatus: 'complete',
    priority: 'now',
    principle: 'Aha-Moment activation + contextual triggers (SaaS) and single-daily-action habit loops (Duolingo).',
    plan: 'A persistent "Your next move" chip, available on every page, that reads progress across all 5 growth channels + recent activity and surfaces the single highest-value action. One tap deep-links to the exact easy-button card (reusing the First-Run Router spotlight pattern).',
    steps: [
      'Build a ranking function (lib/next-best-action.ts) scoring candidate actions by channel gaps, goal, recency, and impact',
      'Reuse /api/channels-status data + milestones as inputs; no new heavy queries',
      'Render a compact, dismissible chip in the dashboard shell header (calm clinical tone, not a hype nudge)',
      'Deep-link with the existing #easy-start spotlight; adapt copy per preferredGoal',
    ],
  },
  {
    feature: 'In-Context Proof & Forecasts',
    roadmapStatus: 'complete',
    priority: 'now',
    principle: 'Inline diagnostic value (LinkedIn SSI) + HIPAA-safe clinical framing (healthcare SaaS).',
    plan: 'Show a plain-language "what this does for you" on each easy button (expected reach, inquiries, or time saved) using conservative, no-guarantee language. Introduce a composite "Practice Growth Score" (0–100) across the 5 channels that points NPs at their weakest channel — pairs perfectly with the Next Best Action chip.',
    steps: [
      'Define conservative, HIPAA-safe outcome copy per easy button (no invented testimonials/guarantees)',
      'Add a Practice Growth Score calc from channel activation + activity signals',
      'Surface "improve your weakest channel" guidance (SSI-style diagnostic, not vanity metric)',
      'Show progress after each win to reinforce momentum',
    ],
  },
  {
    feature: 'Universal Command Search',
    roadmapStatus: 'complete',
    priority: 'next',
    principle: 'Command palette best practices (Linear/Superhuman): global Cmd+K, fuzzy match, actions not just pages, recent/suggested on open.',
    plan: 'A Cmd/Ctrl+K palette to jump to any tool, task, or setting instantly. Keeps the interface simple for beginners while giving power users a keystroke to everything. Tap-friendly trigger on mobile. Top suggested command = the current Next Best Action.',
    steps: [
      'Add a global palette (fuzzy search over pages + actions + settings) with keyboard + tap triggers',
      'Seed with recent/suggested commands; never show an empty state',
      'Support aliases (e.g., "reviews" → Review Booster) and context boosting',
      'Show keyboard hints to nudge power-user adoption',
    ],
  },
  {
    feature: 'Conversational Website Edits',
    roadmapStatus: 'complete',
    priority: 'later',
    principle: 'Describe → generate → preview loop with manual controls retained (Wix AI / Framer AI).',
    plan: 'Let NPs refine their practice website in plain language ("make it warmer," "add a section about anxiety") with a preview before applying. Manual controls stay for those who want them. Extends the existing one-click website into an ongoing easy button.',
    steps: [
      'Add a chat-style edit box on the Website Builder that proposes changes',
      'Generate a diff/preview the NP approves before it goes live (guardrails for a non-designer)',
      'Keep all existing manual section/theme controls intact',
      'Constrain edits to safe, reversible operations with a clear undo',
    ],
  },
];

export const JOURNEY_BOTTOM_LINE = {
  summary: 'The app has won on capability (60+ shipped features). The next frontier is wayfinding, momentum, and perceived-effort reduction — helping each NP always know the ONE next move.',
  keyInsight: 'Best-in-class apps don\'t win by adding rooms to the house — they win by always answering "what now?" in one calm, obvious step, and by making value visible right where the user acts.',
  highestLeverage: 'Ship the Next Best Action chip + In-Context Proof together. A single recommendation is far more persuasive when it carries a plain-language, HIPAA-safe payoff beside it — and it compounds every existing feature without adding UI clutter.',
};