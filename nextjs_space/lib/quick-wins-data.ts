// ============================================
// QUICK WIN MICRO-LESSONS
// 2-3 minute actionable wins for busy PMHNPs
// ============================================

import { REVIEW_CHAT_HREF, REVIEW_TASKS, sproutChatHref } from '@/lib/task-links';

export interface QuickWin {
  id: string;
  title: string;
  description: string;
  category: 'start-here' | 'getting-traction' | 'advanced-growth';
  estimatedMinutes: number;
  toolLink?: string;
  toolName?: string;
  xpPoints: number;
  steps: { step: string; detail: string }[];
  whyItMatters: string;
  proTip?: string;
}

export const QUICK_WIN_CATEGORIES = [
  { id: 'start-here', label: 'Start Here', emoji: '🟢', description: 'Essential first steps — do these today' },
  { id: 'getting-traction', label: 'Getting Traction', emoji: '🟡', description: 'Build momentum with these quick wins' },
  { id: 'advanced-growth', label: 'Advanced Growth', emoji: '🔴', description: 'Level up with power moves' },
] as const;

export const QUICK_WINS: QuickWin[] = [
  // START HERE
  {
    id: 'qw-claim-gbp',
    title: 'Claim Your Google Business Profile',
    description: 'Get your practice on Google Maps and local search in under 5 minutes.',
    category: 'start-here',
    estimatedMinutes: 3,
    xpPoints: 25,
    steps: [
      { step: 'Go to business.google.com', detail: 'Sign in with your Google account (create one if needed).' },
      { step: 'Search for your practice name', detail: 'If it exists, claim it. If not, click "Add your business."' },
      { step: 'Fill in: Practice name, category (Psychiatric Nurse Practitioner), address', detail: 'Use your exact legal practice name — consistency matters for SEO.' },
      { step: 'Choose verification method', detail: 'Most PMHNPs can verify by phone or email instantly.' },
    ],
    whyItMatters: '76% of "near me" searches result in a same-day visit. Without a GBP, you\'re invisible in local search.',
    proTip: 'Use "Psychiatric Nurse Practitioner" as your primary category — it\'s more specific than "Mental Health Clinic" and faces less competition.',
  },
  {
    id: 'qw-first-gbp-post',
    title: 'Write Your First GBP Post',
    description: 'Publish a Google Business Profile post in 90 seconds using our AI.',
    category: 'start-here',
    estimatedMinutes: 2,
    toolLink: '/social-content',
    toolName: 'Social Content Studio',
    xpPoints: 15,
    steps: [
      { step: 'Open Social Content Studio', detail: 'Navigate to Social Content Studio from the sidebar.' },
      { step: 'Select platform: Google Business', detail: 'Choose "educational" as your content category.' },
      { step: 'Click Generate', detail: 'AI creates a GBP-optimized post (150-300 words, no hashtags).' },
      { step: 'Copy and paste into your GBP dashboard', detail: 'Go to business.google.com → Posts → Create post.' },
    ],
    whyItMatters: 'GBP posts with photos get 2x engagement. Weekly posting improves your local search ranking.',
  },
  {
    id: 'qw-pt-photo',
    title: 'Upgrade Your Psychology Today Photo',
    description: 'Your PT photo is 80% of whether someone clicks your profile. Make it count.',
    category: 'start-here',
    estimatedMinutes: 3,
    toolLink: '/psych-today',
    toolName: 'PT Optimizer',
    xpPoints: 20,
    steps: [
      { step: 'Take a new headshot', detail: 'Natural light, warm smile, professional but approachable. Shoulders up.' },
      { step: 'Check the background', detail: 'Clean, uncluttered. A bookshelf or plant adds warmth. Avoid clinical settings.' },
      { step: 'Upload to Psychology Today', detail: 'Log in → Edit Profile → Photo. Use at least 300x300px.' },
      { step: 'Test it', detail: 'Ask a friend: "Would you feel comfortable talking to this person about anxiety?"' },
    ],
    whyItMatters: 'Profiles with professional, warm headshots get 40% more contact requests than those with no photo or clinical-looking images.',
  },
  {
    id: 'qw-google-review-link',
    title: 'Set Up Your Google Review Link',
    description: 'Create a direct link patients can click to leave you a Google review.',
    category: 'start-here',
    estimatedMinutes: 2,
    toolLink: '/settings',
    toolName: 'Settings',
    xpPoints: 15,
    steps: [
      { step: 'Find your Google Place ID', detail: 'Search your practice on Google Maps. The Place ID is in the URL after "place/".' },
      { step: 'Go to Settings', detail: 'Navigate to Settings in the sidebar.' },
      { step: 'Paste your Place ID', detail: 'The platform auto-generates your direct review link.' },
      { step: 'Test the link', detail: 'Click it — it should open directly to the Google review form.' },
    ],
    whyItMatters: 'A direct review link removes friction. Patients are 3x more likely to leave a review when they don\'t have to search for your listing.',
  },
  {
    id: 'qw-first-review-request',
    title: REVIEW_TASKS.review_request.title,
    description: REVIEW_TASKS.review_request.text,
    category: 'start-here',
    estimatedMinutes: 2,
    toolLink: REVIEW_CHAT_HREF,
    toolName: 'a chat with Sprout',
    xpPoints: 20,
    steps: [
      { step: 'Open your Business Profile on Google', detail: 'Sign in with the Google account that manages your practice.' },
      { step: 'Copy your review link', detail: 'Google shows it where you can ask for reviews.' },
      { step: 'Write one short, neutral message', detail: 'Leave out anything about care or treatment, and offer nothing in return.' },
      { step: 'Share it with every patient the same way', detail: 'Do not choose only patients you think are happy.' },
    ],
    whyItMatters: REVIEW_TASKS.review_request.why,
  },
  {
    id: 'qw-build-website',
    title: 'Make Your Practice Website',
    description: 'Webster makes the first draft from a few short answers.',
    category: 'start-here',
    estimatedMinutes: 3,
    toolLink: '/my-website',
    toolName: 'My Website',
    xpPoints: 30,
    steps: [
      { step: 'Open My Website', detail: 'Choose Website in the menu.' },
      { step: 'Make your first draft', detail: 'Pick a look and answer a few short questions.' },
      { step: 'Read it and ask for changes', detail: 'Tell Webster what to change, or circle the part of the page you mean.' },
      { step: 'Choose Put it live', detail: 'Visitors see your website only after you say yes.' },
    ],
    whyItMatters: 'Many patients look a provider up online before they book. A website of your own shows them who you are and how to reach you.',
  },

  // GETTING TRACTION
  {
    id: 'qw-first-referral',
    title: 'Add Your First Referral Contact',
    description: 'Start building your referral pipeline with one PCPs or therapist you already know.',
    category: 'getting-traction',
    estimatedMinutes: 2,
    toolLink: '/referrals',
    toolName: 'Referral Builder',
    xpPoints: 20,
    steps: [
      { step: 'Think of one provider you already know', detail: 'A therapist you\'ve worked with, a PCP who\'s referred before, a colleague from training.' },
      { step: 'Open Referral Builder', detail: 'Click "Add Contact" and enter their name and specialty.' },
      { step: 'Set their pipeline stage', detail: 'If you\'ve spoken before: "Contacted." If not: "To Contact."' },
      { step: 'Add a note', detail: 'E.g., "Met at conference 2024. Specializes in adolescents."' },
    ],
    whyItMatters: 'One active referral partner sends 2-4 patients per month. That\'s more reliable than any ad campaign.',
  },
  {
    id: 'qw-ai-bio',
    title: 'Generate Your Professional Bio',
    description: 'Create a compelling bio for LinkedIn, Psychology Today, or your website.',
    category: 'getting-traction',
    estimatedMinutes: 2,
    toolLink: '/bio-generator',
    toolName: 'AI Bio Generator',
    xpPoints: 15,
    steps: [
      { step: 'Open AI Bio Generator', detail: 'Navigate from the sidebar.' },
      { step: 'Select your platform', detail: 'LinkedIn, Psychology Today, Website, or Google Business.' },
      { step: 'Choose tone and focus', detail: 'E.g., warm + clinical expertise for PT, professional + thought leadership for LinkedIn.' },
      { step: 'Click Generate and edit', detail: 'AI creates a platform-optimized bio. Tweak it to match your voice.' },
    ],
    whyItMatters: 'Your bio is often the first thing a potential patient reads. AI uses the Pain-Agitate-Solution framework that converts at 5.8% vs 3.2% for clinical bios.',
  },
  {
    id: 'qw-social-post',
    title: 'Create Your First Social Post',
    description: 'Generate a HIPAA-safe mental health post for LinkedIn or Facebook.',
    category: 'getting-traction',
    estimatedMinutes: 2,
    toolLink: '/social-content',
    toolName: 'Social Content Studio',
    xpPoints: 15,
    steps: [
      { step: 'Open Social Content Studio', detail: 'Choose your platform (LinkedIn is great for referral partners).' },
      { step: 'Pick a category', detail: '"Educational" and "myth busting" perform best for PMHNPs.' },
      { step: 'Generate and review', detail: 'AI creates platform-optimized content with appropriate disclaimers.' },
      { step: 'Copy and post', detail: 'One-click copy. Paste directly into your social platform.' },
    ],
    whyItMatters: 'Consistent social posting builds your expert reputation. Referral partners check your LinkedIn before referring.',
  },
  {
    id: 'qw-discover-groups',
    title: 'Find 3 Community Groups to Join',
    description: 'Use AI to discover Facebook, LinkedIn, or Reddit groups where your ideal referral partners hang out.',
    category: 'getting-traction',
    estimatedMinutes: 3,
    toolLink: '/community-groups',
    toolName: 'Community Groups',
    xpPoints: 20,
    steps: [
      { step: 'Open Community Groups', detail: 'Navigate from the sidebar.' },
      { step: 'Click "Discover Groups"', detail: 'AI searches for relevant professional groups in your area.' },
      { step: 'Save 3 groups', detail: 'Look for groups with active therapists, PCPs, or school counselors.' },
      { step: 'Join and introduce yourself', detail: 'Use the AI post composer for a warm, non-salesy introduction.' },
    ],
    whyItMatters: 'Online communities are where referral relationships start. A well-placed intro post can generate 5+ direct messages.',
  },

  // ADVANCED GROWTH
  {
    id: 'qw-respond-review',
    title: REVIEW_TASKS.review_respond.title,
    description: REVIEW_TASKS.review_respond.text,
    category: 'advanced-growth',
    estimatedMinutes: 2,
    toolLink: sproutChatHref(REVIEW_TASKS.review_respond.ask),
    toolName: 'a chat with Sprout',
    xpPoints: 15,
    steps: [
      { step: 'Open your Business Profile on Google', detail: 'Choose a review that has no reply yet.' },
      { step: 'Write a short, polite reply', detail: 'Never say or suggest that the person is your patient.' },
      { step: 'Read it once more', detail: 'Leave out anything about visits, care or treatment.' },
      { step: 'Post it on Google', detail: 'Everyone can read your reply.' },
    ],
    whyItMatters: REVIEW_TASKS.review_respond.why,
  },
  {
    id: 'qw-nps-survey',
    title: REVIEW_TASKS.review_signature.title,
    description: REVIEW_TASKS.review_signature.text,
    category: 'advanced-growth',
    estimatedMinutes: 2,
    toolLink: sproutChatHref(REVIEW_TASKS.review_signature.ask),
    toolName: 'a chat with Sprout',
    xpPoints: 20,
    steps: [
      { step: 'Open your Business Profile on Google', detail: 'Sign in with the Google account that manages your practice.' },
      { step: 'Copy your review link', detail: 'Google shows it where you can ask for reviews.' },
      { step: 'Open the signature settings of your email', detail: 'Most email programs have them under Settings.' },
      { step: 'Paste the link with one neutral line', detail: 'For example: "Leave a review on Google".' },
    ],
    whyItMatters: REVIEW_TASKS.review_signature.why,
  },
  {
    id: 'qw-greeting-card',
    title: 'Send a Thank-You Card to a Referral Partner',
    description: 'Create a professional greeting card that strengthens your referral relationships.',
    category: 'advanced-growth',
    estimatedMinutes: 3,
    toolLink: '/referrals',
    toolName: 'Card Creator',
    xpPoints: 25,
    steps: [
      { step: 'Open Referral Builder', detail: 'Go to the "Cards" tab.' },
      { step: 'Select a contact and card type', detail: 'Choose "Thank You" for a referral partner who sent you a patient.' },
      { step: 'Let AI write the message', detail: 'AI generates a warm, relationship-specific message.' },
      { step: 'Download the print-ready PDF', detail: '5×7" foldable card. Print at home or at a print shop.' },
    ],
    whyItMatters: 'Handwritten-style cards have 300%+ higher engagement than email. Physical touchpoints accelerate referral partner progression.',
  },
  {
    id: 'qw-market-intel',
    title: 'Run a Market Intelligence Scan',
    description: 'See how many competitors are in your area and find opportunity gaps.',
    category: 'advanced-growth',
    estimatedMinutes: 2,
    toolLink: '/market-intelligence',
    toolName: 'Market Intelligence',
    xpPoints: 20,
    steps: [
      { step: 'Open Market Intelligence', detail: 'Navigate from the sidebar.' },
      { step: 'Enter your practice ZIP code', detail: 'The tool scans Census data and Google Places.' },
      { step: 'Review your opportunity score', detail: 'High population + high income + low competitors = gold mine.' },
      { step: 'Check for gaps', detail: 'If no one near you specializes in ADHD or adolescents, that\'s your niche.' },
    ],
    whyItMatters: 'Understanding your local market helps you position your practice where the demand is highest.',
  },
  {
    id: 'qw-pt-headlines',
    title: 'Refresh Your PT Profile Headlines',
    description: 'Use AI to generate attention-grabbing Psychology Today headlines.',
    category: 'advanced-growth',
    estimatedMinutes: 2,
    toolLink: '/psych-today',
    toolName: 'PT Optimizer',
    xpPoints: 15,
    steps: [
      { step: 'Open PT Optimizer', detail: 'Navigate from the sidebar.' },
      { step: 'Go to the Headlines tab', detail: 'AI generates headlines based on your specialties.' },
      { step: 'Pick your favorite', detail: 'Look for headlines that address a patient pain point, not your credentials.' },
      { step: 'Update on Psychology Today', detail: 'Log in → Edit Profile → Statement header.' },
    ],
    whyItMatters: 'Your headline is the first thing patients see. "Feeling overwhelmed?" outperforms "Board-Certified PMHNP" every time.',
    proTip: 'Refresh your headline quarterly. PT\'s algorithm rewards profile activity.',
  },
];
