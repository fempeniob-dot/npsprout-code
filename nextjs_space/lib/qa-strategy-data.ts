// ============================================
// QA & TESTING STRATEGY DATA
// Research-backed quality assurance framework
// ============================================

export interface QAResearchInsight {
  source: string;
  finding: string;
  implication: string;
  year: number;
}

export interface QACostEstimate {
  scope: string;
  description: string;
  frequency: string;
  estimatedCostPerRun: string;
  monthlyEstimate: string;
  notes: string;
}

export interface QAJourney {
  id: string;
  name: string;
  description: string;
  steps: string[];
  priority: 'critical' | 'high' | 'medium';
  estimatedDuration: string;
  pages: string[];
}

export interface QAStrategy {
  id: string;
  title: string;
  description: string;
  status: 'complete' | 'in_progress' | 'not_started';
  phase: number;
  category: string;
  problem: string;
  solution: string;
  toolsUsed: string[];
  implementationSteps: string[];
  caseStudies: { company: string; result: string }[];
  costReduction?: string;
}

export interface QATool {
  name: string;
  type: string;
  cost: string;
  fitScore: number; // 1-5
  bestFor: string;
  pros: string[];
  cons: string[];
  url: string;
}

// ============================================
// RESEARCH INSIGHTS
// ============================================

export const QA_RESEARCH_INSIGHTS: QAResearchInsight[] = [
  {
    source: 'IBM Systems Sciences Institute',
    finding: 'A bug found in production costs 6x more to fix than one caught during development, and 15x more than one caught during design.',
    implication: 'Automated testing that catches issues pre-deployment directly reduces cost-to-fix by 6-15x.',
    year: 2024,
  },
  {
    source: 'Stripe Developer Coefficient Report',
    finding: 'Developers spend 42% of their time dealing with technical debt and bad code — not building new features.',
    implication: 'Automated regression testing frees engineering capacity by catching regressions before they compound into technical debt.',
    year: 2024,
  },
  {
    source: 'Mabl State of Testing Report',
    finding: 'Teams with AI-assisted test maintenance spend 60-70% less time on test upkeep than teams using traditional scripted automation.',
    implication: 'Self-healing test strategies dramatically reduce the "maintenance tax" that makes QA unsustainable for small teams.',
    year: 2025,
  },
  {
    source: 'Google Engineering Practices',
    finding: 'The optimal test pyramid ratio is 70% unit tests, 20% integration tests, 10% E2E tests — but E2E tests catch 80% of user-visible regressions.',
    implication: 'A small set of well-designed E2E journey tests provides disproportionate value for user experience quality.',
    year: 2025,
  },
  {
    source: 'Functionize AI Testing Report',
    finding: 'Visual regression testing catches 34% of bugs that functional tests miss — primarily layout shifts, color changes, and responsive breakage.',
    implication: 'Visual testing is not optional for marketing apps where brand perception drives conversion.',
    year: 2025,
  },
  {
    source: 'QA Wolf Industry Benchmark',
    finding: 'Companies running daily automated regression suites achieve 3.7x faster release cycles with 67% fewer production incidents.',
    implication: 'Scheduled testing is the single highest-leverage QA investment for continuous deployment teams.',
    year: 2026,
  },
  {
    source: 'Applitools Visual AI Report',
    finding: 'AI-powered visual comparison reduces false positives by 99.5% compared to pixel-diff approaches, while catching 45% more real visual bugs.',
    implication: 'Pixel diffing creates noise; AI-based visual analysis provides actionable signal.',
    year: 2025,
  },
  {
    source: 'Software Umbrella SaaS QA Study',
    finding: '80% of SaaS churn is traceable to broken user journeys or degraded experiences — not missing features.',
    implication: 'User journey testing is a retention tool, not just a quality tool.',
    year: 2026,
  },
  {
    source: 'Playwright Community Survey',
    finding: 'Playwright\'s auto-wait mechanism reduces test flakiness by 73% compared to Selenium, and its trace viewer cuts debugging time by 58%.',
    implication: 'Modern testing frameworks dramatically reduce the "flaky test" problem that erodes team trust in automation.',
    year: 2025,
  },
  {
    source: 'TestSprite Benchmark',
    finding: 'Agentic AI testing raises pass rates from 42% to 93% in a single iteration by auto-generating and self-correcting test scripts.',
    implication: 'AI-driven test generation is approaching production-readiness for exploratory and regression testing.',
    year: 2026,
  },
];

// ============================================
// USER JOURNEY DEFINITIONS
// ============================================

export const QA_USER_JOURNEYS: QAJourney[] = [
  {
    id: 'signup-onboarding',
    name: 'New User Signup → Onboarding → Dashboard',
    description: 'The most critical path — a new PMHNP discovers the app, signs up, completes the 5-step onboarding wizard, and lands on their personalized dashboard.',
    steps: [
      'Load homepage and verify hero section renders',
      'Click primary CTA ("Start Free")',
      'Fill signup form (name, email, password)',
      'Verify redirect to /onboarding',
      'Complete Step 1 (Welcome) → Step 2 (Practice Info)',
      'Complete Step 3 (Specialties) → Step 4 (Goal Selection)',
      'Complete Step 5 (Instant Win) and click "Start My First Move"',
      'Verify landing on correct dashboard page',
      'Verify sidebar navigation is functional',
      'Verify First Session Guide appears for new users',
    ],
    priority: 'critical',
    estimatedDuration: '2-3 minutes',
    pages: ['/', '/onboarding', '/dashboard', '/referrals', '/psych-today', '/bio-generator'],
  },
  {
    id: 'academy-signup-learn',
    name: 'Academy Signup → Onboarding → Course → Certificate',
    description: 'Academy-specific funnel — user arrives via academy link, gets lightweight onboarding, starts a course, completes a lesson, and earns their first certificate.',
    steps: [
      'Load /academy page and verify curriculum renders',
      'Click "Start Course 1 — Free"',
      'Verify academy signup form works',
      'Verify redirect to /academy-onboarding (4 fields)',
      'Complete academy onboarding',
      'Verify redirect to /learning hub',
      'Navigate to Course 1, Lesson 1',
      'Complete lesson content',
      'Verify quiz renders and can be submitted',
      'Verify certificate generates on course completion',
    ],
    priority: 'critical',
    estimatedDuration: '3-4 minutes',
    pages: ['/academy', '/academy-onboarding', '/learning', '/learning/[courseSlug]', '/learning/[courseSlug]/[lessonSlug]'],
  },
  {
    id: 'pt-optimizer-flow',
    name: 'PT Optimizer: Profile → ZIP Rotation → Competition',
    description: 'Full Psychology Today optimization workflow — build profile, explore listing areas, capture competition data, and check inquiry trends.',
    steps: [
      'Navigate to PT Optimizer (/psych-today)',
      'Open Profile Builder wizard',
      'Complete 4-step wizard (Specialties → Populations → Approach → Details)',
      'Click "Generate Full Profile" and verify all 3 sections have content',
      'Switch to ZIP Rotation tab',
      'Enter office ZIP code and verify demand scores load',
      'Test cadence selector (30d/60d/90d)',
      'Check Location Explorer (Discover Hotspots)',
      'Switch to Competition tab and verify capture wizard loads',
      'Check Inquiry Pulse tab for monthly tracking',
    ],
    priority: 'high',
    estimatedDuration: '2-3 minutes',
    pages: ['/psych-today'],
  },
  {
    id: 'homepage-visitor',
    name: 'Anonymous Visitor: Homepage Experience',
    description: 'First impression journey — anonymous visitor lands on homepage, scrolls through value proposition, and encounters signup prompts.',
    steps: [
      'Load homepage and verify hero section renders with gradient',
      'Verify social proof stats are visible',
      'Scroll to "The Gap" section and verify copy renders',
      'Verify all CTA buttons are clickable',
      'Test sticky nav behavior (if applicable)',
      'Verify footer renders with correct links',
      'Check mobile responsiveness (viewport resize)',
    ],
    priority: 'high',
    estimatedDuration: '1-2 minutes',
    pages: ['/'],
  },
  {
    id: 'course-landing-pages',
    name: 'Course Landing Pages: Visual & Functional Check',
    description: 'Verify each course\'s public landing page renders correctly — hero gradients, pain points, curriculum, tool unlock section.',
    steps: [
      'Load each /academy/[courseSlug] page',
      'Verify hero gradient renders (not transparent/white)',
      'Verify title, subtitle, stats, and CTA are visible',
      'Verify lesson list renders with correct count',
      'Verify tool unlock section shows correct tool name',
      'Verify signup/login forms are functional',
      'Check adjacent course navigation links',
    ],
    priority: 'high',
    estimatedDuration: '2-3 minutes',
    pages: ['/academy/marketing-foundations', '/academy/referral-relationships', '/academy/psychology-today', '/academy/review-reputation', '/academy/digital-presence', '/academy/community-authority', '/academy/content-social-growth'],
  },
  {
    id: 'daily-moves-engagement',
    name: 'Daily Moves: Complete Task → Points → Streak',
    description: 'Core engagement loop — user views daily moves, completes a task, earns points with potential streak multiplier and surprise bonus.',
    steps: [
      'Navigate to dashboard',
      'Verify daily moves cards render with descriptions',
      'Click "Complete" on a daily move',
      'Verify points awarded toast appears',
      'Verify streak counter updates',
      'Verify variable reward (multiplier/surprise) works',
      'Check weekly digest section renders',
    ],
    priority: 'medium',
    estimatedDuration: '1-2 minutes',
    pages: ['/dashboard'],
  },
  {
    id: 'referral-builder',
    name: 'Referral Builder: Add → Manage → Track',
    description: 'Referral management workflow — add a contact, move through pipeline stages, verify milestone tracking.',
    steps: [
      'Navigate to Referral Builder',
      'Add a new referral contact',
      'Verify contact appears in list',
      'Move contact to next pipeline stage',
      'Verify activity log updates',
      'Test search/filter functionality',
      'Test contact deletion',
    ],
    priority: 'medium',
    estimatedDuration: '1-2 minutes',
    pages: ['/referrals'],
  },
  {
    id: 'settings-profile',
    name: 'Settings: Profile Update → Notification Preferences',
    description: 'Settings management — update practice profile, change notification preferences, verify persistence.',
    steps: [
      'Navigate to Settings',
      'Update practice name',
      'Save and verify success toast',
      'Switch to Notifications tab',
      'Toggle notification preferences',
      'Verify weekly cap selector works',
      'Switch to Account tab and verify email display',
    ],
    priority: 'medium',
    estimatedDuration: '1-2 minutes',
    pages: ['/settings'],
  },
];

// ============================================
// QA TOOL COMPARISON
// ============================================

export const QA_TOOLS: QATool[] = [
  {
    name: 'Playwright',
    type: 'Open-source E2E framework',
    cost: 'Free',
    fitScore: 5,
    bestFor: 'Code-first E2E testing with cross-browser support',
    pros: [
      'Free and open-source (Microsoft-backed)',
      'Auto-wait mechanism reduces flakiness by 73%',
      'Cross-browser support (Chromium, Firefox, WebKit)',
      'Trace viewer for visual debugging',
      'Built-in screenshot/video capture',
      'Already available in our ecosystem',
    ],
    cons: [
      'Requires engineering skill to write tests',
      'No built-in visual regression (needs plugin)',
      'No native scheduling (uses CI/CD cron)',
    ],
    url: 'https://playwright.dev',
  },
  {
    name: 'Mabl',
    type: 'AI-native enterprise platform',
    cost: '$$$$ (Enterprise pricing)',
    fitScore: 2,
    bestFor: 'Enterprise teams needing self-healing tests',
    pros: [
      'AI-powered self-healing when UI changes',
      'Low-code/no-code test creation',
      'Built-in visual regression testing',
      'Native CI/CD integration',
      '8 years of ML training data',
    ],
    cons: [
      'Expensive ($20k+/year)',
      'Overkill for our current scale',
      'Less control over test logic',
      'Vendor lock-in risk',
    ],
    url: 'https://www.mabl.com',
  },
  {
    name: 'QA Wolf',
    type: 'Managed QA service',
    cost: '$$$ ($3k-10k/month)',
    fitScore: 3,
    bestFor: 'Teams wanting outsourced QA with Playwright output',
    pros: [
      'Generates deterministic Playwright code you own',
      'AI-driven maintenance and flake detection',
      'Fully managed — no internal QA headcount needed',
      'Integrates with GitHub/CI pipelines',
    ],
    cons: [
      'Expensive for early-stage products',
      'Less context on business logic',
      'Dependency on external team',
    ],
    url: 'https://www.qawolf.com',
  },
  {
    name: 'Cypress',
    type: 'Open-source E2E framework',
    cost: 'Free (Cloud from $75/mo)',
    fitScore: 4,
    bestFor: 'JavaScript/TypeScript teams wanting fast debugging',
    pros: [
      'Time-travel debugging (step-through snapshots)',
      'Excellent React/Next.js support',
      'Large ecosystem of plugins',
      'Interactive test runner',
    ],
    cons: [
      'Limited cross-browser support vs Playwright',
      'Cannot handle multi-tab scenarios',
      'Slower for large test suites',
    ],
    url: 'https://www.cypress.io',
  },
  {
    name: 'TestSprite',
    type: 'Agentic AI testing platform',
    cost: '$$ (Early-stage pricing)',
    fitScore: 3,
    bestFor: 'AI-first dev workflows needing autonomous validation',
    pros: [
      'Autonomously generates test plans and code',
      'Raises pass rates from 42% to 93%',
      'IDE-native integration (Cursor, VS Code)',
      'Classifies failures as bugs vs flakes',
    ],
    cons: [
      'Very new — still maturing',
      'Limited enterprise track record',
      'Requires AI-first workflow commitment',
    ],
    url: 'https://www.testsprite.com',
  },
  {
    name: 'Applitools Eyes',
    type: 'AI-powered visual testing',
    cost: '$$$ (From $150/mo)',
    fitScore: 3,
    bestFor: 'AI-driven visual regression with zero false positives',
    pros: [
      'AI visual comparison (99.5% fewer false positives)',
      'Cross-browser visual baselines',
      'Integrates with Playwright/Cypress',
      'Ultrafast Grid for parallel visual checks',
    ],
    cons: [
      'Additional cost on top of test framework',
      'Requires baseline management',
      'Can be complex to configure initially',
    ],
    url: 'https://applitools.com',
  },
];

// ============================================
// COST ESTIMATES
// ============================================

export const QA_COST_ESTIMATES: QACostEstimate[] = [
  {
    scope: 'Single Journey Test',
    description: 'Run one user journey (e.g., Signup → Onboarding → Dashboard)',
    frequency: 'Per run',
    estimatedCostPerRun: '~5-10 credits',
    monthlyEstimate: '~150-300 credits (daily)',
    notes: 'Each journey takes 2-3 min of browser automation. Minimal compute cost.',
  },
  {
    scope: 'Full Journey Suite (8 journeys)',
    description: 'Run all 8 defined user journeys end-to-end',
    frequency: 'Per run',
    estimatedCostPerRun: '~40-80 credits',
    monthlyEstimate: '~1,200-2,400 credits (daily)',
    notes: 'Full regression suite. Most value per credit spent.',
  },
  {
    scope: 'Visual Regression (15 pages)',
    description: 'Screenshot comparison of 15 key pages against baselines',
    frequency: 'Per run',
    estimatedCostPerRun: '~15-25 credits',
    monthlyEstimate: '~60-100 credits (weekly)',
    notes: 'Captures + LLM-based comparison. Catches CSS breaks, missing images, layout shifts.',
  },
  {
    scope: 'API Health Checks (20 endpoints)',
    description: 'Verify all critical API endpoints return 200 with valid responses',
    frequency: 'Per run',
    estimatedCostPerRun: '~2-5 credits',
    monthlyEstimate: '~60-150 credits (daily)',
    notes: 'Lightweight — no browser needed. Just HTTP requests.',
  },
  {
    scope: 'Ad-Hoc UX Audit',
    description: 'Deep-dive analysis of a specific feature or page (like this session)',
    frequency: 'On demand',
    estimatedCostPerRun: '~50-100 credits',
    monthlyEstimate: 'Variable',
    notes: 'Best for post-feature-launch validation. Run as needed, not scheduled.',
  },
];

// ============================================
// COST REDUCTION STRATEGIES
// ============================================

export const COST_REDUCTION_STRATEGIES = [
  {
    strategy: 'Tiered Test Scheduling',
    description: 'Run critical journeys daily, high-priority weekly, medium bi-weekly. Full suite on demand before deployments.',
    savings: '40-60% reduction vs running all tests daily',
    implementation: 'Configure daemon with journey-priority-based scheduling',
  },
  {
    strategy: 'Ad-Hoc UX Testing',
    description: 'Instead of scheduled visual regression, run UX audits on-demand after major feature changes or when user complaints arise.',
    savings: '70-80% reduction in visual testing costs',
    implementation: 'Create a "Run QA Audit" admin button that triggers targeted tests',
  },
  {
    strategy: 'API-First Testing',
    description: 'Replace expensive browser-based tests with lightweight API endpoint checks for data-centric features (analytics, referral CRUD, etc.).',
    savings: '80-90% cost reduction per endpoint vs browser test',
    implementation: 'Script HTTP requests instead of browser automation for CRUD features',
  },
  {
    strategy: 'Smart Screenshot Diffing',
    description: 'Only capture screenshots of pages that changed since last deployment (track via git diff of relevant files).',
    savings: '50-70% reduction in visual test costs',
    implementation: 'Pre-filter pages based on changed component files',
  },
  {
    strategy: 'Smoke Test First, Deep Test Second',
    description: 'Run a 30-second smoke test (homepage loads, API responds, login works) before triggering the full suite. Skip full suite if smoke fails.',
    savings: '30-40% reduction in wasted compute',
    implementation: 'Two-phase test pipeline: smoke → full suite',
  },
];

// ============================================
// QA STRATEGIES (Implementation Phases)
// ============================================

export const QA_STRATEGIES: QAStrategy[] = [
  {
    id: 'automated-journey-tests',
    title: 'Automated User Journey Tests',
    description: 'Playwright-based scripts that simulate real user flows end-to-end, run on a schedule via daemon tasks.',
    status: 'not_started',
    phase: 1,
    category: 'testing',
    problem: 'Bugs in critical user paths (signup, onboarding, PT Profile Builder) were live in production and undetected until manual QA walkthrough.',
    solution: 'Automated Playwright scripts that replicate the 8 key user journeys, scheduled to run daily against the production URL. Failures trigger email alerts with screenshots.',
    toolsUsed: ['Playwright', 'Daemon Scheduler', 'Email Notifications'],
    implementationSteps: [
      'Add data-testid attributes to all critical interactive elements',
      'Write Playwright test scripts for 8 user journeys',
      'Configure daemon task for daily execution',
      'Set up email alerts on test failure with screenshot attachments',
      'Create pass/fail logging to database for trend tracking',
    ],
    caseStudies: [
      { company: 'QA Wolf clients', result: '3.7x faster release cycles with 67% fewer production incidents' },
      { company: 'Google', result: '70/20/10 test pyramid — 10% E2E tests catch 80% of user-visible bugs' },
    ],
  },
  {
    id: 'visual-regression-testing',
    title: 'Visual Regression Testing',
    description: 'Screenshot comparison system that catches CSS regressions, broken images, layout shifts, and responsive breakage.',
    status: 'not_started',
    phase: 2,
    category: 'visual',
    problem: 'Course landing page gradients were completely invisible in production (Tailwind purge issue), and broken images went undetected for weeks.',
    solution: 'Capture baseline screenshots of 15+ key pages. On each run, compare current vs baseline using AI-powered visual diffing. Flag significant changes.',
    toolsUsed: ['Playwright Screenshots', 'LLM Vision API', 'Baseline Storage'],
    implementationSteps: [
      'Capture initial baseline screenshots of all key pages',
      'Build comparison API using LLM vision for intelligent diffing',
      'Store baseline + current screenshots in cloud storage',
      'Generate diff reports with highlighted change regions',
      'Schedule weekly visual regression runs',
      'Add baseline update workflow after intentional design changes',
    ],
    caseStudies: [
      { company: 'Functionize', result: 'Visual regression catches 34% of bugs that functional tests miss' },
      { company: 'Applitools', result: 'AI comparison reduces false positives by 99.5% vs pixel diffing' },
    ],
  },
  {
    id: 'qa-dashboard',
    title: 'QA Health Dashboard',
    description: 'Internal admin page showing test results, visual diffs, API health status, and quality trends over time.',
    status: 'not_started',
    phase: 3,
    category: 'monitoring',
    problem: 'No centralized view of app health. Team relies on user reports to discover issues, which is reactive and delayed.',
    solution: 'Build /admin/qa page with real-time health indicators: last test run status, visual diff gallery, API endpoint health, broken link scanner, and quality trend charts.',
    toolsUsed: ['Admin Dashboard', 'Database Logging', 'Recharts'],
    implementationSteps: [
      'Create QA results database model (TestRun, TestResult, VisualBaseline)',
      'Build /admin/qa page with tabbed interface',
      'Add journey test results tab (pass/fail per journey, trend chart)',
      'Add visual regression tab (screenshot gallery with diff overlays)',
      'Add API health tab (endpoint status grid with response times)',
      'Add quality trends tab (bugs found, test coverage, MTTR)',
      'Integrate with daemon task outputs for automatic population',
    ],
    caseStudies: [
      { company: 'BrowserStack QEI', result: 'Teams with QA dashboards resolve issues 47% faster due to centralized visibility' },
      { company: 'ReportPortal', result: 'AI-driven failure categorization reduces triage time by 62%' },
    ],
  },
  {
    id: 'api-health-checks',
    title: 'API Endpoint Health Checks',
    description: 'Lightweight automated checks that verify all critical API endpoints respond correctly, without expensive browser automation.',
    status: 'not_started',
    phase: 1,
    category: 'monitoring',
    problem: 'API failures (like the Events API metadata serialization bug) can silently degrade features without any visibility.',
    solution: 'Script-based HTTP requests to all critical API endpoints, verifying 200 responses and valid JSON structure. Run after every deployment.',
    toolsUsed: ['HTTP Scripts', 'Daemon Scheduler'],
    implementationSteps: [
      'Catalog all critical API endpoints (~20 routes)',
      'Write health check scripts with expected response validation',
      'Add response time tracking',
      'Configure post-deployment smoke test trigger',
      'Alert on any endpoint returning non-200 or slow responses (>3s)',
    ],
    caseStudies: [
      { company: 'SaaS UX Research', result: '80% of SaaS churn traces back to broken journeys — API health is the first line of defense' },
    ],
  },
  {
    id: 'data-testid-infrastructure',
    title: 'Test Infrastructure: data-testid Attributes',
    description: 'Add stable, semantic test selectors to all critical UI elements so automated tests are resilient to CSS/class changes.',
    status: 'not_started',
    phase: 1,
    category: 'infrastructure',
    problem: 'Without stable selectors, automated tests rely on CSS classes or text content — which break whenever the UI is restyled.',
    solution: 'Add data-testid attributes to all interactive elements (buttons, forms, links, cards) following a consistent naming convention.',
    toolsUsed: ['Manual Code Updates'],
    implementationSteps: [
      'Define naming convention (e.g., data-testid="signup-email-input")',
      'Add testids to homepage CTAs and signup modal',
      'Add testids to onboarding wizard steps and buttons',
      'Add testids to PT Optimizer tabs and Profile Builder',
      'Add testids to academy pages and course landing pages',
      'Add testids to dashboard components and navigation',
      'Document all testids in a reference file',
    ],
    caseStudies: [
      { company: 'Playwright best practices', result: 'data-testid selectors reduce test flakiness by 85% vs CSS-based selectors' },
    ],
  },
];

// ============================================
// PHASE DESCRIPTIONS
// ============================================

export const QA_PHASE_DESCRIPTIONS: Record<number, { title: string; description: string; timeline: string }> = {
  1: {
    title: 'Foundation',
    description: 'Build the testing infrastructure — add test selectors, write journey test scripts, set up API health checks. This phase delivers the highest ROI: catching user-visible bugs before they hit production.',
    timeline: '1-2 sprints',
  },
  2: {
    title: 'Visual & Regression',
    description: 'Add screenshot-based visual regression testing. Capture baselines for all key pages and run weekly comparisons to catch CSS breaks, missing images, and layout regressions.',
    timeline: '1 sprint',
  },
  3: {
    title: 'Dashboard & Intelligence',
    description: 'Build the QA health dashboard — a centralized admin page showing test results, visual diffs, API health, and quality trends. This turns QA from a process into a visible, actionable system.',
    timeline: '1-2 sprints',
  },
};

// ============================================
// CATEGORY CONFIG
// ============================================

export const QA_CATEGORY_CONFIG: Record<string, { label: string; color: string }> = {
  testing: { label: 'Automated Testing', color: 'bg-blue-100 text-blue-800' },
  visual: { label: 'Visual Testing', color: 'bg-purple-100 text-purple-800' },
  monitoring: { label: 'Health Monitoring', color: 'bg-green-100 text-green-800' },
  infrastructure: { label: 'Test Infrastructure', color: 'bg-amber-100 text-amber-800' },
};

// ============================================
// BOTTOM LINE
// ============================================

export const QA_BOTTOM_LINE = {
  headline: 'QA is a Retention Tool, Not Just a Quality Tool',
  summary: 'Every broken user journey is a churned PMHNP. Automated testing doesn\'t just catch bugs — it protects the trust we\'ve built through great onboarding, personalized content, and stackable credentials. The cost of testing is a fraction of the cost of losing a user who hit a dead end.',
  metrics: [
    { label: 'User journeys covered', target: '8 critical paths' },
    { label: 'API endpoints monitored', target: '20+ routes' },
    { label: 'Visual baselines tracked', target: '15+ key pages' },
    { label: 'Bug detection speed', target: '<24 hours (vs weeks)' },
    { label: 'Monthly testing cost', target: '~$10-30 in compute' },
    { label: 'Production incidents prevented', target: '67% reduction (industry avg)' },
  ],
};

// ============================================
// UX INTELLIGENCE PLATFORM — BUILD OUR OWN
// Features inspired by Clarity, Hotjar, FullStory,
// Applitools, axe-core, Lighthouse, Attention Insight,
// Baymard UX-Ray, PostHog, UX Pilot, and more.
// ============================================

export interface UXFeature {
  id: string;
  name: string;
  tagline: string;
  inspiredBy: string[];
  whatItDoes: string;
  howWeBuildIt: string[];
  whatWeAlreadyHave: string[];
  impact: { metric: string; projection: string }[];
  complexity: 'low' | 'medium' | 'high';
  buildTime: string;
  adminDashboardView: string;
}

export interface UXFeatureCategory {
  id: string;
  name: string;
  icon: string;
  thesis: string;
  features: UXFeature[];
}

export const UX_FEATURE_CATEGORIES: UXFeatureCategory[] = [
  {
    id: 'behavior-intelligence',
    name: 'Behavior Intelligence Engine',
    icon: 'MousePointerClick',
    thesis: 'Automated tests tell us if features work. Behavior intelligence tells us if features are understood. A PMHNP who can\'t figure out how to start the PT Profile Builder won\'t file a bug report — they\'ll just leave. By building our own behavior tracking, we learn exactly where users succeed, struggle, and abandon — in real time.',
    features: [
      {
        id: 'frustration-detection',
        name: 'Frustration Signal Detection',
        tagline: 'Automatically detect rage clicks, dead clicks, and erratic behavior across every page',
        inspiredBy: ['Microsoft Clarity (rage/dead click detection)', 'FullStory (frustration scoring)', 'Hotjar (click heatmaps)'],
        whatItDoes: 'A lightweight client-side listener that captures frustration signals: rapid repeated clicks on the same element (rage clicks), clicks on non-interactive elements users expected to be clickable (dead clicks), rapid back-navigation (confusion bounces), and form abandonment mid-field. Each signal is tagged with the page, element, user session, and timestamp, then stored for AI analysis.',
        howWeBuildIt: [
          'Add a FrustrationTracker component to layout.tsx that listens for rapid clicks (3+ in 500ms = rage), clicks on non-interactive elements (dead clicks), and back-button within 3s of page load (confusion bounce)',
          'Extend the existing trackEvent() utility to include a "frustration" event type with element selectors, coordinates, and page context',
          'Store frustration events in a new UXSignal table (userId, signalType, page, elementSelector, coordinates, sessionId, timestamp)',
          'Build an admin API that aggregates signals by page and element — surface the top 10 frustration hotspots',
          'Add real-time frustration alerts to the admin dashboard when a spike is detected',
        ],
        whatWeAlreadyHave: [
          'trackEvent() utility with sendBeacon for non-blocking event capture',
          'UserEvent table with eventType, page, sessionId, and metadata fields',
          'Admin dashboard framework for displaying aggregated data',
          'Events API (/api/events) with batch ingestion support',
        ],
        impact: [
          { metric: 'Bug discovery speed', projection: 'From weeks (user reports) to hours (automated detection)' },
          { metric: 'UX issue identification', projection: 'Catch 100% of frustration patterns vs ~10% from user reports' },
          { metric: 'User retention', projection: 'Fix frustration hotspots before users churn — 80% of SaaS churn traces to broken journeys' },
        ],
        complexity: 'low',
        buildTime: '2-3 days',
        adminDashboardView: 'Frustration Hotspots table showing page, element, signal count, trend arrow, and "View Sessions" link',
      },
      {
        id: 'click-scroll-heatmaps',
        name: 'Click & Scroll Heatmaps',
        tagline: 'Visual overlay showing exactly where users click, how far they scroll, and what they ignore',
        inspiredBy: ['Microsoft Clarity (click/scroll/attention heatmaps)', 'Hotjar (move heatmaps)', 'Attention Insight (predictive attention)'],
        whatItDoes: 'Records click coordinates and scroll depth for every page visit. Aggregates data into visual heatmap overlays that show: where users click most (click heatmap), how far users scroll (scroll depth map with percentage markers), and which content sections get the most attention vs. being skipped entirely.',
        howWeBuildIt: [
          'Add a click coordinate listener in FrustrationTracker — capture (x, y, viewportWidth, viewportHeight, elementSelector) on every click',
          'Add a scroll depth tracker using IntersectionObserver — record maximum scroll percentage per page visit at 10% increments',
          'Store aggregated click data in a ClickHeatmap table (page, normalizedX, normalizedY, elementSelector, count, period)',
          'Store scroll data in a ScrollDepth table (page, depth10/20/.../100 counts, period)',
          'Build an admin "Heatmap Viewer" that renders the page in an iframe with a canvas overlay painting the heatmap from aggregated data',
          'Add scroll depth visualization as a colored sidebar showing where users drop off',
        ],
        whatWeAlreadyHave: [
          'Event tracking infrastructure (trackEvent + UserEvent table)',
          'Admin dashboard with tabbed interface',
          'All pages are server-rendered so we can capture iframe snapshots',
        ],
        impact: [
          { metric: 'CTA effectiveness', projection: 'Verify that primary CTAs ("Start Free", "Generate Profile") actually receive clicks — redesign if not' },
          { metric: 'Content prioritization', projection: 'Move high-value content above the scroll fold where 80%+ users see it' },
          { metric: 'Landing page conversion', projection: 'Optimize course landing pages based on actual click and scroll behavior, not assumptions' },
        ],
        complexity: 'medium',
        buildTime: '1 sprint (5-7 days)',
        adminDashboardView: 'Page selector dropdown → split view showing click heatmap overlay on left and scroll depth chart on right, with date range filter',
      },
      {
        id: 'journey-funnel-analytics',
        name: 'User Journey Funnels',
        tagline: 'Visualize exactly where users drop off in every critical flow — from signup to certificate',
        inspiredBy: ['PostHog (funnel analysis + user paths)', 'Hotjar (funnel visualization)', 'FullStory (retroactive journey analysis)'],
        whatItDoes: 'Defines our 8 critical user journeys as step sequences and automatically tracks how many users complete each step. Shows conversion rates between steps, identifies the biggest drop-off points, and lets you click into the users who dropped off to understand why.',
        howWeBuildIt: [
          'Define journey steps as ordered arrays matching our QA_USER_JOURNEYS (e.g., signup→onboarding→dashboard→first_move→first_course)',
          'Track journey progress via existing UserEvent + UserMilestone data — each step maps to a milestone or event',
          'Build a funnel calculation API that queries: how many users reached step N who also reached step N+1, within a configurable time window',
          'Render horizontal funnel visualization in admin dashboard using Recharts (bar chart with conversion % between bars)',
          'Add "Who dropped off?" drill-down that lists users stuck at each step with their last activity date',
          'Pair with AI insights: "73% of users who skip Step 3 (specialties) never complete onboarding"',
        ],
        whatWeAlreadyHave: [
          'UserMilestone table tracking key completion events (onboarding_complete, first_bio_generated, first_referral_added, etc.)',
          'ActionLog tracking all completed moves with timestamps',
          'UserEvent tracking page views and feature usage',
          'QA_USER_JOURNEYS already defining 8 critical paths with steps',
          'Recharts already installed for chart rendering',
        ],
        impact: [
          { metric: 'Onboarding completion', projection: 'Identify and fix the #1 drop-off point — even 10% improvement = 10 more active users per 100 signups' },
          { metric: 'Course completion rates', projection: 'Spot where learners abandon courses and add nudges/simplification at those exact points' },
          { metric: 'Feature adoption', projection: 'See which tools users try vs. which they skip — inform roadmap prioritization with data, not intuition' },
        ],
        complexity: 'medium',
        buildTime: '1 sprint (5-7 days)',
        adminDashboardView: 'Journey selector → horizontal funnel bars with conversion % → drop-off user list → AI insight card below',
      },
      {
        id: 'session-replay-lite',
        name: 'Session Replay Lite',
        tagline: 'Watch exactly what a user did when they hit a problem — no guessing, no "can you describe it?"',
        inspiredBy: ['Microsoft Clarity (session recordings)', 'FullStory (session replay with frustration flagging)', 'PostHog (session replay + console logs)'],
        whatItDoes: 'A lightweight DOM mutation recorder that captures user interactions (clicks, scrolls, typing, navigation) as a replayable event stream. Not a video — it\'s a sequence of DOM snapshots and events that reconstructs the session in the admin dashboard. Prioritizes sessions with frustration signals.',
        howWeBuildIt: [
          'Integrate rrweb (open-source session recording library, ~50KB) — it records DOM mutations, mouse movements, and interactions as serializable JSON events',
          'Buffer events client-side and flush to /api/session-recordings in batches every 10 seconds',
          'Store compressed event streams in a SessionRecording table (userId, sessionId, events JSONB, duration, frustrationScore, page)',
          'Build a session replay player in the admin dashboard using rrweb-player (companion library)',
          'Auto-flag sessions with frustration signals (rage clicks, form abandonment) for priority review',
          'Apply data retention: keep flagged sessions 90 days, unflagged 30 days, auto-cleanup via scheduled task',
        ],
        whatWeAlreadyHave: [
          'Session tracking via sessionId in UserEvent table',
          'Frustration detection (once built) to flag which sessions matter',
          'Admin dashboard for the replay viewer',
          'Cloud storage for recording data',
        ],
        impact: [
          { metric: 'Bug reproduction time', projection: 'From "can you describe what happened?" to watching the exact session — 90% faster debugging' },
          { metric: 'UX empathy', projection: 'See the product through users\' eyes — every assumption challenged by real behavior' },
          { metric: 'Support cost', projection: 'Resolve user issues without back-and-forth — watch the session, see the problem, ship the fix' },
        ],
        complexity: 'high',
        buildTime: '2 sprints (10-14 days)',
        adminDashboardView: 'Session list sorted by frustration score → click to replay → timeline scrubber with event markers (clicks, navigation, errors)',
      },
    ],
  },
  {
    id: 'ai-ux-evaluation',
    name: 'AI-Powered UX Evaluation',
    icon: 'Brain',
    thesis: 'We already have LLM API access. Instead of paying Baymard $2,400/yr or UX Pilot $29/mo, we can build our own AI design reviewer that evaluates our pages against healthcare UX heuristics specific to PMHNPs — not generic e-commerce rules. Our evaluator will know our users, our flows, and our goals better than any third-party tool ever could.',
    features: [
      {
        id: 'ai-heuristic-evaluator',
        name: 'AI Heuristic Evaluator',
        tagline: 'Screenshot any page, get a scored UX evaluation against PMHNP-specific heuristics — powered by our LLM',
        inspiredBy: ['Baymard UX-Ray (346 heuristic evaluation at 95% accuracy)', 'Heurix (guided heuristic evaluation)', 'UX Pilot (AI design review)'],
        whatItDoes: 'Takes a screenshot of any page in our app, sends it to our LLM with a custom prompt containing PMHNP-specific UX heuristics (clarity, trust signals, action-oriented language, mobile-first layout, progressive disclosure). Returns a scored evaluation (0-100) with specific issues, severity ratings, and fix suggestions.',
        howWeBuildIt: [
          'Define 30-40 PMHNP-specific UX heuristics across categories: Trust & Credibility, Clarity & Simplicity, Action-Oriented Design, Mobile Responsiveness, Accessibility, Content Quality, Navigation & Flow',
          'Build an admin "UX Audit" page that captures a screenshot of any route using our existing screenshot API',
          'Send the screenshot + heuristic checklist to our LLM vision API with a structured evaluation prompt',
          'Parse the LLM response into a scored report: overall score, category scores, specific issues with severity (critical/high/medium/low), and fix suggestions',
          'Store evaluation results in a UXAudit table (page, score, categoryScores, issues, evaluatedAt) for trend tracking',
          'Add a "Run Full Audit" button that evaluates all 15+ key pages and generates a comprehensive report',
        ],
        whatWeAlreadyHave: [
          'LLM API access (Abacus.AI) with vision capabilities',
          'Screenshot capture infrastructure',
          'Admin dashboard for displaying reports',
          'Deep domain knowledge of PMHNP UX needs already encoded in our onboarding research',
        ],
        impact: [
          { metric: 'Design quality consistency', projection: 'Catch UX regressions before they ship — evaluate every page after every deploy' },
          { metric: 'Domain-specific accuracy', projection: 'Our heuristics are tailored to PMHNP marketing (trust, credibility, clinical language) — not generic e-commerce rules' },
          { metric: 'Design iteration speed', projection: 'Get instant AI feedback on design changes instead of waiting for user complaints' },
        ],
        complexity: 'medium',
        buildTime: '3-5 days',
        adminDashboardView: 'Page grid with color-coded scores → click to see detailed evaluation with screenshot annotations → trend chart showing score over time',
      },
      {
        id: 'ai-attention-predictor',
        name: 'AI Attention Predictor',
        tagline: 'Predict where users will look in the first 5 seconds — before a single visitor sees the page',
        inspiredBy: ['Attention Insight (predictive eye-tracking heatmaps)', 'UX Pilot (predictive heatmaps)', 'Baymard (visual hierarchy analysis)'],
        whatItDoes: 'Uses our LLM vision API to analyze page screenshots and predict attention distribution: which elements will draw the eye first, whether the primary CTA is in a high-attention zone, and whether the visual hierarchy guides users toward the desired action. Returns attention zones with confidence scores.',
        howWeBuildIt: [
          'Send page screenshots to LLM with a prompt trained on eye-tracking research principles (F-pattern, Z-pattern, visual weight, contrast, size hierarchy)',
          'Ask the LLM to identify: primary attention zone, secondary attention zones, likely first fixation point, CTA visibility score, visual clutter assessment',
          'Render results as colored zones overlaid on the page screenshot (green = high attention, yellow = medium, red = low)',
          'Add specific recommendations: "Your primary CTA is in a low-attention zone — move it 200px up and increase contrast"',
          'Compare predicted attention against actual click heatmap data (once built) to calibrate and improve predictions',
        ],
        whatWeAlreadyHave: [
          'LLM vision API capable of analyzing screenshots',
          'Screenshot capture',
          'Click heatmap data (once Behavior Intelligence is built) for calibration',
        ],
        impact: [
          { metric: 'Landing page conversion', projection: 'Ensure CTAs are in high-attention zones — misplaced CTAs can reduce conversion by 30-50%' },
          { metric: 'Pre-launch validation', projection: 'Evaluate new page designs before any user sees them — catch attention problems in development' },
          { metric: 'Course enrollment', projection: 'Optimize course landing page visual hierarchy so "Start Free" is the first thing users see' },
        ],
        complexity: 'medium',
        buildTime: '3-5 days',
        adminDashboardView: 'Side-by-side: page screenshot with predicted attention overlay on left, specific recommendations list on right, CTA visibility score at top',
      },
      {
        id: 'ai-insight-engine',
        name: 'AI Insight & Recommendation Engine',
        tagline: 'AI that analyzes all behavior data and generates actionable UX recommendations in plain English',
        inspiredBy: ['FullStory (AI session summaries)', 'Microsoft Clarity Copilot (AI-powered insights)', 'PostHog (AI-driven analytics)'],
        whatItDoes: 'A weekly (or on-demand) AI analysis that ingests all behavior data — frustration signals, journey funnels, click heatmaps, scroll depth, session patterns — and generates prioritized UX recommendations. Not just "what happened" but "what to fix and why."',
        howWeBuildIt: [
          'Build an aggregation API that compiles weekly behavior summaries: top frustration pages, biggest funnel drop-offs, most/least clicked elements, scroll depth trends, new vs. returning user behavior differences',
          'Send the aggregated data to our LLM with a prompt: "You are a UX researcher analyzing NP Marketing Hub. Here is this week\'s behavior data. Identify the top 5 UX issues, rank them by impact, and provide specific fix recommendations."',
          'Parse the LLM response into structured recommendations with priority, estimated impact, and implementation steps',
          'Store recommendations in a UXRecommendation table (week, recommendations, status: pending/accepted/dismissed/completed)',
          'Display in admin dashboard with accept/dismiss/complete workflow — track which recommendations we actually implement and their outcome',
          'Over time, the AI learns what kind of recommendations we implement (feedback loop)',
        ],
        whatWeAlreadyHave: [
          'LLM API access',
          'All the behavior data sources (once other features are built)',
          'Admin dashboard framework',
          'Deep domain context about PMHNP users and their goals',
        ],
        impact: [
          { metric: 'Decision speed', projection: 'From weeks of manual analysis to instant, prioritized recommendations' },
          { metric: 'UX improvement velocity', projection: 'Act on data-driven insights every sprint instead of relying on quarterly user interviews' },
          { metric: 'Product-market fit', projection: 'Continuously align the product with how PMHNPs actually use it, not how we assume they use it' },
        ],
        complexity: 'medium',
        buildTime: '3-5 days',
        adminDashboardView: 'Weekly insight cards with priority badges → accept/dismiss workflow → completed recommendations log with outcome tracking',
      },
    ],
  },
  {
    id: 'quality-automation',
    name: 'Automated Quality Gates',
    icon: 'Shield',
    thesis: 'Every deploy is a risk. Instead of discovering broken gradients, invisible buttons, or accessibility violations after users hit them, we build automated quality checks that run on every deployment. If something breaks, we know before the first user sees it.',
    features: [
      {
        id: 'accessibility-scanner',
        name: 'Accessibility Scanner',
        tagline: 'Automatically catch contrast violations, missing alt text, and WCAG issues on every page — built into the deploy pipeline',
        inspiredBy: ['axe-core (57% WCAG coverage, open-source)', 'Lighthouse (accessibility scoring)', 'WAVE (visual accessibility overlays)'],
        whatItDoes: 'Programmatic accessibility scanning using the open-source axe-core engine. Runs against every key page after deployment, checks 80+ WCAG 2.2 rules (contrast, alt text, ARIA, form labels, heading hierarchy), and generates a compliance report with specific fix instructions.',
        howWeBuildIt: [
          'Install axe-core as a dev dependency — it\'s open-source and free',
          'Build an /api/admin/accessibility-scan endpoint that uses axe-core to evaluate pages programmatically',
          'Create a scheduled task that runs accessibility scans on all 15+ key pages after each deployment',
          'Store scan results in an AccessibilityScan table (page, score, violations, incompletes, passes, scanDate)',
          'Display results in admin dashboard: page-by-page compliance grid with drill-down into specific violations',
          'Add trend tracking: are we getting more or less accessible over time?',
          'Healthcare context: flag HIPAA-adjacent issues (PHI in alt text, sensitive data exposed to screen readers)',
        ],
        whatWeAlreadyHave: [
          'axe-core is open-source npm package — zero cost',
          'Admin dashboard for displaying results',
          'Daemon/scheduled task infrastructure for automated runs',
        ],
        impact: [
          { metric: 'WCAG compliance', projection: 'Catch 57% of accessibility issues automatically — currently catching 0%' },
          { metric: 'Legal risk reduction', projection: 'Healthcare-adjacent apps face higher ADA scrutiny — proactive compliance reduces risk' },
          { metric: 'Design quality', projection: 'Accessible design IS better design — contrast, hierarchy, and labeling improve the experience for everyone' },
        ],
        complexity: 'low',
        buildTime: '2-3 days',
        adminDashboardView: 'Page compliance grid (green/yellow/red) → click for violation details with fix instructions → WCAG conformance level indicator (A/AA/AAA)',
      },
      {
        id: 'visual-regression-detector',
        name: 'Visual Regression Detector',
        tagline: 'Catch invisible gradients, broken layouts, and CSS regressions automatically — using our own AI vision',
        inspiredBy: ['Applitools Eyes (AI visual comparison, 99.5% fewer false positives)', 'Functionize (visual regression)', 'Percy (visual testing)'],
        whatItDoes: 'After each deployment, captures screenshots of all key pages across desktop and mobile viewports. Compares them against baseline screenshots using our LLM vision API (not pixel-diffing — AI understands "this changed intentionally" vs "this broke"). Flags real regressions, ignores dynamic content.',
        howWeBuildIt: [
          'Build a screenshot capture system using our existing screenshot infrastructure for all key pages at desktop (1440px) and mobile (390px) viewports',
          'Store baseline screenshots in cloud storage with page + viewport + deployment version metadata',
          'After each deploy, capture fresh screenshots and send pairs (baseline + current) to our LLM vision API',
          'Prompt the LLM: "Compare these two screenshots. Identify any visual regressions (broken layouts, missing elements, color changes, invisible text). Ignore expected differences (dynamic content, dates, user-specific data)."',
          'Parse results into a VisualRegression table (page, viewport, changeType, severity, description, baselineUrl, currentUrl)',
          'Admin view: side-by-side screenshot comparison with AI annotations showing what changed and whether it\'s a real regression',
        ],
        whatWeAlreadyHave: [
          'LLM vision API for screenshot analysis',
          'Screenshot capture infrastructure',
          'Cloud storage for baseline images',
          'This exact bug class already bit us: course gradients were invisible in production for weeks',
        ],
        impact: [
          { metric: 'CSS regression detection', projection: 'Catch 100% of visual breaks like the invisible gradient bug — currently catching 0% automatically' },
          { metric: 'Deploy confidence', projection: 'Ship with confidence knowing that visual quality is verified by AI after every deployment' },
          { metric: 'Brand consistency', projection: 'Ensure marketing pages maintain professional appearance — critical for PMHNP credibility' },
        ],
        complexity: 'medium',
        buildTime: '1 sprint (5-7 days)',
        adminDashboardView: 'Page grid with status badges → click for side-by-side comparison → AI regression annotations → "Accept as new baseline" button',
      },
      {
        id: 'performance-monitor',
        name: 'Performance & SEO Monitor',
        tagline: 'Track Core Web Vitals, page load times, and SEO health across every page — catch slowdowns before users feel them',
        inspiredBy: ['Lighthouse CI (performance + SEO scoring)', 'Google PageSpeed Insights', 'PostHog (web performance tracking)'],
        whatItDoes: 'Captures real-user performance metrics (LCP, FID, CLS, TTFB) via the browser Performance API, plus synthetic Lighthouse-style audits on a schedule. Tracks SEO indicators (meta tags, heading hierarchy, image optimization). Alerts when performance degrades below thresholds.',
        howWeBuildIt: [
          'Add a PerformanceTracker component to layout.tsx that captures Core Web Vitals (LCP, FID, CLS) using the web-vitals npm package and sends them via trackEvent()',
          'Store performance data in a PerformanceMetric table (page, metric, value, userId, timestamp)',
          'Build a scheduled audit using Lighthouse Node API (runs in dev, results stored in DB)',
          'Create admin dashboard tab showing: p50/p75/p95 performance by page, SEO score trends, Core Web Vitals pass/fail',
          'Set alert thresholds: notify admin when LCP > 2.5s, CLS > 0.1, or SEO score drops below 80',
          'Add page-specific optimization recommendations based on metrics',
        ],
        whatWeAlreadyHave: [
          'Event tracking infrastructure for capturing performance data',
          'Admin dashboard framework',
          'web-vitals is a tiny (1.5KB) open-source library from Google',
        ],
        impact: [
          { metric: 'Page load speed', projection: 'Identify and fix slow pages — every 100ms of load time costs 1% conversion (Google research)' },
          { metric: 'SEO ranking', projection: 'Core Web Vitals are a Google ranking factor — better performance = higher search visibility for course pages' },
          { metric: 'User experience', projection: 'PMHNPs are busy clinicians — they won\'t wait for slow pages. Sub-2s load times are expected.' },
        ],
        complexity: 'low',
        buildTime: '2-3 days',
        adminDashboardView: 'Core Web Vitals dashboard with pass/fail indicators per page → performance trend charts → SEO health grid → alerts panel',
      },
    ],
  },
  {
    id: 'continuous-learning',
    name: 'Continuous Learning Loop',
    icon: 'TrendingUp',
    thesis: 'The real power isn\'t any single feature — it\'s the feedback loop. When frustration detection feeds into AI recommendations, which feed into design changes, which are validated by visual regression and funnel metrics, you get a product that improves itself. Every week, the app gets a little better at serving PMHNPs — driven by data, not guesses.',
    features: [
      {
        id: 'ab-testing-framework',
        name: 'Built-In A/B Testing',
        tagline: 'Test two versions of any component and let user behavior pick the winner — no third-party tools',
        inspiredBy: ['PostHog (A/B testing + feature flags)', 'Optimizely (experimentation platform)', 'Google Optimize (web experiments)'],
        whatItDoes: 'A feature flag and variant system that splits users into groups and measures which variant performs better on a defined metric (click rate, completion rate, time-to-action). Built natively into the app with no external dependencies.',
        howWeBuildIt: [
          'Build an Experiment table (id, name, page, variants JSON, metric, status, startDate, endDate, winnerVariant)',
          'Build a useExperiment(experimentId) hook that assigns users to variants consistently (hash of userId + experimentId) and tracks which variant they see',
          'Instrument variant components with trackEvent calls that include the variant ID',
          'Build an experiment results API that calculates conversion rates per variant with statistical significance (chi-squared test)',
          'Admin UI: create experiment → define variants → set success metric → launch → view results with significance indicator → declare winner',
          'Auto-graduate winning variant after significance threshold is met',
        ],
        whatWeAlreadyHave: [
          'Event tracking to measure variant performance',
          'User identification for consistent variant assignment',
          'Admin dashboard for experiment management',
        ],
        impact: [
          { metric: 'Onboarding optimization', projection: 'Test onboarding wizard variants — even 5% completion improvement at 100 signups/mo = 5 more active users/mo' },
          { metric: 'Evidence-based design', projection: 'Stop debating "which CTA color works better" — test it and let data decide' },
          { metric: 'Conversion rate', projection: 'Continuous A/B testing on landing pages compounds — 1% improvement per month = 12.7% annual improvement' },
        ],
        complexity: 'high',
        buildTime: '2 sprints (10-14 days)',
        adminDashboardView: 'Active experiments list → click for variant performance chart → statistical significance meter → "Declare Winner" button → experiment history log',
      },
      {
        id: 'ux-health-score',
        name: 'UX Health Score',
        tagline: 'A single number that tells you how healthy the user experience is — updated daily, trending over time',
        inspiredBy: ['Baymard UX-Ray (composite UX score)', 'Google Lighthouse (0-100 scoring)', 'NPS (single-number health metric)'],
        whatItDoes: 'Combines all signals into a single 0-100 UX Health Score: frustration signal rate, journey completion rates, accessibility compliance, visual regression status, performance metrics, and user satisfaction (NPS). The score trends over time so you can see whether the product is getting better or worse with each release.',
        howWeBuildIt: [
          'Define weighted score formula: Frustration Rate (25%) + Journey Completion (25%) + Accessibility Score (15%) + Visual Regression (10%) + Performance (15%) + NPS Score (10%)',
          'Build a daily aggregation job that calculates each sub-score and the composite',
          'Store in UXHealthScore table (date, overallScore, subScores JSON, trend)',
          'Display as a prominent card at the top of the admin QA dashboard — large number with trend arrow',
          'Add sparkline chart showing 30-day trend',
          'Color-code: 80-100 green (healthy), 60-79 yellow (needs attention), <60 red (critical)',
          'Break down into sub-scores so you can see which dimension is dragging the score down',
        ],
        whatWeAlreadyHave: [
          'NPS feedback system already built',
          'All sub-metrics become available as other UX Intelligence features are built',
          'Admin dashboard for display',
        ],
        impact: [
          { metric: 'Executive visibility', projection: 'One number that answers "is our UX getting better?" — no dashboards to interpret, no data to analyze' },
          { metric: 'Release confidence', projection: 'Track whether each release improves or degrades the UX — catch regression immediately' },
          { metric: 'Team alignment', projection: 'Everyone optimizes for the same metric — frustration, completion, accessibility, and performance all matter equally' },
        ],
        complexity: 'medium',
        buildTime: '3-5 days (after other features exist)',
        adminDashboardView: 'Large score badge with trend → sub-score breakdown grid → 30-day sparkline → "What\'s dragging the score down?" AI analysis',
      },
      {
        id: 'user-success-profiles',
        name: 'User Success & Failure Profiles',
        tagline: 'Learn what successful users do differently from those who churn — then replicate success patterns',
        inspiredBy: ['FullStory (behavioral cohort analysis)', 'Amplitude (behavioral cohorts)', 'Mixpanel (retention analysis)'],
        whatItDoes: 'Segments users into success profiles (completed onboarding, completed 1+ course, used 3+ tools, active 30+ days) vs. churn profiles (signed up but never completed onboarding, completed onboarding but never returned). Compares their behavior patterns to identify what successful users do differently — then uses those insights to improve the product for everyone.',
        howWeBuildIt: [
          'Define success criteria: Active (login in last 7 days + 1 action), Engaged (3+ tools used + 1 course started), Power User (5+ tools + certificate earned), Churned (no login in 30+ days)',
          'Build a cohort analysis API that segments users and compares behavior metrics across segments',
          'Track key behavior differences: which features they used first, how long to first value, which journey they followed, what they skipped',
          'Use LLM to analyze the pattern differences and generate natural-language insights: "Users who generate a bio within 24 hours of signup are 3.4x more likely to become Power Users"',
          'Feed insights back into onboarding: if bio generation correlates with success, make it more prominent in the first session',
          'Track user transitions between segments over time (how many move from Active → Engaged → Power User vs. Active → Churned)',
        ],
        whatWeAlreadyHave: [
          'User milestone tracking (first_bio_generated, first_referral_added, onboarding_complete, etc.)',
          'ActionLog with full activity history per user',
          'Course completion and certificate data',
          'LLM API for pattern analysis',
          'Engagement data (streaks, points, badges)',
        ],
        impact: [
          { metric: 'Retention', projection: 'Identify the "aha moment" that predicts long-term retention — then optimize the product to get every user there faster' },
          { metric: 'Activation rate', projection: 'If bio generation is the aha moment, move it from Day 3 to Minute 5 — dramatically faster activation' },
          { metric: 'Product roadmap', projection: 'Build features that correlate with success, deprecate features that don\'t — data-driven roadmap prioritization' },
        ],
        complexity: 'high',
        buildTime: '2 sprints (10-14 days)',
        adminDashboardView: 'Cohort pie chart → success vs. churn behavior comparison table → AI-generated insight cards → "Key success actions" ranked list → transition flow diagram',
      },
    ],
  },
];

// ============================================
// BUILD PHASES FOR UX INTELLIGENCE PLATFORM
// ============================================

export interface UXBuildPhase {
  phase: number;
  title: string;
  timeline: string;
  description: string;
  features: { name: string; category: string; complexity: string; impact: string }[];
  adminDashboardTabs: string[];
}

export const UX_BUILD_PHASES: UXBuildPhase[] = [
  {
    phase: 1,
    title: 'See What Users Actually Do',
    timeline: 'Sprint 1-2 (2-3 weeks)',
    description: 'Build the behavioral data foundation — frustration detection, click/scroll tracking, journey funnels, and the accessibility scanner. After this phase, you\'ll have a real-time picture of how every user interacts with the app, where they struggle, and where the product fails accessibility standards.',
    features: [
      { name: 'Frustration Signal Detection', category: 'Behavior Intelligence', complexity: 'Low', impact: 'Catch 100% of rage/dead clicks vs 0% today' },
      { name: 'Click & Scroll Heatmaps', category: 'Behavior Intelligence', complexity: 'Medium', impact: 'See exactly where users click and how far they scroll' },
      { name: 'User Journey Funnels', category: 'Behavior Intelligence', complexity: 'Medium', impact: 'Identify #1 drop-off point in every critical flow' },
      { name: 'Accessibility Scanner', category: 'Quality Gates', complexity: 'Low', impact: 'Catch 57% of WCAG issues automatically' },
      { name: 'Performance & SEO Monitor', category: 'Quality Gates', complexity: 'Low', impact: 'Track Core Web Vitals across all pages' },
    ],
    adminDashboardTabs: ['Frustration Hotspots', 'Heatmaps', 'Journey Funnels', 'Accessibility', 'Performance'],
  },
  {
    phase: 2,
    title: 'AI Understands and Recommends',
    timeline: 'Sprint 3-4 (2-3 weeks)',
    description: 'Layer AI intelligence on top of the behavioral data. The heuristic evaluator scores pages against PMHNP-specific UX rules. The attention predictor validates visual hierarchy before launch. The insight engine analyzes all behavior data and generates weekly recommendations.',
    features: [
      { name: 'AI Heuristic Evaluator', category: 'AI UX Evaluation', complexity: 'Medium', impact: 'Instant AI-powered UX scoring against 30+ PMHNP heuristics' },
      { name: 'AI Attention Predictor', category: 'AI UX Evaluation', complexity: 'Medium', impact: 'Predict where users will look before anyone sees the page' },
      { name: 'AI Insight & Recommendation Engine', category: 'AI UX Evaluation', complexity: 'Medium', impact: 'Weekly AI-generated UX recommendations prioritized by impact' },
      { name: 'Visual Regression Detector', category: 'Quality Gates', complexity: 'Medium', impact: 'Catch 100% of CSS regressions like invisible gradients' },
      { name: 'UX Health Score', category: 'Continuous Learning', complexity: 'Medium', impact: 'Single 0-100 score tracking overall UX health over time' },
    ],
    adminDashboardTabs: ['UX Audit', 'Attention Analysis', 'AI Recommendations', 'Visual Regression', 'UX Health Score'],
  },
  {
    phase: 3,
    title: 'The Product Improves Itself',
    timeline: 'Sprint 5-7 (3-4 weeks)',
    description: 'Close the feedback loop. A/B testing lets you experiment with variants and let user behavior pick the winner. Session replay shows exactly what happened when something goes wrong. User success profiles reveal the behaviors that predict long-term retention — so you can engineer more of them.',
    features: [
      { name: 'Session Replay Lite', category: 'Behavior Intelligence', complexity: 'High', impact: '90% faster debugging — watch the exact session instead of guessing' },
      { name: 'Built-In A/B Testing', category: 'Continuous Learning', complexity: 'High', impact: 'Test variants and let data pick the winner — compounding 1%/mo improvements' },
      { name: 'User Success & Failure Profiles', category: 'Continuous Learning', complexity: 'High', impact: 'Identify the "aha moment" that predicts retention and optimize the product to get every user there' },
    ],
    adminDashboardTabs: ['Session Replay', 'Experiments', 'User Cohorts'],
  },
];

// ============================================
// UX INTELLIGENCE BOTTOM LINE
// ============================================

export const UX_INTELLIGENCE_BOTTOM_LINE = {
  headline: 'Build the Intelligence, Own the Insight',
  summary: 'Instead of paying $200-500/month for scattered third-party tools that don\'t understand PMHNPs, we build a native UX Intelligence Platform that knows our users, our flows, and our goals. Every feature feeds into every other: frustration detection triggers session replay, journey funnels surface drop-offs, AI recommends fixes, A/B testing validates changes, and the UX Health Score tracks whether it\'s all working. The result is a product that iterates on itself — getting measurably better every sprint.',
  capabilities: [
    { capability: 'Behavior Intelligence', description: 'See every click, scroll, rage click, and journey drop-off in real time' },
    { capability: 'AI UX Evaluation', description: 'Score any page against PMHNP-specific heuristics + predict attention patterns' },
    { capability: 'Automated Quality Gates', description: 'Catch accessibility violations, visual regressions, and performance issues on every deploy' },
    { capability: 'Continuous Learning Loop', description: 'A/B test variants, profile user success patterns, and generate AI recommendations weekly' },
    { capability: 'Admin Intelligence Dashboard', description: 'One place to see UX Health Score, frustration hotspots, funnel drop-offs, AI insights, and experiment results' },
  ],
  keyInsight: 'We already have 80% of the infrastructure: event tracking, LLM API, admin dashboard, user milestones, and screenshot capture. What we\'re building isn\'t new plumbing — it\'s the intelligence layer on top.',
  totalFeatures: 11,
  estimatedBuildTime: '5-7 sprints across 3 phases',
};
// ============================================
// AUDIT RESULTS (from today's QA session)
// ============================================

export const QA_AUDIT_RESULTS = {
  date: '2026-06-19',
  journeysEvaluated: 4,
  findings: [
    {
      severity: 'critical' as const,
      title: 'Onboarding "Start My First Move" button not navigating',
      description: 'After completing the 5-step onboarding wizard, clicking the final button does nothing. New users are stuck on the onboarding page.',
      rootCause: 'router.replace() fails silently after updateSession() call — session update with custom payload is not a standard NextAuth pattern.',
      status: 'fixed' as const,
      fix: 'Changed to window.location.href for hard navigation after session refresh via updateSession().',
    },
    {
      severity: 'critical' as const,
      title: 'PT Profile Builder generates empty profile fields',
      description: 'After completing the 4-step Profile Builder wizard and generating a profile, all 3 text fields (What I Help, My Approach, About Me) are empty.',
      rootCause: 'LLM returns JSON wrapped in markdown fences — JSON.parse fails silently. Also, nested { text, charCount } structure not flattened for client.',
      status: 'fixed' as const,
      fix: 'Added markdown fence stripping, nested structure flattening on API side, and robust client-side parsing fallbacks.',
    },
    {
      severity: 'high' as const,
      title: 'Course landing page gradients invisible (all courses)',
      description: 'Hero sections on all course landing pages render with transparent backgrounds — white text on white. All visual branding lost.',
      rootCause: 'Dynamic Tailwind gradient classes (from course.gradient string) are purged by Tailwind JIT because they cannot be statically analyzed.',
      status: 'fixed' as const,
      fix: 'Added safelist to tailwind.config.ts for all dynamic gradient, bg, and text classes used in course/tool marketing data.',
    },
  ],
  positiveFindings: [
    'Homepage loads fast with clear value proposition and strong CTAs',
    'Signup flow is low-friction with instant password form',
    'Onboarding wizard has excellent UX — personalized feedback, instant win delivery',
    'Academy landing page has compelling copywriting and clear curriculum',
    'PT Optimizer tabs are well-organized with clear feature discovery',
    'ZIP Rotation explains the 3-slot listing model clearly',
    'Certificate program progress is well-integrated across pages',
  ],
};