// Growth Intelligence Framework — Product Spec & Research
// Automated QA, Behavioral Analytics, Learning Loops, Smart Nudge Engine
// Based on analysis of Mixpanel, Amplitude, PostHog, Duolingo, Slack, HubSpot, Noom, Canva

export interface IndustryLeader {
  name: string;
  category: string;
  keyInsight: string;
  metric?: string;
}

export interface FrameworkPillar {
  id: string;
  title: string;
  subtitle: string;
  problem: string;
  industryLeaders: IndustryLeader[];
  ourApproach: string;
  implementationSteps: { step: string; detail: string }[];
  kpis: string[];
  impact: 'critical' | 'high' | 'medium';
  effort: 'low' | 'medium' | 'high';
  phase: 1 | 2 | 3;
  status: 'not_started' | 'in_progress' | 'complete';
  category: 'qa' | 'analytics' | 'learning' | 'automation';
}

export interface BenchmarkStat {
  label: string;
  value: string;
  source: string;
  context: string;
}

// ============================================
// INDUSTRY BENCHMARKS
// ============================================

export const BENCHMARKS: BenchmarkStat[] = [
  {
    label: 'Free → Paid (Opt-in Trial)',
    value: '8–15%',
    source: 'ChartMogul / Userpilot 2026',
    context: 'Median for no-credit-card trials. Top quartile reaches 25%. Our target should be 12–18% with behavioral triggers.',
  },
  {
    label: 'Free → Paid (Freemium)',
    value: '3–12%',
    source: 'ProductLed / PulseAhead 2026',
    context: 'Freemium converts lower per-user but drives higher volume. PQL-driven companies see 3× lift over non-PQL.',
  },
  {
    label: 'Week 1 Drop-off (No Activation)',
    value: '80%',
    source: 'SaaS Empty State Research',
    context: '80% of users who don\'t activate in week 1 never return. Time-to-value in first 24 hours is the strongest retention predictor.',
  },
  {
    label: 'PQL Conversion Lift',
    value: '3× higher',
    source: 'ProductLed Benchmarks 2026',
    context: 'Only 24% of SaaS companies use Product Qualified Leads. Those who do convert at 3× the rate of companies using MQLs alone.',
  },
  {
    label: 'Retention via CURR Framework',
    value: '5× more impactful',
    source: 'Duolingo',
    context: 'Retaining existing users is 5× more impactful than acquiring new ones. CURR (Current User Retention Rate) reshaped Duolingo\'s entire product strategy.',
  },
  {
    label: 'Time-to-Value Target',
    value: '< 5 minutes',
    source: 'Canva / Slack Best Practice',
    context: 'Canva gets users creating within 23 seconds. Slack found teams exchanging 2,000 messages had 93% retention. Speed to first value is everything.',
  },
];

// ============================================
// FRAMEWORK PILLARS
// ============================================

export const FRAMEWORK_PILLARS: FrameworkPillar[] = [
  // ===== PILLAR 1: EVENT TRACKING SYSTEM =====
  {
    id: 'event-tracking',
    title: 'First-Party Event Tracking System',
    subtitle: 'The data foundation everything else depends on',
    problem: 'We have no behavioral data beyond basic page visits. We can\'t answer: "Which features do retained users use most?" or "Where do users drop off?" Without this data layer, every optimization is guesswork.',
    industryLeaders: [
      {
        name: 'Mixpanel',
        category: 'Product Analytics',
        keyInsight: 'PM-led teams using Mixpanel\'s self-serve analytics achieve 40% faster time-to-insight. Their "Spark AI" enables natural language data queries — no SQL needed.',
        metric: '20M events/mo free tier',
      },
      {
        name: 'PostHog',
        category: 'Open-Source Analytics',
        keyInsight: 'Engineering-led all-in-one: analytics + session replay + feature flags + A/B testing. Self-hostable = full data ownership. Best for privacy-conscious health tech.',
        metric: 'Open-source, self-hostable',
      },
      {
        name: 'Amplitude',
        category: 'Enterprise Analytics',
        keyInsight: 'Deepest behavioral analysis: "Compass" finds which actions correlate with retention. "Personas" clusters users by behavior patterns. Gold standard for PLG companies.',
        metric: 'Compass: correlation → retention',
      },
      {
        name: 'Heap',
        category: 'Auto-Capture Analytics',
        keyInsight: 'Captures everything automatically — no manual instrumentation. "Illuminate" auto-surfaces friction points. Best for teams without dedicated data engineers.',
        metric: 'Zero-instrumentation auto-capture',
      },
    ],
    ourApproach: 'Build a lightweight, first-party event tracking system directly into the app. A UserEvent table captures every meaningful action with timestamps and metadata. No third-party SDK bloat, no data leaving our servers, HIPAA-friendly by design. We own 100% of the behavioral data — the foundation for health scoring, churn prediction, and smart nudges.',
    implementationSteps: [
      { step: 'Create UserEvent schema', detail: 'Prisma model: userId, eventType, metadata (JSON), page, sessionId, createdAt. Indexed on userId + eventType + createdAt for fast queries.' },
      { step: 'Build tracking API', detail: 'POST /api/events — lightweight endpoint that accepts event batches. Queue writes for performance. No blocking on the UI thread.' },
      { step: 'Client-side tracker hook', detail: 'useTracker() React hook that auto-captures page views, feature usage, button clicks. Batches events and sends every 10 seconds or on page unload.' },
      { step: 'Instrument core flows', detail: 'Track: onboarding steps, feature first-use, feature repeat-use, card creation, bio generation, referral additions, upgrade prompt impressions, session duration.' },
      { step: 'Build admin event explorer', detail: 'Admin panel showing real-time event stream, filterable by user/event type/date range. The raw data view for debugging and discovery.' },
    ],
    kpis: ['Events captured per user per session', 'Event pipeline latency < 100ms', 'Zero impact on page load time', '100% of core user actions tracked'],
    impact: 'critical',
    effort: 'medium',
    phase: 1,
    status: 'complete',
    category: 'analytics',
  },

  // ===== PILLAR 2: AUTOMATED HEALTH CHECKS =====
  {
    id: 'health-checks',
    title: 'Automated QA Health Check System',
    subtitle: 'Catch bugs before users do — every single day',
    problem: 'We have no automated monitoring. If the login flow breaks at 2am, we don\'t know until a user complains. Every API endpoint, every database query, every external integration is a silent failure point.',
    industryLeaders: [
      {
        name: 'Datadog / Better Stack',
        category: 'Monitoring',
        keyInsight: 'Multi-layered monitoring: liveness checks (is it running?), readiness checks (can it serve traffic?), dependency checks (are DB/APIs healthy?). The "fail-open" pattern prevents cascading failures.',
        metric: 'Layered: liveness → readiness → dependency',
      },
      {
        name: 'Synthetic Monitoring (Datadog/Checkly)',
        category: 'Proactive QA',
        keyInsight: 'Simulates real user journeys from external locations every 5-15 minutes. Catches CDN misconfigs, DNS issues, and SSL expirations before real users hit them.',
        metric: 'External user simulation every 5-15 min',
      },
      {
        name: 'Playwright + CI/CD',
        category: 'E2E Testing',
        keyInsight: 'Industry standard for SaaS: Playwright for critical path testing, triggered on every deployment. Self-healing locators reduce maintenance. AWS recommends background health processing for lightweight endpoints.',
        metric: 'Automated on every deploy',
      },
    ],
    ourApproach: 'A scheduled daemon that runs daily, testing every critical flow: homepage render, login/signup, dashboard data load, each tool page, all API endpoints, database connectivity, and LLM API responsiveness. Failures trigger instant email alerts with specific error details. Results stored in DB for trend analysis — is the app getting more or less stable over time?',
    implementationSteps: [
      { step: 'Define critical paths', detail: 'Map every flow that, if broken, blocks a user: auth, dashboard, each tool, card creation, bio generation, referral management, settings.' },
      { step: 'Build health check API', detail: 'GET /api/health — tests DB connection, checks API routes return 200, validates LLM API key works, confirms critical pages render.' },
      { step: 'Create scheduled daemon', detail: 'Daily automated task that hits every critical endpoint, logs results to HealthCheck table, and emails alerts on any failure.' },
      { step: 'Client-side error capture', detail: 'Global error boundary that catches unhandled JS errors and failed API calls, logs them to ErrorLog table with page context and user info.' },
      { step: 'Admin health dashboard', detail: 'Visual status page in admin panel: green/yellow/red for each system component. 30-day uptime trend. Most frequent error patterns.' },
    ],
    kpis: ['System uptime > 99.5%', 'Mean time to detection < 1 hour', 'Zero undetected critical failures', 'Error trend declining month-over-month'],
    impact: 'critical',
    effort: 'medium',
    phase: 1,
    status: 'complete',
    category: 'qa',
  },

  // ===== PILLAR 3: USER ENGAGEMENT SCORING =====
  {
    id: 'engagement-scoring',
    title: 'User Engagement Health Score',
    subtitle: 'A 0-100 score that predicts who stays and who churns',
    problem: 'We treat all users the same. A user who logs in daily and uses 5 features gets the same experience as someone who signed up and never returned. We can\'t identify at-risk users until they\'re already gone.',
    industryLeaders: [
      {
        name: 'ChurnZero / Gainsight',
        category: 'Customer Health Scoring',
        keyInsight: 'Multi-dimensional health scores combine 4-6 weighted metrics: usage frequency, feature breadth, recency, support interactions. Traffic-light system (Green/Yellow/Red) enables instant triage. Different segments need different models.',
        metric: 'Composite: 4-6 weighted dimensions',
      },
      {
        name: 'HubSpot (PQL Scoring)',
        category: 'Product-Qualified Leads',
        keyInsight: 'PQL = engagement + fit + intent signals. Behavior-triggered workflows beat calendar-based outreach. Companies using PQLs convert at 3× the rate of MQL-only companies.',
        metric: 'PQL companies: 3× conversion rate',
      },
      {
        name: 'Duolingo (CURR)',
        category: 'Retention Metrics',
        keyInsight: 'Current User Retention Rate prioritizes keeping activated users over acquiring new ones. 5× more impactful. Every product decision filters through: "Does this help current users stay?"',
        metric: 'CURR: 5× impact of acquisition',
      },
    ],
    ourApproach: 'Calculate a real-time health score (0-100) for every user based on weighted behavioral signals: login recency (when did they last visit?), login frequency (how often?), feature breadth (how many tools do they use?), feature depth (how much of each tool?), streak consistency, and content completion. Scores update daily. Admin panel shows distribution + individual drill-down. Scores feed directly into the nudge engine.',
    implementationSteps: [
      { step: 'Define scoring dimensions', detail: 'Recency (30%), Frequency (25%), Feature Breadth (20%), Depth (15%), Streak (10%). Weights calibrated against actual retention data once we have it.' },
      { step: 'Build scoring engine', detail: 'Scheduled job that calculates scores for all active users. Stores in UserHealthScore table with dimension breakdown for transparency.' },
      { step: 'Segment users automatically', detail: 'Green (75-100): advocates & upsell candidates. Yellow (40-74): at-risk, needs re-engagement. Red (0-39): churning, needs immediate intervention.' },
      { step: 'Admin health dashboard', detail: 'Distribution chart showing how many users are Green/Yellow/Red. Trend over time. Drill-down to individual user scores with dimension breakdown.' },
      { step: 'Connect to trigger system', detail: 'Feed scores into existing admin trigger infrastructure. Score drops below 40 → auto-trigger re-engagement email. Score above 75 + approaching limits → upsell prompt.' },
    ],
    kpis: ['Health score accuracy (backtest against actual churn)', 'Red→Yellow recovery rate', 'Yellow→Green conversion rate', 'Score correlation with 30-day retention'],
    impact: 'critical',
    effort: 'medium',
    phase: 1,
    status: 'complete',
    category: 'analytics',
  },

  // ===== PILLAR 4: SMART NUDGE ENGINE =====
  {
    id: 'smart-nudges',
    title: 'Smart Nudge Engine',
    subtitle: 'The right message, to the right user, at the right moment',
    problem: 'Our trigger system sends the same emails to everyone on the same schedule. A power user gets the same "try this feature" email as someone who\'s never logged in. Calendar-based outreach wastes attention and trains users to ignore us.',
    industryLeaders: [
      {
        name: 'Duolingo',
        category: 'Behavioral Nudges',
        keyInsight: 'Their streak notification is the most effective nudge in consumer SaaS. Key: it\'s loss-framed ("Don\'t lose your 14-day streak!"), personalized (your specific streak count), and time-optimized (sent when you usually practice).',
        metric: 'Streak notifications → #1 retention driver',
      },
      {
        name: 'Noom (4-Cs Framework)',
        category: 'Health Behavior Change',
        keyInsight: 'Clinicians + Coaching + Community + Content. CBT-based nudges work better than motivation alone. D30 engagement is the key metric. Variable rewards (Noom Coins) add dopamine layer.',
        metric: 'CBT behavior change > motivation',
      },
      {
        name: 'Userflow / Whatfix',
        category: 'Product Adoption Platforms',
        keyInsight: 'In-app guidance beats email 5:1 for feature adoption. "Just-in-time" tooltips and checklists delivered at the moment of need, not on a schedule. A/B test everything.',
        metric: 'In-app nudges: 5× email effectiveness',
      },
      {
        name: 'Canva',
        category: 'Activation Speed',
        keyInsight: 'Users creating something within 23 seconds. No tutorial gates. Templates pre-loaded. The product IS the nudge — learning happens through doing, not before it.',
        metric: '23 seconds to first creation',
      },
    ],
    ourApproach: 'Three nudge channels working together: (1) In-app contextual nudges triggered by real-time behavior ("You just added 5 referrals — want to send them handwritten cards?"), (2) Email nudges triggered by health score changes and milestone events, (3) Dashboard nudges that adapt to show the most relevant next action for each user\'s journey stage. All nudges are A/B testable and respect user preferences.',
    implementationSteps: [
      { step: 'Build nudge rule engine', detail: 'Define rules as: IF [condition] THEN [nudge] WITH [channel]. Conditions reference health scores, event history, and user segments. Store rules in DB for admin editing.' },
      { step: 'Anti-churn nudge pack', detail: 'No login 3 days → "Your referral pipeline has 2 contacts waiting." Started onboarding, didn\'t finish → specific next step. Created cards but never sent → handwritten mail feature highlight.' },
      { step: 'Conversion nudge pack', detail: 'Free user hits contact limit → upgrade prompt with specific value prop. Free user tries Pro feature → "This is included in Pro" messaging. 5 consecutive daily moves → celebrate + show Pro-only moves.' },
      { step: 'Cross-sell nudge pack', detail: 'First bio generated → "Now put this on your website." First referral added → "Send them a handwritten intro card." 10 referrals → "Your network is growing! Here\'s your pipeline health score."' },
      { step: 'Nudge analytics', detail: 'Track impression → click → conversion for every nudge. Auto-disable nudges with < 1% CTR. Surface top-performing nudges in admin panel.' },
    ],
    kpis: ['Nudge-driven feature activation rate', 'Email open rate > 35% (vs. industry 21%)', 'In-app nudge CTR > 8%', 'Nudge-attributed Pro conversions'],
    impact: 'critical',
    effort: 'high',
    phase: 2,
    status: 'complete',
    category: 'automation',
  },

  // ===== PILLAR 5: AI WEEKLY INSIGHTS DIGEST =====
  {
    id: 'ai-insights',
    title: 'AI Weekly Insights Digest',
    subtitle: 'Your app tells you what\'s working and what to fix — every week',
    problem: 'Even with data collection, someone has to analyze it. As a solo founder, you don\'t have time to run SQL queries and build reports. The data sits unused while opportunities pass.',
    industryLeaders: [
      {
        name: 'Julius AI',
        category: 'AI Data Analysis',
        keyInsight: 'Natural language querying against databases. Scheduled notebooks that auto-refresh and push summaries to Slack/email. Transforms raw data into executive-ready insights without SQL.',
        metric: 'Automated recurring analysis notebooks',
      },
      {
        name: 'Improvado AI Agent',
        category: 'Revenue Intelligence',
        keyInsight: 'Conversational analytics across channels. Proactive anomaly detection — doesn\'t wait for you to check a dashboard. Optimization suggestions delivered automatically.',
        metric: 'Proactive anomaly detection',
      },
    ],
    ourApproach: 'A weekly scheduled task that uses our LLM API to analyze the past 7 days of behavioral data and generate a plain-English insights report emailed to admin. Covers: feature adoption trends, churn risk alerts, top converting flows, engagement anomalies, and recommended actions. Over time, the AI learns which patterns matter most for your specific user base.',
    implementationSteps: [
      { step: 'Build data aggregation query', detail: 'Weekly snapshot: active users, new signups, feature usage breakdown, health score distribution, churn events, conversion events, engagement trends.' },
      { step: 'Design LLM prompt', detail: 'Feed aggregated data to LLM with context about the platform. Ask for: key insights, anomalies, risks, opportunities, and 3 specific action recommendations.' },
      { step: 'Create email template', detail: 'Clean, scannable format: headline metric, trend arrows, risk alerts, opportunity highlights, action items. Mobile-optimized.' },
      { step: 'Schedule weekly daemon', detail: 'Runs every Monday morning. Pulls data, generates analysis, sends email. Results also stored in DB for historical comparison.' },
      { step: 'Feedback loop', detail: 'Admin can rate insights (helpful/not helpful). Ratings feed back into prompt engineering for continuously improving relevance.' },
    ],
    kpis: ['Admin engagement with weekly digest (open + read time)', 'Insight accuracy (rated by admin)', 'Actions taken based on recommendations', 'Time saved vs. manual analysis'],
    impact: 'high',
    effort: 'medium',
    phase: 2,
    status: 'complete',
    category: 'learning',
  },

  // ===== PILLAR 6: CLIENT-SIDE ERROR CAPTURE =====
  {
    id: 'error-capture',
    title: 'Client-Side Error Intelligence',
    subtitle: 'Every crash, every failed call, every slow page — captured and categorized',
    problem: 'Client-side errors are invisible. A user hits a broken button, gets frustrated, and leaves. We never know it happened. Server logs only catch half the story — the client-side half is a black hole.',
    industryLeaders: [
      {
        name: 'Sentry',
        category: 'Error Tracking',
        keyInsight: 'Industry standard for error tracking. Source maps for readable stack traces. Breadcrumb trails show what the user did before the error. Release tracking ties errors to specific deployments.',
        metric: 'Breadcrumb trails + release tracking',
      },
      {
        name: 'LogRocket',
        category: 'Session Replay',
        keyInsight: 'Records user sessions as video + DOM changes. When an error occurs, you can watch exactly what the user did. Combines error tracking with visual context.',
        metric: 'Session replay with error context',
      },
    ],
    ourApproach: 'Build a lightweight error boundary and API error interceptor that captures: unhandled JS errors, failed API calls (4xx/5xx), slow page loads (>3s), and console errors. Each error includes page context, user info, and breadcrumb trail. Stored in ErrorLog table. Admin panel shows error frequency trends, most impacted pages, and user impact count.',
    implementationSteps: [
      { step: 'Global error boundary', detail: 'React ErrorBoundary component that catches render errors, logs them, and shows a graceful fallback UI instead of a white screen.' },
      { step: 'API error interceptor', detail: 'Wrapper around fetch/axios that auto-logs failed API calls with request details, response status, and timing. No manual instrumentation needed.' },
      { step: 'Performance observer', detail: 'Monitor page load times using Performance API. Flag pages taking >3s. Track Core Web Vitals (LCP, FID, CLS) for each route.' },
      { step: 'ErrorLog schema', detail: 'Table: errorType, message, stack, page, userId, metadata (JSON), severity, createdAt. Indexed for fast querying.' },
      { step: 'Admin error dashboard', detail: 'Top errors by frequency, errors by page, errors by user impact, error trend over time. One-click to see full error context.' },
    ],
    kpis: ['Error rate per 1,000 sessions', 'Mean time to error detection', 'Error resolution rate', 'Pages with zero errors'],
    impact: 'high',
    effort: 'low',
    phase: 1,
    status: 'complete',
    category: 'qa',
  },

  // ===== PILLAR 7: LEARNING LOOP AUTOMATION =====
  {
    id: 'learning-loops',
    title: 'Self-Improving Learning Loops',
    subtitle: 'The system gets smarter every week without manual intervention',
    problem: 'Right now, every optimization is manual: we decide what to change, implement it, and hope it works. There\'s no systematic way to learn from user behavior and automatically adjust the experience.',
    industryLeaders: [
      {
        name: 'Spotify (Discover Weekly)',
        category: 'Recommendation Engine',
        keyInsight: 'Closed feedback loop: recommend → listen → learn → recommend better. Every skip teaches the algorithm. The product literally improves with every user interaction.',
        metric: 'Every interaction = training data',
      },
      {
        name: 'Netflix',
        category: 'Personalization',
        keyInsight: 'Even the thumbnails are personalized. A/B test everything — 200+ tests running simultaneously. The learning loop runs at every layer: content, presentation, timing, messaging.',
        metric: '200+ simultaneous A/B tests',
      },
    ],
    ourApproach: 'Three automated learning loops: (1) Nudge Effectiveness Loop — track which nudges convert, auto-promote winners and retire losers. (2) Content Relevance Loop — track which Daily Moves and course content get completed vs. skipped, adjust recommendations. (3) Timing Optimization Loop — learn when each user is most active and schedule nudges/emails for their peak engagement window.',
    implementationSteps: [
      { step: 'Nudge A/B framework', detail: 'For each nudge, randomly assign variants to users. Track impression → action → conversion. After statistical significance, auto-promote the winner.' },
      { step: 'Content scoring', detail: 'Score each Daily Move and course lesson by completion rate, time-to-complete, and follow-on engagement. Surface high-scoring content more prominently.' },
      { step: 'Timing optimization', detail: 'Analyze each user\'s event timestamps to find their typical active hours. Schedule emails and in-app nudges for their peak window.' },
      { step: 'Monthly model refresh', detail: 'Retrain engagement score weights monthly based on actual churn/retention data. Continuously improve prediction accuracy.' },
      { step: 'Admin insights log', detail: 'Show what the system learned: "Users who complete Bio Generator in week 1 retain at 2.3× the rate." "Tuesday 9am emails get 45% higher open rates for this cohort."' },
    ],
    kpis: ['Nudge effectiveness improvement month-over-month', 'Content engagement rate improvement', 'Email optimal-timing hit rate', 'Prediction accuracy improvement'],
    impact: 'high',
    effort: 'high',
    phase: 3,
    status: 'complete',
    category: 'learning',
  },
];

// ============================================
// RESEARCH INSIGHTS
// ============================================

export const GROWTH_RESEARCH_INSIGHTS = [
  {
    source: 'Mixpanel vs. PostHog vs. Amplitude (2026 Analysis)',
    finding: 'For health tech SaaS: PostHog wins on privacy (self-hostable, HIPAA-friendly), Mixpanel wins on ease-of-use (PM teams, no SQL), Amplitude wins on depth (enterprise behavioral intelligence). For a solo-founder health tech app, a custom first-party solution gives PostHog-level privacy with zero vendor cost.',
    relevance: 'Our custom event tracking gives us full data ownership, no vendor lock-in, zero SDK bloat, and HIPAA compliance by default. We can always add a third-party tool later if needed — the data is ours.',
  },
  {
    source: 'SaaS Free-to-Paid Conversion Benchmarks (ChartMogul 2026)',
    finding: 'Opt-in trial median: 8-15%. Freemium: 3-12%. Top quartile reaches 25% with PQL-driven models. Companies using Product Qualified Leads convert at 3× the rate of MQL-only companies. Only 24% of SaaS companies currently use PQLs.',
    relevance: 'Our health score IS a PQL score. Users with score >75 who approach feature limits are product-qualified for Pro. Automating this identification puts us in the top 24% of SaaS companies on conversion sophistication.',
  },
  {
    source: 'Customer Health Score Best Practices (ChurnZero/Gainsight)',
    finding: 'Effective health scores use 4-6 weighted dimensions. Traffic-light segmentation (Green/Yellow/Red) enables instant triage. Different customer segments need different scoring models. Scores must be backtested against actual churn data quarterly.',
    relevance: 'Our 5-dimension model (Recency 30%, Frequency 25%, Breadth 20%, Depth 15%, Streak 10%) follows the 4-6 dimension best practice. We\'ll backtest and recalibrate weights monthly once we have retention data.',
  },
  {
    source: 'Smart Nudge Engine Research (Userflow / Forbes PLG Study)',
    finding: 'In-app nudges outperform email 5:1 for feature adoption. "Just-in-time" beats scheduled. Over-nudging causes more harm than under-nudging. Behavioral triggers beat calendar triggers for conversion. The product IS the growth engine in PLG.',
    relevance: 'Our three-channel approach (in-app + email + dashboard) with behavioral triggers puts us ahead of most SaaS apps still using calendar-based drip campaigns. Key discipline: never over-nudge.',
  },
  {
    source: 'Automated QA for SaaS (AWS Builders Library / BetterStack)',
    finding: 'Multi-layered health checks: liveness → readiness → dependency → synthetic. The fail-open pattern prevents health checks from causing more outages than they prevent. Background health processing keeps endpoints lightweight. Health trends matter more than point-in-time checks.',
    relevance: 'Our daily daemon approach gives us trend data over time. Storing results in DB means we can see if the app is getting more or less stable — not just if it\'s up right now.',
  },
  {
    source: 'AI Weekly Digest (Julius / Improvado 2026)',
    finding: 'LLM-powered analytics tools are replacing manual reporting. Key advantage: proactive anomaly detection (don\'t wait for someone to check a dashboard). NLP querying lowers the barrier for non-technical stakeholders. Scheduled analysis notebooks auto-deliver insights.',
    relevance: 'Our LLM API is already integrated. Using it to analyze our own behavioral data and generate weekly insights is a natural extension — the infrastructure is ready, we just need to point it at the right data.',
  },
];

// ============================================
// PHASE DESCRIPTIONS
// ============================================

export const GROWTH_PHASES = {
  1: {
    name: 'Foundation — Instrument & Observe',
    description: 'Event tracking, health checks, engagement scoring, error capture. Build the data foundation and safety net before optimizing.',
    timeframe: '2-3 weeks',
  },
  2: {
    name: 'Intelligence — Act & Convert',
    description: 'Smart nudge engine, AI weekly digest. Use the data to drive automated actions that increase conversion and reduce churn.',
    timeframe: '2-3 weeks',
  },
  3: {
    name: 'Evolution — Learn & Adapt',
    description: 'Self-improving learning loops, A/B testing, timing optimization. The system gets smarter every week without manual intervention.',
    timeframe: 'Ongoing',
  },
};

export const GROWTH_BOTTOM_LINE = {
  summary: 'Most SaaS apps fly blind — no behavioral data, no health scores, no automated optimization. This framework makes NP Marketing Hub self-aware.',
  keyInsight: 'The compounding effect: Event tracking feeds health scoring feeds smart nudges feeds learning loops feeds better scoring feeds better nudges. Each layer amplifies the others.',
  designPhilosophy: 'Build it ourselves, own the data, keep it lightweight. No third-party SDKs bloating the app. No vendor lock-in. No data leaving our servers. Privacy-first, performance-first.',
  highestLeverage: 'Event Tracking + Health Scoring is the highest-leverage combination. Once we can see who\'s thriving and who\'s churning, every other optimization becomes targeted instead of guesswork.',
};
