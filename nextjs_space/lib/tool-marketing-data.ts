import {
  Users, ThumbsUp, Star, MessageSquare, Sparkles, Globe, BarChart3, LayoutDashboard, Mail, Share2,
  type LucideIcon
} from 'lucide-react';

export interface ToolMarketingData {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  courseSlug: string;
  courseTitle: string;
  featureKey: string;
  appRoute: string;
  icon: LucideIcon;
  gradient: string;
  gradientFrom: string;
  gradientTo: string;
  accentColor: string;
  unlockMethod: 'course' | 'milestone';
  milestoneCourses?: number;
  highlights: { title: string; description: string }[];
  walkthrough: { step: number; title: string; description: string }[];
  faq: { q: string; a: string }[];
  socialProof: string;
}

export const TOOL_MARKETING: ToolMarketingData[] = [
  {
    slug: 'referral-builder',
    name: 'Referral Builder',
    tagline: 'Turn warm introductions into a steady patient pipeline',
    description: 'A lightweight CRM built specifically for clinical referral partnerships. Track every provider relationship, log touchpoints, and let AI suggest who to follow up with next — so you never let a warm connection go cold.',
    courseSlug: 'referral-relationships',
    courseTitle: 'Referral Relationships That Last',
    featureKey: 'referrals',
    appRoute: '/referrals',
    icon: Users,
    gradient: 'from-[#23864f] to-[#0a6e9a]',
    gradientFrom: '#23864f',
    gradientTo: '#0a6e9a',
    accentColor: '#23864f',
    unlockMethod: 'course',
    highlights: [
      { title: 'Visual Pipeline', description: 'See every referral partner organized by stage — from "To Contact" through "Actively Referring." Drag-and-drop to update status.' },
      { title: 'AI Follow-Up Coach', description: 'An AI assistant analyzes your pipeline and generates prioritized follow-up nudges with draft messages you can send immediately.' },
      { title: 'Smart Discovery', description: 'Enter your ZIP code and the tool finds nearby therapists, PCPs, and specialists who are likely referral partners — complete with outreach tips.' },
      { title: 'Activity Logging', description: 'Log every email, call, lunch, and drop-by. See your full relationship history at a glance so you never show up unprepared.' },
    ],
    walkthrough: [
      { step: 1, title: 'Add your first contact', description: 'Enter a local therapist or PCP — or use AI Discovery to find partners near you automatically.' },
      { step: 2, title: 'Track your outreach', description: 'Log each touchpoint — intro email, follow-up call, coffee meeting. The pipeline updates visually.' },
      { step: 3, title: 'Get AI nudges', description: 'The Follow-Up Coach tells you who needs attention and drafts the message for you.' },
    ],
    faq: [
      { q: 'How many contacts can I add?', a: 'The free plan includes up to 15 referral contacts. Pro gives you unlimited.' },
      { q: 'Does this replace my EHR\'s referral tracking?', a: 'This tracks the marketing side — the relationship-building before the referral happens. Your EHR handles the clinical referral itself.' },
    ],
    socialProof: 'PMHNPs using the Referral Builder average 4 new referral partnerships within their first month.',
  },
  {
    slug: 'review-booster',
    name: 'Review Booster',
    tagline: 'Get more reviews without awkward conversations',
    description: 'Generate HIPAA-compliant review request messages in 30 seconds. Choose from tested templates, customize the tone, and send via your preferred channel. Track which requests convert and build your online reputation systematically.',
    courseSlug: 'getting-reviews',
    courseTitle: 'Getting Reviews Without Being Awkward',
    featureKey: 'reviews',
    appRoute: '/reviews',
    icon: ThumbsUp,
    gradient: 'from-emerald-600 to-teal-600',
    gradientFrom: '#059669',
    gradientTo: '#23864f',
    accentColor: '#059669',
    unlockMethod: 'course',
    highlights: [
      { title: 'HIPAA-Safe Templates', description: 'Every request template is pre-screened for compliance. No accidental PHI disclosure, no ethics gray areas.' },
      { title: 'Google Review Link', description: 'Automatically generates your direct Google review link so patients land on your review form in one tap.' },
      { title: 'Multi-Channel Options', description: 'Generate requests formatted for text, email, or printed cards — depending on what feels natural for your practice.' },
      { title: 'Copy & Send', description: 'One-click copy to clipboard. Paste into your preferred messaging tool and send in seconds.' },
    ],
    walkthrough: [
      { step: 1, title: 'Connect your Google listing', description: 'Add your Google Place ID in settings so the tool generates your direct review link.' },
      { step: 2, title: 'Generate a request', description: 'Choose a template and tone. The tool creates a HIPAA-safe message ready to send.' },
      { step: 3, title: 'Send and track', description: 'Copy the message, send it your way, and watch your reviews grow.' },
    ],
    faq: [
      { q: 'Is asking for reviews HIPAA-compliant?', a: 'Asking for a review is fine — the tool ensures you never reference diagnoses, treatment, or even confirm someone is a patient.' },
      { q: 'What if I don\'t have a Google listing?', a: 'The course walks you through setting one up. The tool works best with Google, but the templates work for any platform.' },
    ],
    socialProof: 'Practices using the Review Booster see an average of 3 new Google reviews in their first 30 days.',
  },
  {
    slug: 'pt-optimizer',
    name: 'PT Optimizer',
    tagline: 'Data-driven Psychology Today profile and market strategy',
    description: 'Your Psychology Today profile is likely your #1 source of patient inquiries. The PT Optimizer V2 helps you choose listing areas using demand scores from CDC, Census, and HRSA data, analyze your real competition, track inquiry patterns over time, craft keyword-rich copy, and generate headlines that convert.',
    courseSlug: 'psychology-today',
    courseTitle: 'Psychology Today: Your Hidden Goldmine',
    featureKey: 'psych-today',
    appRoute: '/psych-today',
    icon: Star,
    gradient: 'from-amber-700 to-amber-800',
    gradientFrom: '#b45309',
    gradientTo: '#92400e',
    accentColor: '#92400e',
    unlockMethod: 'course',
    highlights: [
      { title: 'Demand Score Engine', description: 'See 6-signal demand scores for any ZIP code — mental distress, depression, private insurance, income, working-age adults, and HPSA shortage data.' },
      { title: 'Smart Listing Areas', description: 'Choose your 2 listing areas based on real demand data and area recommendations tailored to your specialties and insurance panels.' },
      { title: 'Competition Intel', description: 'Capture your filtered competition count — the providers who actually match your insurance and specialties — and track it over time.' },
      { title: 'Inquiry Pulse', description: 'Track monthly PT inquiries, see trends over time, and correlate changes with listing area decisions.' },
    ],
    walkthrough: [
      { step: 1, title: 'Set your office ZIP', description: 'Enter your office ZIP code to anchor your demand scores and get area recommendations.' },
      { step: 2, title: 'Review demand scores and recommendations', description: 'See which nearby areas have the highest demand and lowest competition for your practice.' },
      { step: 3, title: 'Capture your competition and track results', description: 'Use Competition Intel to find your real competitor count, then Inquiry Pulse to track what works.' },
    ],
    faq: [
      { q: 'Does this edit my PT profile directly?', a: 'No — it generates optimized copy, demand data, and recommendations. You apply them in your PT dashboard. This keeps you in full control.' },
      { q: 'What are listing areas?', a: 'PT gives you 3 listing areas — 1 automatic (your office) + 2 you choose. The PT Optimizer recommends areas based on demand scores and competition data from public federal sources.' },
      { q: 'Where does the data come from?', a: 'All data comes from free public federal APIs: CDC PLACES, Census ACS, HRSA, and NPPES. No scraping, no paid data sources.' },
    ],
    socialProof: 'The PT Optimizer V2 uses 6 data signals from CDC, Census, and HRSA to help you make evidence-based listing area decisions — not guesswork.'
  },
  {
    slug: 'community-groups',
    name: 'Community Groups',
    tagline: 'Find and engage with local professional communities',
    description: 'Discover Facebook groups, professional associations, and local meetups where your ideal referral partners and patients already gather. The tool uses AI to find relevant groups near you and suggests engagement strategies.',
    courseSlug: 'community-groups',
    courseTitle: 'Community Groups That Convert',
    featureKey: 'community-groups',
    appRoute: '/community-groups',
    icon: MessageSquare,
    gradient: 'from-orange-500 to-amber-500',
    gradientFrom: '#f97316',
    gradientTo: '#f59e0b',
    accentColor: '#f59e0b',
    unlockMethod: 'course',
    highlights: [
      { title: 'AI-Powered Discovery', description: 'Enter your location and the tool finds relevant local groups — therapist networks, parenting groups, wellness communities, and more.' },
      { title: 'Engagement Tracking', description: 'Track which groups you\'ve joined, when you last posted, and which ones are driving the most visibility.' },
      { title: 'Content Ideas', description: 'Get AI-generated post ideas that position you as a helpful expert without being salesy.' },
      { title: 'Search Suggestions', description: 'Smart search queries you can copy-paste into Facebook, LinkedIn, or Meetup to find groups manually.' },
    ],
    walkthrough: [
      { step: 1, title: 'Discover groups near you', description: 'The AI scans for relevant professional and community groups in your area.' },
      { step: 2, title: 'Join and track', description: 'Mark which groups you\'ve joined and keep notes on each one.' },
      { step: 3, title: 'Engage consistently', description: 'Use AI content ideas to post helpful content that builds your reputation.' },
    ],
    faq: [
      { q: 'What kind of groups does it find?', a: 'Therapist referral networks, local mental health professional groups, parent support groups, wellness communities — anything where your ideal patients or referral partners gather.' },
      { q: 'Does it post for me?', a: 'No — it suggests groups and gives you content ideas. You decide what to post and where. Authenticity matters more than automation.' },
    ],
    socialProof: 'PMHNPs using Community Groups discover an average of 12 relevant local groups they didn\'t know existed.',
  },
  {
    slug: 'bio-generator',
    name: 'AI Bio Generator',
    tagline: 'Professional bios that sound like you — not a template',
    description: 'Generate platform-optimized professional bios for Psychology Today, LinkedIn, Google, and your website. Choose your tone, focus area, and platform — the AI handles the rest, creating copy that\'s authentic to your voice and optimized for each platform\'s algorithm.',
    courseSlug: 'building-your-brand',
    courseTitle: 'Building a Brand That Attracts Patients',
    featureKey: 'bio-generator',
    appRoute: '/bio-generator',
    icon: Sparkles,
    gradient: 'from-pink-500 to-rose-500',
    gradientFrom: '#ec4899',
    gradientTo: '#f43f5e',
    accentColor: '#ec4899',
    unlockMethod: 'course',
    highlights: [
      { title: 'Platform-Specific', description: 'Each bio is optimized for its destination — PT character limits, LinkedIn SEO, Google local pack, or your website\'s tone.' },
      { title: 'Tone Control', description: 'Choose from warm, clinical, authoritative, or conversational tones. The AI adapts its writing style to match.' },
      { title: 'Keyword Optimization', description: 'Every bio includes relevant clinical keywords that help patients find you in search results.' },
      { title: 'One-Click Copy', description: 'Copy the finished bio to your clipboard with one click and paste it directly into any platform.' },
    ],
    walkthrough: [
      { step: 1, title: 'Set your preferences', description: 'Choose the target platform, tone, and what you want to emphasize (specialties, approach, credentials).' },
      { step: 2, title: 'Generate', description: 'The AI creates a custom bio based on your practice profile — complete with a headline, body, and keywords.' },
      { step: 3, title: 'Copy and use', description: 'Review, tweak if needed, and copy to your platform of choice.' },
    ],
    faq: [
      { q: 'Will it sound generic?', a: 'No. The AI pulls from your specific practice profile — specialties, approach, credentials, and location — to create something uniquely yours.' },
      { q: 'How many bios can I generate?', a: 'Free plan: 3 per month. Pro plan: unlimited.' },
    ],
    socialProof: 'PMHNPs who update their bios with the AI generator see an average 25% increase in profile inquiries.',
  },
  {
    slug: 'website-builder',
    name: 'Website Builder',
    tagline: 'A professional practice website — without hiring anyone',
    description: 'Build a one-page practice website with clinician-tested templates and AI content assistance. No coding, no design skills, no expensive agencies. Just answer a few questions about your practice and publish.',
    courseSlug: 'practice-website',
    courseTitle: 'Your Practice Website: What Matters',
    featureKey: 'website-builder',
    appRoute: '/my-website',
    icon: Globe,
    gradient: 'from-cyan-600 to-blue-600',
    gradientFrom: '#0891b2',
    gradientTo: '#2563eb',
    accentColor: '#0891b2',
    unlockMethod: 'course',
    highlights: [
      { title: 'AI Content Generation', description: 'One click generates SEO-optimized, patient-focused content for your entire site based on your practice profile.' },
      { title: 'Professional Templates', description: 'Clinician-tested layouts that include everything patients look for: about, services, booking, and contact sections.' },
      { title: 'Custom Branding', description: 'Choose your colors, fonts, and tone. The site matches your practice\'s personality, not a generic template.' },
      { title: 'Booking Integration', description: 'Add your booking link and make it dead-simple for patients to schedule their first appointment.' },
    ],
    walkthrough: [
      { step: 1, title: 'Fill in your practice info', description: 'Your practice name, specialties, and approach — the AI uses this to generate content.' },
      { step: 2, title: 'Customize design', description: 'Pick colors, a theme, and adjust the layout to match your brand.' },
      { step: 3, title: 'Publish', description: 'Hit publish and your practice website goes live with a shareable URL.' },
    ],
    faq: [
      { q: 'Can I use my own domain?', a: 'Currently the site publishes to a shareable URL. Custom domain support is planned for a future update.' },
      { q: 'What if I already have a website?', a: 'Many PMHNPs use this as a secondary landing page or as a quick-start before investing in a full custom site.' },
    ],
    socialProof: 'PMHNPs who publish a practice website see their first patient inquiry from it within an average of 10 days.',
  },
  {
    slug: 'analytics',
    name: 'Analytics Dashboard',
    tagline: 'See what\'s working — without spreadsheets',
    description: 'A visual marketing performance tracker that shows your activity trends, referral pipeline health, and growth metrics in one place. No CSV exports, no complicated dashboards — just the numbers that matter for a growing PMHNP practice.',
    courseSlug: 'analytics-for-clinicians',
    courseTitle: 'Analytics for Clinicians',
    featureKey: 'analytics',
    appRoute: '/analytics',
    icon: BarChart3,
    gradient: 'from-indigo-600 to-blue-600',
    gradientFrom: '#4f46e5',
    gradientTo: '#2563eb',
    accentColor: '#4f46e5',
    unlockMethod: 'course',
    highlights: [
      { title: '30-Day Activity Chart', description: 'See your daily marketing actions plotted over the last month. Spot trends, celebrate streaks, and identify slow weeks.' },
      { title: 'Pipeline Health', description: 'Visual breakdown of your referral contacts by stage — see where your pipeline is strong and where it needs attention.' },
      { title: 'Points & Streaks', description: 'Track your total marketing points and daily streak. Gamification that keeps you accountable without being annoying.' },
      { title: 'Lead Source Tracking', description: 'See where your leads are coming from — referrals, PT, Google, community groups — so you know what\'s working.' },
    ],
    walkthrough: [
      { step: 1, title: 'Complete your daily moves', description: 'Every action you take in the app gets logged automatically.' },
      { step: 2, title: 'Check your dashboard', description: 'Visit Analytics to see your activity chart, pipeline breakdown, and growth trends.' },
      { step: 3, title: 'Adjust your strategy', description: 'If referrals are stalling, focus there. If reviews are climbing, keep pushing. Data-driven decisions.' },
    ],
    faq: [
      { q: 'How far back does it track?', a: 'The activity chart shows the last 30 days. Your total points and streak are tracked from day one.' },
      { q: 'Do I need to manually log anything?', a: 'Most actions are logged automatically when you use the tools. Daily Moves completion is tracked by checking off tasks.' },
    ],
    socialProof: 'PMHNPs who check their analytics weekly are 2x more likely to maintain their daily marketing habit.',
  },
  {
    slug: 'daily-moves',
    name: 'Daily Moves',
    tagline: 'Your 15-minute daily marketing routine',
    description: 'A personalized daily action plan that tells you exactly what to do in 15 minutes to grow your practice. No decision fatigue, no guessing. Just open, do your moves, and watch referrals grow over time.',
    courseSlug: '',
    courseTitle: '',
    featureKey: 'dashboard',
    appRoute: '/dashboard',
    icon: LayoutDashboard,
    gradient: 'from-[#23864f] to-[#1c6d41]',
    gradientFrom: '#23864f',
    gradientTo: '#1c6d41',
    accentColor: '#23864f',
    unlockMethod: 'milestone',
    milestoneCourses: 2,
    highlights: [
      { title: 'Personalized Actions', description: 'Each day\'s moves are tailored to your practice profile, plan, and where you are in your growth journey.' },
      { title: 'Streak Tracking', description: 'Build a daily streak and earn points. Miss a day? No guilt — just pick back up tomorrow.' },
      { title: 'Deep-Linked Tasks', description: 'Each move links directly to the right tool. "Send a follow-up to Dr. Smith" takes you straight to that contact.' },
      { title: 'Progress Dashboard', description: 'See your streak, points, and which tools you\'re using most — all in one command center.' },
    ],
    walkthrough: [
      { step: 1, title: 'Complete 2 academy courses', description: 'Daily Moves unlocks once you\'ve finished any 2 courses — you need the strategy foundation first.' },
      { step: 2, title: 'Open your daily moves', description: 'Each morning, check your personalized action list. 3–5 bite-sized marketing tasks.' },
      { step: 3, title: 'Check them off', description: 'Complete each move, earn points, build your streak. 15 minutes and you\'re done for the day.' },
    ],
    faq: [
      { q: 'Why do I need 2 courses first?', a: 'Daily Moves references strategies from the courses. Without the foundation, the tasks won\'t make sense and you\'ll feel lost. Education first, tools second.' },
      { q: 'What if I can\'t do all the moves today?', a: 'Do what you can. Even 1 move is better than 0. The system adapts — it won\'t penalize you for a busy day.' },
    ],
    socialProof: 'PMHNPs who complete their Daily Moves for 14+ consecutive days report a measurable increase in new patient inquiries.',
  },
  {
    slug: 'card-creator',
    name: 'Handwritten Card Studio',
    tagline: 'Send real handwritten cards that get opened 99% of the time — 37× more effective than email',
    description: 'The only NP marketing tool that lets you send actual handwritten cards through the mail. Choose Premium cards written with real pen and ink by robotic technology, or Smart cards using a hyper-realistic handwriting engine — both indistinguishable from hand-written. AI writes your message, you pick the style, enter the address, and we mail it. Or download a print-ready PDF for free. Handwritten mail gets a 99% open rate and 8-20% response rate versus email\'s 0.12%.',
    courseSlug: 'referral-relationships',
    courseTitle: 'Referral Relationships That Last',
    featureKey: 'cards',
    appRoute: '/referrals',
    icon: Mail,
    gradient: 'from-rose-600 to-pink-500',
    gradientFrom: '#e11d48',
    gradientTo: '#ec4899',
    accentColor: '#e11d48',
    unlockMethod: 'course',
    highlights: [
      { title: 'Premium Handwritten (Real Pen & Ink)', description: 'Robotic technology writes your card with a real pen on premium card stock. Mailed in 1 business day via Handwrite.io. Truly indistinguishable from hand-written.' },
      { title: 'Smart Handwritten (Hyper-Realistic)', description: 'AI handwriting engine creates beautifully realistic notes at scale via Thanks.io. Perfect for holiday campaigns and volume outreach to your referral network.' },
      { title: 'AI-Written Messages', description: 'Click "AI Write for Me" and get a personalized message based on the recipient\'s name, specialty, and your relationship. Edit freely before sending.' },
      { title: 'Free PDF Download', description: 'Not ready for mailed cards? Download a foldable 5×7" print-ready PDF in four color palettes. Print on cardstock and hand-deliver.' },
      { title: '99% Open Rate', description: 'Handwritten mail is opened 99% of the time. The average American receives only 4-10 handwritten pieces per year — yours will stand out.' },
      { title: 'Order Tracking Dashboard', description: 'Track every card from processing to delivery. View your order history, manage credits, and monitor your handwritten outreach campaign.' },
    ],
    walkthrough: [
      { step: 1, title: 'Choose your card type & recipient', description: 'Pick from five occasions — thank-you, introduction, holiday, congratulations, or thinking-of-you. Select a contact or enter a custom recipient.' },
      { step: 2, title: 'Write or generate your message', description: 'Type your own message or let AI write one based on the recipient\'s details. Edit until it sounds authentically you.' },
      { step: 3, title: 'Choose delivery method', description: 'Send a Premium handwritten card (real pen & ink), a Smart handwritten card (hyper-realistic), or download a free PDF to print at home.' },
      { step: 4, title: 'Customize & send', description: 'Pick a handwriting style and stationery, enter the mailing address, and confirm. Your card ships within 1-3 business days.' },
    ],
    faq: [
      { q: 'What\'s the difference between Premium and Smart?', a: 'Premium cards are written with a real robotic pen using real ink on premium card stock (via Handwrite.io). Smart cards use an AI handwriting engine that creates hyper-realistic handwriting at a lower cost (via Thanks.io). Both are designed to look personally hand-written.' },
      { q: 'How much do handwritten cards cost?', a: 'Premium cards start at $5.99/card and Smart cards start at $2.49/card. Volume discounts are available. You can also download PDF cards for free to print at home.' },
      { q: 'How does this fit into my referral strategy?', a: 'Handwritten cards are one of the most powerful touches in the Growth Academy framework. They get a 99% open rate versus 21% for email, with response rates 37× higher. They move contacts from "warm" to "actively referring" faster than any digital outreach.' },
      { q: 'Can I track my card orders?', a: 'Yes! The Card Orders dashboard shows every card\'s status — from processing through written, mailed, and delivered. You can also manage your credit balance and purchase history.' },
    ],
    socialProof: 'Handwritten notes achieve a 99% open rate and 8-20% response rate. Healthcare direct mail maintains a 4.09% response rate — 37× higher than email marketing.',
  },
  {
    slug: 'social-content-studio',
    name: 'Social Content Studio',
    tagline: 'AI-powered social posts that position you as the local expert',
    description: 'Generate HIPAA-compliant, platform-optimized social media posts for LinkedIn, Facebook, Instagram, and X. Choose from 7 content categories designed specifically for PMHNPs, add your personal topic, and get ready-to-post content in seconds.',
    courseSlug: 'building-your-brand',
    courseTitle: 'Building a Brand That Attracts Patients',
    featureKey: 'social-content',
    appRoute: '/social-content',
    icon: Share2,
    gradient: 'from-violet-500 to-fuchsia-500',
    gradientFrom: '#4bb27a',
    gradientTo: '#23864f',
    accentColor: '#4bb27a',
    unlockMethod: 'course',
    highlights: [
      { title: 'Four Platforms', description: 'Generate content optimized for LinkedIn, Facebook, Instagram, and X — each with the right tone, length, and hashtag strategy for that platform.' },
      { title: 'Seven Content Categories', description: 'Educational tips, myth busting, behind-the-scenes, seasonal content, patient journey stories, community spotlight, and professional growth.' },
      { title: 'HIPAA-Safe by Design', description: 'Every generated post avoids PHI, uses de-identified scenarios, and includes appropriate disclaimers — so you can post with confidence.' },
      { title: 'Edit & Copy Workflow', description: 'Inline editing, one-click copy, and platform-specific posting tips make it easy to go from generation to published post in under a minute.' },
    ],
    walkthrough: [
      { step: 1, title: 'Pick your platform', description: 'Select LinkedIn, Facebook, Instagram, or X. Each platform has unique character limits, tone guidance, and hashtag strategies.' },
      { step: 2, title: 'Choose a category & topic', description: 'Select from 7 PMHNP content categories, then add your specific angle — like "seasonal affective disorder tips" or "what to expect at your first appointment."' },
      { step: 3, title: 'Generate, edit & post', description: 'AI creates a platform-optimized post. Edit inline to match your voice, copy to clipboard, and use the posting tips for best results.' },
    ],
    faq: [
      { q: 'Is the content HIPAA-compliant?', a: 'Yes. The AI is specifically instructed to avoid PHI, use only de-identified composite scenarios, and include appropriate disclaimers. Always review before posting.' },
      { q: 'Can I edit the generated content?', a: 'Absolutely. Use the inline editor to adjust tone, add personal anecdotes, or refine the message. The AI gives you a strong starting point — your voice makes it authentic.' },
      { q: 'How often should I post?', a: 'Consistency beats frequency. Aim for 2-3 posts per week across your primary platforms. The Content Studio makes it easy to batch-create a week of content in one session.' },
    ],
    socialProof: 'PMHNPs who post educational content on social media 2-3 times per week report increased patient inquiries and stronger community recognition as local experts.',
  },
];

export function getToolBySlug(slug: string): ToolMarketingData | undefined {
  return TOOL_MARKETING.find(t => t.slug === slug);
}

export function getToolByCourseSlug(courseSlug: string): ToolMarketingData | undefined {
  return TOOL_MARKETING.find(t => t.courseSlug === courseSlug);
}

export function getToolByFeatureKey(featureKey: string): ToolMarketingData | undefined {
  return TOOL_MARKETING.find(t => t.featureKey === featureKey);
}

export function getToolByAppRoute(appRoute: string): ToolMarketingData | undefined {
  return TOOL_MARKETING.find(t => t.appRoute === appRoute);
}