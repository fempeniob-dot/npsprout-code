// First-Time User Onboarding Strategy — Research-backed product spec
// Based on analysis of Canva, Duolingo, Noom, HubSpot, Notion, Airtable,
// Appcues, Slack, and SaaS onboarding best practices 2025–2026

export interface OnboardingCaseStudy {
  company: string;
  insight: string;
  metric?: string;
}

export interface OnboardingImplStep {
  step: string;
  detail: string;
}

export interface OnboardingStrategy {
  id: string;
  title: string;
  subtitle: string;
  problem: string;
  caseStudies: OnboardingCaseStudy[];
  applicationToApp: string;
  implementationSteps: OnboardingImplStep[];
  impact: 'critical' | 'high' | 'medium';
  effort: 'low' | 'medium' | 'high';
  wave: 1 | 2 | 3;
  status: 'not_started' | 'in_progress' | 'complete';
  category: 'first_use' | 'activation' | 'guidance' | 'personalization';
  affectedPages: string[];
}

export interface OnboardingResearchInsight {
  source: string;
  finding: string;
  relevance: string;
}

export const ONBOARDING_STRATEGIES: OnboardingStrategy[] = [
  {
    id: 'smart-empty-states',
    title: 'Smart Empty States with What-Why-Next',
    subtitle: 'Transform blank screens into teachable moments with sample data and social proof',
    problem: 'When a first-time user visits Card Orders, Referral CRM, Review Booster, or Analytics, they see empty tables and blank dashboards. Research shows 80% of users drop off in week 1 when they hit empty states without guidance. The current Card Orders page shows "No orders yet" with a single link — no context about what cards are, why they matter, or what other PMHNPs are doing.',
    caseStudies: [
      {
        company: 'Notion',
        insight: 'Never shows a blank workspace. Every new page starts with templates and example content. Users see possibilities before they have to create anything. The "Getting Started" template alone drove 40% of new user retention.',
        metric: '40% retention from starter templates',
      },
      {
        company: 'Airtable',
        insight: 'Pre-populates new bases with realistic sample data — complete rows, relationships, and views. Users understand the data model by seeing it in action, not by reading documentation.',
      },
      {
        company: 'Basecamp',
        insight: 'Creates a "Sample Project" with realistic tasks and messages on signup. New users can explore a fully-populated project before creating their own. 3x more likely to create a real project after exploring the sample.',
        metric: '3x activation from sample projects',
      },
    ],
    applicationToApp: 'Every feature page needs a first-visit experience using the What-Why-Next framework: (1) What is this page? — one clear sentence, (2) Why should I care? — a social proof stat or benefit with a number, (3) Next step? — single prominent CTA. Card Orders should show: "Handwritten cards are the #1 referral-generating tactic. PMHNPs who send even 3 cards/month see 40% more referrals. → Send Your First Card." Referral CRM should show 3 example partners with realistic data. Analytics should show projected metrics.',
    implementationSteps: [
      { step: 'Audit all feature pages for empty states', detail: 'Visit Card Orders, Referral CRM, Analytics, Review Booster, Community Groups, Templates, Bio Generator as a new user. Document every blank screen.' },
      { step: 'Design What-Why-Next for each page', detail: 'Write the one-sentence explanation, one social proof stat, and one CTA for every empty state. Use real aggregate data where possible.' },
      { step: 'Build FirstTimeExperience wrapper component', detail: 'A reusable component that checks whether the user has data on a page. If empty, renders the What-Why-Next card with illustration. If populated, renders normal content.' },
      { step: 'Add sample/demo data mode', detail: 'For CRM and Analytics, show 3 realistic sample entries with a "Sample Data" badge. Let users explore the interface before committing.' },
      { step: 'Add social proof counters', detail: 'Aggregate community stats: "2,400+ GBP posts generated" or "1,200+ referral contacts tracked." Display in empty states for credibility.' },
    ],
    impact: 'critical',
    effort: 'medium',
    wave: 1,
    status: 'complete', // shipped: community aggregate counters + dual social proof on all 6 FirstTimeExperience instances
    category: 'first_use',
    affectedPages: ['/card-orders', '/referrals', '/analytics', '/reviews', '/community-groups', '/bio-generator', '/templates'],
  },
  {
    id: 'goal-guided-first-session',
    title: 'Goal-Guided First Session',
    subtitle: 'Route new users through a personalized "first 5 minutes" based on their onboarding goal',
    problem: 'The onboarding wizard collects preferredGoal (referrals/visibility/patients/brand) and creates a personalized plan, but the first post-onboarding experience is a standard dashboard. The user has just told us their #1 challenge — we should use that to deliver value in under 5 minutes, not show them a generic dashboard they don\'t understand yet.',
    caseStudies: [
      {
        company: 'Canva',
        insight: 'Asks "What will you use Canva for?" during signup and immediately routes to relevant templates. A "Social media" answer → Instagram templates. A "Presentations" answer → pitch decks. Time to first creation: 23 seconds.',
        metric: '23 seconds to first creation',
      },
      {
        company: 'Noom',
        insight: 'Uses a 15-question intake to create a personalized day-one curriculum. Two users starting Noom on the same day might have completely different first lessons based on their goals, triggers, and experience level.',
      },
      {
        company: 'HubSpot',
        insight: 'After signup, routes users to a "Setup Guide" that adapts based on their indicated use case. Email marketing focus → email tools first. CRM focus → contact import first. Users who follow the guided setup are 3x more likely to become paying customers.',
        metric: '3x conversion from guided setup',
      },
    ],
    applicationToApp: 'After onboarding completes, instead of dumping users on the dashboard, show a "Your First 5 Minutes" guided flow based on preferredGoal. Referrals goal → guide them to add their first referral contact with a pre-filled example. Visibility goal → guide them to generate their first GBP post. Patients goal → guide them through the PT Optimizer quick setup. Brand goal → guide them to generate their first professional bio. Each path ends with their first Daily Move completed and a celebration.',
    implementationSteps: [
      { step: 'Map goals to first-action paths', detail: 'referrals → Add Contact in CRM, visibility → Generate GBP Post, patients → PT Profile Quick Setup, brand → Generate Bio' },
      { step: 'Build FirstSessionGuide component', detail: 'Full-screen guided flow that appears after onboarding. Shows 3-step wizard: (1) Welcome + goal confirmation, (2) Guided action with pre-filled data, (3) Celebration with next suggestion.' },
      { step: 'Pre-fill with smart defaults', detail: 'Each guided action should have realistic example data pre-filled. "Try generating a bio" should already have their practice name and specialty from onboarding.' },
      { step: 'Auto-complete first Daily Move', detail: 'The guided action should count as their first Daily Move completion — immediate points, streak starts, and milestone triggers.' },
      { step: 'Track completion and fallback', detail: 'If user skips the guided session, don\'t force it. Show a dismissible "Pick up where you left off" card on the dashboard.' },
    ],
    impact: 'critical',
    effort: 'medium',
    wave: 1,
    status: 'complete',
    category: 'personalization',
    affectedPages: ['/dashboard', '/referrals', '/gbp-posts', '/pt-optimizer', '/bio-generator'],
  },
  {
    id: 'contextual-first-use-tooltips',
    title: 'Contextual First-Use Tooltips',
    subtitle: 'Page-specific guided tooltips that appear once on first visit to each feature',
    problem: 'When a user visits a feature page for the first time, every button, tab, and input field is unfamiliar. There\'s no explanation of what things do or where to start. The Growth Guide exists but requires users to actively seek help — it\'s a pull model. First-time users need a push model: guidance that meets them on the page they\'re already on.',
    caseStudies: [
      {
        company: 'Canva',
        insight: 'Shows contextual tooltips when users hover near unused features: "Did you know you can animate this text? Try it →" Discovery happens naturally during use, not through a separate tutorial.',
      },
      {
        company: 'Slack',
        insight: 'Slackbot sends contextual messages as users explore: first time in a channel → explains channels. First time @ mentioning → explains notifications. The guidance is triggered by behavior, not time.',
      },
      {
        company: 'Appcues (Industry Data)',
        insight: 'Interactive walkthroughs (where users take action) have 3x higher completion rates than passive product tours. The key: max 3-5 tooltips per sequence, always end with an action, and never interrupt workflow.',
        metric: '3x completion vs. passive tours',
      },
    ],
    applicationToApp: 'Build a lightweight tooltip system that triggers on first page visit. Referral CRM: "This is your referral pipeline → Contacts move through 4 stages → Click + to add your first partner." Card Orders: "Track handwritten cards here → Buy credits to get started → Cards are mailed in 3-5 days." Each tooltip sequence: max 3 steps, highlight the key UI element, end with a clear action.',
    implementationSteps: [
      { step: 'Build FeatureTour component', detail: 'Lightweight spotlight/tooltip component using Radix Popover. Tracks completion per page in localStorage. Max 3 tooltips per sequence.' },
      { step: 'Define tooltip sequences per page', detail: 'Map each feature page to 2-3 tooltip anchors with short copy. Focus on the primary action, not every feature.' },
      { step: 'Trigger on first visit only', detail: 'Check localStorage for page visit flags. Show tooltips only once. Allow users to replay from a "?" icon.' },
      { step: 'End with action prompt', detail: 'Last tooltip in every sequence should prompt the primary action: "Add your first contact," "Generate your first post," etc.' },
      { step: 'Mobile-responsive positioning', detail: 'Tooltips must work on mobile — use bottom-sheet on small screens instead of popovers.' },
    ],
    impact: 'high',
    effort: 'medium',
    wave: 1,
    status: 'complete',
    category: 'guidance',
    affectedPages: ['/referrals', '/card-orders', '/reviews', '/analytics', '/community-groups', '/social-content'],
  },
  {
    id: 'activation-checklist-upgrade',
    title: 'Activation Checklist 2.0',
    subtitle: 'Enhance the Getting Started checklist with endowed progress, time estimates, and contextual triggers',
    problem: 'The current Getting Started Checklist shows 6 milestones as a flat list. It works but doesn\'t leverage the endowed progress effect (users are more likely to complete a task if they feel they\'ve already started). There are no time estimates, no urgency signals, and no contextual prompts — the checklist only appears on the Dashboard sidebar, not on the feature pages where users actually complete the actions.',
    caseStudies: [
      {
        company: 'Car Wash Study (Endowed Progress)',
        insight: 'Group A got a blank 8-stamp card. Group B got a 10-stamp card with 2 stamps pre-filled. Both needed 8 more stamps. Group B completed at 34% vs 19% — nearly double — because they felt they\'d already started.',
        metric: '34% vs 19% completion rate',
      },
      {
        company: 'LinkedIn',
        insight: '"Your profile is 70% complete" drives users to fill the remaining 30% far more effectively than "complete your profile." Progress framing beats action framing every time.',
        metric: 'Progress framing > action framing',
      },
      {
        company: 'Duolingo',
        insight: 'The progress bar in every lesson session shows completion percentage. Users who can see they\'re 80% through a lesson are 4x less likely to quit than users without progress visibility.',
        metric: '4x less likely to quit with progress bar',
      },
    ],
    applicationToApp: 'Upgrade the checklist: (1) Start at 1/8 complete — onboarding itself is step 1, already done. This triggers the endowed progress effect. (2) Add time estimates: "~2 min" next to each item. (3) Show contextual checklist reminders on relevant pages — when visiting /referrals, show a subtle "✓ Add your first contact" prompt if that milestone isn\'t complete. (4) Add a "Complete by Day 7" soft deadline to create urgency without pressure.',
    implementationSteps: [
      { step: 'Add onboarding as pre-completed step', detail: 'Change from 0/6 to 1/8 (or 2/8). Show "Profile Setup" as already complete. Triggers endowed progress effect immediately.' },
      { step: 'Add time estimates', detail: 'Display "~2 min" or "~5 min" next to each uncompleted milestone. Reduces perceived effort.' },
      { step: 'Contextual checklist prompts', detail: 'Show a subtle inline prompt on relevant feature pages when the corresponding milestone isn\'t completed yet.' },
      { step: 'Add soft deadline messaging', detail: '"Most PMHNPs complete Getting Started in their first week" — social proof + gentle urgency without countdown timers.' },
      { step: 'Celebration sequence on completion', detail: 'When all items complete: confetti animation, badge award, and transition to "Now track your growth" messaging.' },
    ],
    impact: 'high',
    effort: 'low',
    wave: 1,
    status: 'complete',
    category: 'activation',
    affectedPages: ['/dashboard', '/referrals', '/templates', '/bio-generator', '/community-groups', '/settings'],
  },
  {
    id: 'first-week-spotlight-sequence',
    title: 'First-Week Feature Spotlight Sequence',
    subtitle: 'Progressive daily introduction of one feature per day during the first 7 days',
    problem: 'New users see all features at once. Even with feature gating (academy users), the unlocked tools aren\'t introduced progressively. A user on Day 1 has the same dashboard experience as a user on Day 30. There\'s no staged complexity reveal — users either feel overwhelmed or underwhelmed because they don\'t know what to try next.',
    caseStudies: [
      {
        company: 'Duolingo',
        insight: 'Delays complexity aggressively. Day 1: just matching words. Day 3: introduces typing. Day 7: introduces listening exercises. Each new mechanic is introduced only after the previous one feels natural. Reduces cognitive load and builds confidence.',
      },
      {
        company: 'Noom',
        insight: 'Stages its full toolkit reveal over 2 weeks. Day 1: just food logging. Day 3: introduces lessons. Day 5: introduces group coaching. By the time users see the full platform, they already have momentum.',
      },
      {
        company: 'Headspace',
        insight: 'Uses a "Basics" course as the first 10 days. Even though the full library is visible, users are guided through a curated sequence first. 2x higher retention for users who complete Basics vs. those who skip to random content.',
        metric: '2x retention from structured first week',
      },
    ],
    applicationToApp: 'Create a "First Week Spotlight" system: Day 1: Daily Moves (core habit). Day 2: Bio Generator (quick win). Day 3: Referral CRM (the big value tool). Day 4: Templates (support tools). Day 5: Community Groups (network building). Day 6: Review Booster (reputation). Day 7: Full dashboard unlocked with celebration. Each day shows a spotlight card on the dashboard: "Today\'s Spotlight: Your Referral Pipeline 🎯 — Most PMHNPs who add 3 contacts in their first week see referrals within 60 days."',
    implementationSteps: [
      { step: 'Calculate user day number', detail: 'Track createdAt and compute which day of the first week the user is on. After Day 7, no more spotlights.' },
      { step: 'Build SpotlightCard component', detail: 'Dashboard card that highlights today\'s feature with icon, benefit stat, and direct CTA link. Dismissible but returns next day with the next feature.' },
      { step: 'Map days to features', detail: 'Day 1: Daily Moves, Day 2: Bio Generator, Day 3: Referrals, Day 4: Templates, Day 5: Groups, Day 6: Reviews, Day 7: Celebration.' },
      { step: 'Track spotlight engagement', detail: 'Log which spotlights users click on. Correlate with retention to refine the sequence order over time.' },
      { step: 'Graduation celebration', detail: 'After Day 7, show a "You\'ve explored all the tools!" celebration with transition to ongoing engagement features.' },
    ],
    impact: 'high',
    effort: 'medium',
    wave: 2,
    status: 'complete',
    category: 'guidance',
    affectedPages: ['/dashboard'],
  },
  {
    id: 'starter-content-seeding',
    title: 'Starter Content Seeding',
    subtitle: 'Pre-populate tools with personalized sample content so users never face a blank canvas',
    problem: 'Every tool in the app starts completely empty. The Referral CRM has no contacts. The Templates page has system templates but no personalized examples. The Analytics dashboard shows zeros. Blank screens create anxiety and increase cognitive load — users have to imagine what the tool does instead of seeing it in action.',
    caseStudies: [
      {
        company: 'Notion',
        insight: 'New workspaces come with "Getting Started," "Personal Home," and "Team Wiki" pages pre-built. Users can delete them, but most don\'t — they modify them. Reduces blank-page anxiety by 70% based on their internal metrics.',
        metric: '70% reduction in blank-page anxiety',
      },
      {
        company: 'Canva',
        insight: 'Search results and template gallery are pre-populated with relevant designs. A user searching "Instagram post" sees 50+ templates immediately. The starting point is never empty.',
      },
      {
        company: 'HubSpot',
        insight: 'Creates sample contacts, deals, and tasks during onboarding. New users see a populated CRM pipeline with 3 example contacts at different stages. Includes "Delete sample data" button for when users are ready.',
        metric: '3 sample contacts in pipeline',
      },
    ],
    applicationToApp: 'After onboarding, auto-generate personalized starter content based on the user\'s practice info: (1) A sample referral contact — "Dr. Sarah Chen, Therapist — Example" in the CRM pipeline. (2) A draft bio already generated from their practice name and specialty. (3) A sample GBP post relevant to their specialty. Mark all starter content with a "Sample" badge and include "Replace with real data" prompts. This transforms every feature from "I don\'t know where to start" to "I see what this does, let me personalize it."',
    implementationSteps: [
      { step: 'Generate starter content on onboarding completion', detail: 'After Step 5, trigger API calls to generate: 1 sample referral contact, 1 draft bio, 1 sample GBP post using user\'s practice info.' },
      { step: 'Mark sample content clearly', detail: 'Add isSample flag to database records. Display "Sample" badge on all auto-generated content. Include "Replace with your real data" CTA.' },
      { step: 'Personalize using onboarding data', detail: 'Use practiceName, specialty, preferredGoal from onboarding to make starter content realistic and relevant.' },
      { step: 'Easy replacement flow', detail: 'Clicking "Replace" on sample content should open the creation flow with the sample as a template, pre-filling fields.' },
      { step: 'Auto-cleanup option', detail: 'After user creates their first real entry, offer to remove sample data: "You\'ve added your first contact! Remove the sample?"' },
    ],
    impact: 'medium',
    effort: 'high',
    wave: 2,
    status: 'complete', // shipped: auto-seeds sample GBP post + referral contact after onboarding, isSample badges in UI
    category: 'first_use',
    affectedPages: ['/referrals', '/bio-generator', '/gbp-posts'],
  },
  {
    id: 'interactive-quick-wins',
    title: 'Interactive Quick-Win Challenges',
    subtitle: 'Micro-tasks in the first session that deliver immediate value and trigger the Zeigarnik effect',
    problem: 'The current onboarding wizard collects information but doesn\'t help users DO anything. After 5 steps of form-filling, users land on the dashboard with no momentum. The Zeigarnik effect says people remember and are drawn back to incomplete tasks — but we\'re not creating any incomplete tasks to pull them back.',
    caseStudies: [
      {
        company: 'Duolingo',
        insight: 'The first lesson is designed to be completable in under 3 minutes. Users leave with a sense of accomplishment AND an incomplete skill tree that pulls them back. The ratio of "look what I did" to "look what I could do" is the engagement formula.',
        metric: 'First lesson < 3 minutes',
      },
      {
        company: 'Grammarly',
        insight: 'Asks users to paste a paragraph on first use, then immediately shows corrections. The user sees value in under 30 seconds. No tutorial needed — the product demonstrates itself.',
        metric: 'Value in < 30 seconds',
      },
      {
        company: 'Zeigarnik Effect Research',
        insight: 'People remember incomplete tasks 90% more than completed ones. Starting a task (even partially) creates psychological tension that drives return visits. The key: start tasks, don\'t just describe them.',
        metric: '90% better recall for incomplete tasks',
      },
    ],
    applicationToApp: 'Create 3 "Quick Wins" that can be completed in the first session: (1) "Generate your headline" — paste your PT profile, get 3 AI headline suggestions in 10 seconds. (2) "Find 1 referral partner" — enter ZIP, see top 3 therapists near you in 5 seconds. (3) "Complete your first Daily Move" — pre-select the easiest one, complete it, see points and streak start. Each quick win should take under 60 seconds and deliver visible value.',
    implementationSteps: [
      { step: 'Design 3 quick-win micro-flows', detail: 'Each should be completable in under 60 seconds with one primary action. Show immediate result.' },
      { step: 'Build QuickWinCard component', detail: 'Dashboard card with "Try this now" CTA. Shows estimated time ("~30 sec"). Tracks completion.' },
      { step: 'Start with incomplete state', detail: 'After first quick win, show 2 remaining as in-progress. Zeigarnik effect pulls users back to finish the set.' },
      { step: 'Celebration + next step', detail: 'Completing all 3 quick wins: confetti, +50 bonus points, and transition to the Getting Started Checklist.' },
      { step: 'Track quick-win completion rates', detail: 'Monitor which quick wins get completed most/least. Optimize order and content based on data.' },
    ],
    impact: 'high',
    effort: 'medium',
    wave: 2,
    status: 'complete',
    category: 'activation',
    affectedPages: ['/dashboard', '/pt-optimizer', '/referrals'],
  },
  {
    id: 'onboarding-progress-persistence',
    title: 'Onboarding Progress Persistence & Recovery',
    subtitle: 'Save partial onboarding progress so users who drop off mid-wizard can resume seamlessly',
    problem: 'The onboarding wizard is a 4-5 step sequence. If a user closes the browser at Step 3, they may have to restart the entire flow — or worse, skip it entirely and miss the personalization setup. Mobile users are especially likely to be interrupted mid-flow.',
    caseStudies: [
      {
        company: 'Typeform',
        insight: 'Saves every answer as users progress through forms. If they close and return, they resume from exactly where they left off. Completion rates increased 28% after implementing auto-save.',
        metric: '28% completion rate increase',
      },
      {
        company: 'Noom',
        insight: 'The onboarding questionnaire saves progress after every question. Users can close the app and return days later to the same question. No progress is ever lost.',
      },
      {
        company: 'SaaS Best Practice',
        insight: 'Industry benchmark: 60-70% of users who start onboarding complete it. Implementing progress persistence can push this to 80-85%. Every % point matters when it\'s the activation gateway.',
        metric: '60-70% → 80-85% with persistence',
      },
    ],
    applicationToApp: 'Save onboarding wizard state after each step completion. When a user returns: (1) If they were mid-wizard, resume at the last completed step. (2) Show "Welcome back! You were setting up your practice profile. Continue?" (3) Allow skipping remaining steps with sensible defaults. Track onboarding abandonment rate by step to identify the highest-friction point.',
    implementationSteps: [
      { step: 'Save step completion state', detail: 'After each onboarding step, save the completed step number and entered data to the user profile.' },
      { step: 'Detect incomplete onboarding', detail: 'On dashboard load, check if onboarding is incomplete. If so, show a resume prompt or auto-redirect to the wizard.' },
      { step: 'Allow skip with defaults', detail: 'If user doesn\'t want to resume, apply sensible defaults for remaining steps and mark onboarding as complete.' },
      { step: 'Track step-level abandonment', detail: 'Monitor which step has the highest drop-off rate. Use admin analytics to optimize the highest-friction step.' },
    ],
    impact: 'medium',
    effort: 'low',
    wave: 1,
    status: 'complete',
    category: 'activation',
    affectedPages: ['/onboarding'],
  },
  {
    id: 'instant-win-onboarding',
    title: 'Instant Win: Auto-Generate First Deliverable During Onboarding',
    subtitle: 'Use onboarding data to auto-create a tangible output before the user even sees the dashboard',
    problem: 'Users complete a 4-5 step onboarding wizard that collects practice name, specialties, ZIP code, and preferred goal — then land on a dashboard with zero outputs. They told us everything we need to generate their first bio, first GBP post, or first referral email, but we make them navigate to a tool and re-enter the same information. Canva achieves first creation in 23 seconds. Our time-to-first-value is ~5 minutes because users must find, understand, and configure each tool separately.',
    caseStudies: [
      {
        company: 'Canva',
        insight: 'After selecting "What will you use Canva for?", the user is immediately dropped into a pre-loaded template with their name and brand colors applied. They\'re editing — creating — before they realize they\'re being onboarded.',
        metric: '23 seconds to first creation',
      },
      {
        company: 'Duolingo',
        insight: 'The placement test IS the first lesson. Users are learning from minute one. By the time they finish, they\'ve already had a success moment and invested effort — the sunk cost keeps them returning.',
        metric: 'Value before registration',
      },
      {
        company: 'Grammarly',
        insight: 'First interaction is a pre-loaded document with errors. User fixes them immediately. The product demonstrates its own value through the user\'s action, not through explanation.',
      },
    ],
    applicationToApp: 'At the end of onboarding, before redirecting to dashboard, auto-generate a deliverable based on the user\'s selected goal: referrals → draft referral intro email, visibility → first GBP post, patients → Psychology Today headline rewrite, brand → professional bio. Show it on a "Your First Win" screen. User can copy, edit, or regenerate. Time-to-first-value drops to under 2 minutes.',
    implementationSteps: [
      { step: 'Map goals to instant outputs', detail: 'referrals → AI referral intro email using practice name + specialties, visibility → GBP post using location + specialties, patients → PT headline using specialties + populations, brand → professional bio using all onboarding data' },
      { step: 'Build InstantWin screen at end of onboarding', detail: 'Replace the current "Your Plan is Ready" screen with a two-phase flow: (1) show generating animation (2) display the actual AI-generated output with copy/edit/regenerate buttons' },
      { step: 'Pre-fill and generate using onboarding context', detail: 'Pass practiceName, specialties, zipCode, preferredGoal to the AI generation API. The output should feel personalized, not generic.' },
      { step: 'Track first-win completion', detail: 'Record a new milestone: first_instant_win. Track whether users copy/edit the output. This is the activation metric.' },
      { step: 'Fallback for generation failure', detail: 'If AI generation fails or times out, show the current "Plan Ready" screen as fallback. Never block onboarding completion.' },
    ],
    impact: 'critical',
    effort: 'medium',
    wave: 1,
    status: 'complete',
    category: 'activation',
    affectedPages: ['/onboarding', '/dashboard'],
  },
  {
    id: 'academy-do-it-mode',
    title: 'Academy "Try It Now" Mode: Bridge Learning to Doing',
    subtitle: 'Each lesson ends with a direct link to the relevant tool, with context pre-filled from the lesson',
    problem: 'The Academy and the marketing tools exist in parallel universes. A user learns about writing GBP posts in the Academy, then separately navigates to the GBP Posts tool to create one. Research shows interactive doing beats passive watching 3:1 on retention (Appcues data). Our lessons are rich content cards with quizzes — but the quiz tests knowledge retention, not applied skill. The toolSpotlight links exist but they\'re informational sidebar links, not action CTAs integrated into the lesson flow.',
    caseStudies: [
      {
        company: 'Appcues State of Onboarding (2025)',
        insight: 'Interactive walkthroughs (where users take action) retain at 3x the rate of passive tour watchers. The distinction: passive = "watch this video about the feature", interactive = "click this button to try it right now."',
        metric: '3x retention for interactive vs passive',
      },
      {
        company: 'HubSpot Academy',
        insight: 'Every HubSpot Academy lesson ends with a "Practice in your HubSpot account" CTA that deep-links to the relevant tool with a guided task. Users who click this CTA have 2.3x higher tool adoption rates.',
        metric: '2.3x tool adoption from guided practice',
      },
      {
        company: 'Codecademy',
        insight: 'The lesson IS the doing. You read a concept paragraph, then immediately write code in a sandbox. The learning environment and the practice environment are the same screen.',
      },
    ],
    applicationToApp: 'Add a prominent "Try It Now" CTA to the lesson completion card that deep-links to the relevant tool. The lesson about writing GBP posts should end with → "Write your first GBP post now" linking to /gbp-posts. The referral relationship course should end with → "Add your first referral contact" linking to /referrals. The tool spotlight already maps lessons to tools — upgrade from a passive sidebar link to an active lesson-ending CTA.',
    implementationSteps: [
      { step: 'Add "Try It Now" CTA to lesson completion card', detail: 'In CardLessonView, after the last content card (before the quiz), add a prominent action card: "Ready to apply what you learned? → [Try It Now: {toolName}]". Use the existing toolSpotlight/toolName mapping.' },
      { step: 'Track lesson-to-tool conversion', detail: 'When a user clicks "Try It Now", record it as a trackEvent("lesson_to_tool", toolName). This becomes the key metric for Academy effectiveness.' },
      { step: 'Show returnTo breadcrumb in tools', detail: 'When arriving at a tool from a lesson (via ?returnTo= query param), show a subtle "← Back to lesson" breadcrumb. This already exists in the codebase — verify it works.' },
      { step: 'Academy Dashboard CTAs', detail: 'On the main /learning page, for in-progress courses, add a secondary CTA: "Practice: [toolName]" next to "Continue Learning". This reinforces the learn→do loop.' },
    ],
    impact: 'high',
    effort: 'low',
    wave: 1,
    status: 'complete',
    category: 'activation',
    affectedPages: ['/learning', '/learning/[courseSlug]/[lessonSlug]'],
  },
  {
    id: 'zeigarnik-tomorrow-hook',
    title: 'Zeigarnik Tomorrow Hook: Create Psychological Pull-Back',
    subtitle: 'End each session with a visible incomplete task that creates anticipation for the next visit',
    problem: 'When a user finishes their Daily Move or completes a lesson, the session just... ends. There\'s no hook. Duolingo ends sessions with "Tomorrow\'s challenge" previews and streak freeze warnings. Our Day 1 experience ends with a checklist. The Zeigarnik Effect shows people remember incomplete tasks 90% more than completed ones — we should be deliberately leaving things unfinished to create return motivation.',
    caseStudies: [
      {
        company: 'Duolingo',
        insight: 'After completing a lesson, shows "Tomorrow: New Words" with a preview of what\'s next. The incomplete task creates psychological tension. Users who see this preview are 23% more likely to return the next day.',
        metric: '23% higher D2 return with tomorrow preview',
      },
      {
        company: 'Noom',
        insight: 'D1-D3 engagement determines D30 retention. Users active 3 consecutive days have 5x higher D30 retention. Noom sends a reminder within 12 hours of a missed session.',
        metric: '5x D30 retention from D1-D3 engagement',
      },
      {
        company: 'Zeigarnik Effect (Psychology)',
        insight: 'People remember and feel compelled to return to incomplete tasks 90% more than completed ones. Starting a task creates psychological tension that drives return behavior.',
        metric: '90% stronger recall for incomplete tasks',
      },
    ],
    applicationToApp: 'After completing a Daily Move, show a "Tomorrow\'s Challenge" preview: the next day\'s top Daily Move with a teaser ("Tomorrow: Write a referral thank-you note — 15 pts"). Frame the streak as unfinished: "Day 1 of 3 — complete 2 more days to hit your streak bonus." On the Dashboard, show an "Unfinished Business" card that highlights started-but-not-completed actions (e.g., "You added 2 contacts but haven\'t sent an intro email yet").',
    implementationSteps: [
      { step: 'Add "Tomorrow\'s Challenge" preview to Daily Moves', detail: 'After the last move is completed, show a preview card: "Tomorrow: [Next move title] — [points] pts". Use the existing MoveTemplate pool to pick the next day\'s top move.' },
      { step: 'Frame streaks as incomplete journeys', detail: 'Change streak messaging from "3-day streak!" to "Day 3 of 7 — 4 more days to your weekly streak bonus." Always show the next milestone, never frame as complete.' },
      { step: 'Build "Unfinished Business" dashboard card', detail: 'Detect started-but-incomplete actions: contacts added but no intro email sent, bio generated but not copied, course started but not finished. Show as a subtle card on dashboard.' },
      { step: 'Track return rates', detail: 'Measure D1→D2 and D2→D3 return rates before and after implementing the hooks. This is the north star metric for this feature.' },
    ],
    impact: 'high',
    effort: 'low',
    wave: 1,
    status: 'complete',
    category: 'activation',
    affectedPages: ['/dashboard'],
  },
  {
    id: 'academy-first-onboarding',
    title: 'Academy-First Onboarding (Separate Path)',
    subtitle: 'Lightweight 4-field registration for academy signups with progressive sidebar reveal',
    problem: 'Academy users who signed up for free courses were dumped into the full 5-step Marketing Hub onboarding wizard — collecting practice name, specialties, ZIP, goals, and showing a referral deliverable. The full sidebar with all marketing tools was immediately visible, causing confusion, distraction, and abandonment before they ever reached a course.',
    caseStudies: [
      {
        company: 'Duolingo',
        metric: '< 30 seconds to first lesson',
        insight: 'Duolingo asks only target language + proficiency level before dropping users into their first lesson. All other profile data is collected contextually over time.',
      },
      {
        company: 'Coursera',
        metric: '"role-based segmentation at signup"',
        insight: 'Coursera identifies whether user is student, professional, or enterprise during signup and tailors the entire first experience — hiding irrelevant features entirely.',
      },
      {
        company: 'Notion',
        metric: '"progressive disclosure" (2024 UX redesign)',
        insight: 'Notion shows a minimal sidebar on first use with only the workspace and templates. Advanced features like databases, integrations, and team spaces are introduced only after the user creates their first page.',
      },
    ],
    applicationToApp: 'Academy signups now get a separate, distraction-free 4-field registration (first name, last name, license, state). No sidebar, no marketing tools visible. After registration they land directly in the course grid. Tools appear progressively in the sidebar as they complete courses.',
    implementationSteps: [
      { step: 'Create lightweight AcademyOnboarding component', detail: '4 fields only: first name, last name, license type, state of practice. Full-screen, no sidebar. Sets onboardingStage to completed and goes to /learning.' },
      { step: 'Route academy signups to separate path', detail: 'Signup API sets onboardingStage=academy_pending for academy sources. Middleware routes academy_pending to /academy-onboarding instead of /onboarding.' },
      { step: 'Progressive sidebar for academy users', detail: 'Fresh academy users (0 courses completed) see ONLY Academy + Growth Guide + Settings. Each course completion unlocks the corresponding tool in the sidebar.' },
      { step: 'Dashboard layout bypass', detail: 'Academy onboarding page renders without DashboardShell — clean, distraction-free experience.' },
    ],
    impact: 'high',
    effort: 'medium',
    wave: 2,
    status: 'complete',
    category: 'first_use',
    affectedPages: ['/academy-onboarding', '/learning'],
  },
];

export const ONBOARDING_RESEARCH_INSIGHTS: OnboardingResearchInsight[] = [
  {
    source: 'Canva Activation Team (2024)',
    finding: 'The "Bowling Alley" framework: the product is the bowling ball, onboarding bumpers guide users only where they actually veer off course. Reducing friction to first creation drove 10%+ activation rate lifts. Every form field before value delivery is a friction point that costs conversions.',
    relevance: 'Our onboarding wizard collects 4-5 steps of information before users see any tool. The quick-win and guided first session approaches bring value forward while collecting information contextually.',
  },
  {
    source: 'Appcues State of Product Onboarding (2025)',
    finding: 'Contextual, behavior-driven onboarding outperforms time-based tours 3:1. Users who complete interactive walkthroughs (where they take action) retain at 3x the rate of passive tour watchers. Max 3-5 tooltips per sequence — more causes fatigue.',
    relevance: 'Our current onboarding is entirely pre-product (wizard before dashboard). Moving to in-context tooltips and guided actions on each feature page matches the behavior-driven model.',
  },
  {
    source: 'Zeigarnik Effect (Psychology Research)',
    finding: 'People remember and feel compelled to return to incomplete tasks 90% more than completed ones. Starting a task creates psychological tension that drives return behavior. The endowed progress effect amplifies this — showing users they\'re "already 15% through" their journey doubles completion rates.',
    relevance: 'Our Getting Started Checklist starts at 0/6 — users feel like they\'re at the beginning. Starting at 1/8 or 2/8 (counting onboarding as step 1) would leverage endowed progress. Quick-win challenges create incomplete tasks that pull users back.',
  },
  {
    source: 'Duolingo Onboarding Philosophy',
    finding: 'Value before registration. Users complete their first lesson BEFORE creating an account. By the time they\'re asked to sign up, they\'ve already invested effort and experienced success. Delayed friction = higher conversion. Progressive complexity introduction prevents overwhelm.',
    relevance: 'While our app requires registration, the principle applies: deliver value within the first 5 minutes post-signup. The First-Week Spotlight sequence ensures users aren\'t overwhelmed with all tools on Day 1.',
  },
  {
    source: 'HubSpot Setup Guide Analytics',
    finding: 'Users who complete a guided setup are 3x more likely to convert to paid. The setup guide adapts based on use case — email focus → email tools first, CRM focus → contacts first. Personalized onboarding paths outperform generic ones by 30-50%.',
    relevance: 'We already collect preferredGoal during onboarding. The Goal-Guided First Session turns this data into an immediate personalized experience, not just future dashboard sorting.',
  },
  {
    source: 'SaaS Empty State Research (UX Collective, 2025)',
    finding: 'The What-Why-Next framework is the gold standard: What is this page? (one sentence) → Why should I care? (benefit + number) → Next step? (prominent CTA). First-time use empty states are the #1 design opportunity that teams underinvest in. 80% of week-1 user drop-off happens at empty states.',
    relevance: 'Multiple feature pages in our app show empty tables with minimal guidance. Card Orders shows "No orders yet" with one link. The Smart Empty States strategy addresses every feature page systematically.',
  },
  {
    source: 'Progressive Disclosure (Nielsen Norman Group)',
    finding: 'Showing all features at once increases cognitive load by 40%. Progressive disclosure — revealing features as users are ready for them — reduces errors by 20% and increases task completion by 25%. The optimal pattern: show the minimum needed, reveal more on demand or as users demonstrate readiness.',
    relevance: 'Our academy feature gating is a form of progressive disclosure, but it\'s all-or-nothing. The First-Week Spotlight sequence adds temporal progressive disclosure for users who have full access (direct signup users).',
  },
  {
    source: 'Noom Behavioral Design (2024)',
    finding: 'D30 (Day 30) engagement is the key metric, but it\'s determined in the first 3 days. Users who engage on Day 1, Day 2, AND Day 3 have 5x higher D30 retention than users who engage on Day 1 only. The first week is the entire ballgame.',
    relevance: 'Everything in our onboarding strategy should focus on driving engagement in Days 1-3. The First-Week Spotlight, Quick Wins, and Goal-Guided First Session are all designed to create daily return visits in that critical window.',
  },
];

export const ONBOARDING_WAVE_DESCRIPTIONS = {
  1: {
    name: 'First-Contact Experience',
    description: 'What happens in the first 5 minutes after signup — empty states, guided flows, checklist improvements, and persistence',
    timeframe: 'Immediate',
  },
  2: {
    name: 'First-Week Engagement',
    description: 'Progressive feature introduction, starter content, and micro-challenges that build daily return habits',
    timeframe: 'Near-term',
  },
  3: {
    name: 'Ongoing Discovery',
    description: 'Long-term feature discovery patterns and advanced onboarding for power users',
    timeframe: 'Longer-term',
  },
};

export const ONBOARDING_BOTTOM_LINE = {
  summary: 'The app has 14+ feature pages, a sophisticated onboarding wizard, and a Getting Started Checklist — but the first-time experience on individual feature pages is an afterthought. Users complete onboarding and land on a dashboard full of numbers they don\'t understand yet.',
  keyInsight: 'Canva doesn\'t show you a blank canvas. Duolingo doesn\'t explain lessons — it starts one. Notion doesn\'t show empty pages. The best onboarding is invisible: users are doing the thing before they realize they\'re being onboarded.',
  gap: 'The gap isn\'t the onboarding wizard (it\'s well-designed) — it\'s everything AFTER the wizard. The first time a user visits each feature page should feel as guided as the onboarding wizard itself.',
  highestLeverage: 'Smart Empty States with the What-Why-Next framework across all feature pages. This single change transforms every blank screen from a dead end into a guided activation opportunity.',
  activationMetric: 'Target: 80% of new users complete at least one meaningful action (beyond onboarding) within their first session. Current: unknown — needs tracking.',
};

export const ONBOARDING_CATEGORY_CONFIG = {
  first_use: { label: 'First Use', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  activation: { label: 'Activation', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  guidance: { label: 'Guidance', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  personalization: { label: 'Personalization', color: 'bg-amber-50 text-amber-700 border-amber-200' },
};