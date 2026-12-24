import { Users, ThumbsUp, Star, MessageSquare, Sparkles, Globe, BarChart3, type LucideIcon } from 'lucide-react';

export interface CourseLessonPreview {
  title: string;
  teaser: string;
  duration: string;
}

export interface CourseTestimonial {
  quote: string;
  name: string;
  role: string;
  result: string;
}

export interface CourseMarketingData {
  slug: string;
  title: string;
  subtitle: string;
  heroHook: string;
  bigStat: string;
  bigStatLabel: string;
  icon: LucideIcon;
  gradient: string;
  accentColor: string;
  lightBg: string;
  lightText: string;
  duration: string;
  lessonCount: number;
  unlocks: string;
  unlockDescription: string;
  targetAudience: string;
  painPoints: string[];
  whatYouLearn: string[];
  lessons: CourseLessonPreview[];
  testimonial: CourseTestimonial;
  proofStats: { value: string; label: string }[];
  faq: { q: string; a: string }[];
}

export const COURSE_MARKETING: CourseMarketingData[] = [
  {
    slug: 'referral-relationships',
    title: 'Referral Relationships That Last',
    subtitle: 'The Seven Touches Method',
    heroHook: 'One therapist who trusts you = 2\u20134 new patients a month. Learn the exact outreach system that turns cold contacts into consistent referral sources \u2014 without feeling salesy.',
    bigStat: '73%',
    bigStatLabel: 'of new psychiatric patients come from provider referrals',
    icon: Users,
    gradient: 'from-blue-600 to-blue-700',
    accentColor: '#2563eb',
    lightBg: 'bg-blue-50',
    lightText: 'text-blue-700',
    duration: '25 min',
    lessonCount: 5,
    unlocks: 'Referral Builder',
    unlockDescription: 'A CRM designed for clinical referral partnerships \u2014 track every touch, every response, every patient sent your way.',
    targetAudience: 'PMHNPs who want a reliable patient pipeline beyond directory listings',
    painPoints: [
      'You\'re relying on Psychology Today and hoping for the best',
      'You sent a few emails to therapists and never heard back',
      'You don\'t know what to say without sounding like a salesperson',
      'Your pipeline feels random \u2014 feast one month, famine the next',
    ],
    whatYouLearn: [
      'Why provider referrals outperform every other growth channel (and the data behind it)',
      'The 6 provider types most likely to refer to you \u2014 and how to find them',
      'The Seven Touches method that turns strangers into referral partners',
      'Word-for-word scripts for intro emails, drop-bys, and follow-ups',
      'The 5 mistakes that kill referral relationships before they start',
    ],
    lessons: [
      { title: 'Why Referrals Are Your #1 Growth Channel', teaser: 'The data that proves referrals beat directories, ads, and social media combined.', duration: '5 min' },
      { title: 'Who to Target \u2014 Your Ideal Referral Partners', teaser: 'The 6 provider types whose patients need you most (and how to find them locally).', duration: '5 min' },
      { title: 'The Seven Touches Method', teaser: 'The step-by-step outreach cadence that builds trust and turns cold contacts warm.', duration: '6 min' },
      { title: 'What to Say \u2014 Scripts That Actually Work', teaser: 'Copy-paste emails, drop-by scripts, and follow-up templates proven in the field.', duration: '5 min' },
      { title: 'Common Mistakes That Kill Referral Relationships', teaser: 'Five avoidable errors (and what 82% of PMHNPs do wrong in the first 2 weeks).', duration: '4 min' },
    ],
    testimonial: {
      quote: 'I went from 3 patients to a full caseload in under 4 months. The Seven Touches method gave me a system instead of just hope.',
      name: 'Dr. Amara J., PMHNP-BC',
      role: 'Solo Practice Owner \u2014 Dallas, TX',
      result: 'Full caseload in 4 months',
    },
    proofStats: [
      { value: '847', label: 'PMHNPs completed' },
      { value: '2\u20134', label: 'patients/mo per partner' },
      { value: '5', label: 'relationships to fill a practice' },
    ],
    faq: [
      { q: 'Do I need marketing experience?', a: 'None. This course is designed for clinicians, not marketers. Every concept is explained in plain language with real PMHNP scenarios.' },
      { q: 'How long until I see results?', a: 'Most PMHNPs see their first referral within 2\u20134 weeks of starting outreach. A full pipeline typically develops within 60\u201390 days.' },
      { q: 'What tool do I unlock?', a: 'The Referral Builder \u2014 a purpose-built CRM for tracking referral partners, scheduling follow-ups, and monitoring which relationships are producing results.' },
    ],
  },
  {
    slug: 'getting-reviews',
    title: 'Getting Reviews That Convert',
    subtitle: 'The Ethical Ask Framework',
    heroHook: 'Patients trust online reviews as much as personal referrals. Learn the HIPAA-safe, zero-awkward system that turns happy patients into your best marketing asset.',
    bigStat: '4.8\u2605',
    bigStatLabel: 'average rating needed to rank in the top 3 locally',
    icon: ThumbsUp,
    gradient: 'from-emerald-600 to-emerald-700',
    accentColor: '#059669',
    lightBg: 'bg-emerald-50',
    lightText: 'text-emerald-700',
    duration: '20 min',
    lessonCount: 4,
    unlocks: 'Review Booster',
    unlockDescription: 'Generate HIPAA-safe review request messages, track response rates, and monitor your online reputation in one place.',
    targetAudience: 'PMHNPs who want more (and better) online reviews without compromising ethics',
    painPoints: [
      'You have great patient outcomes but only 2\u20133 reviews online',
      'Asking for reviews feels awkward and unprofessional',
      'You\'re not sure what\'s HIPAA-safe when it comes to reviews',
      'Competitors with more reviews are outranking you on Google',
    ],
    whatYouLearn: [
      'Why reviews are the #1 trust signal for new patients searching online',
      'The HIPAA-safe review request framework that protects you and your patients',
      'Exactly when and how to ask \u2014 timing scripts that double your response rate',
      'How to respond to both positive and negative reviews professionally',
    ],
    lessons: [
      { title: 'Why Reviews Matter More Than You Think', teaser: '91% of patients read reviews before choosing a provider. Here\'s what they\'re actually looking for.', duration: '5 min' },
      { title: 'HIPAA-Safe Review Requests', teaser: 'The exact boundaries and safe methods for requesting reviews without risking compliance.', duration: '5 min' },
      { title: 'Timing, Scripting & Follow-Up', teaser: 'When to ask, what to say, and the follow-up cadence that doubles response rates.', duration: '5 min' },
      { title: 'Responding to Reviews \u2014 Good and Bad', teaser: 'Templates for every scenario, from glowing 5-stars to difficult 1-stars.', duration: '5 min' },
    ],
    testimonial: {
      quote: 'I went from 4 Google reviews to 28 in three months. The timing scripts were a game-changer \u2014 I stopped overthinking it.',
      name: 'Jessica P., PMHNP',
      role: 'Group Practice \u2014 Nashville, TN',
      result: '4 to 28 reviews in 3 months',
    },
    proofStats: [
      { value: '5', label: 'review scripts included' },
      { value: '91%', label: 'of patients check reviews' },
      { value: '2x', label: 'response rate with timing' },
    ],
    faq: [
      { q: 'Is it HIPAA-compliant to ask for reviews?', a: 'Yes \u2014 when done correctly. This course teaches you the exact boundaries: what you can say, what you can\'t, and how to make the ask safely.' },
      { q: 'What if I get a negative review?', a: 'The course includes a full lesson on responding to negative reviews professionally. Most negative reviews can actually build trust when handled well.' },
      { q: 'What tool do I unlock?', a: 'The Review Booster \u2014 generates HIPAA-safe review request messages and helps you track your online reputation across platforms.' },
    ],
  },
  {
    slug: 'psychology-today',
    title: 'Psychology Today Mastery',
    subtitle: 'Data-Driven Profile & Market Strategy',
    heroHook: 'Most Psychology Today profiles are invisible. Yours won\'t be. Master the algorithm, write bios that convert, choose listing areas with real demand data, and track what actually works.',
    bigStat: '6',
    bigStatLabel: 'data signals powering your listing area decisions',
    icon: Star,
    gradient: 'from-amber-700 to-amber-800',
    accentColor: '#92400e',
    lightBg: 'bg-amber-50',
    lightText: 'text-amber-700',
    duration: '35 min',
    lessonCount: 7,
    unlocks: 'PT Optimizer',
    unlockDescription: 'AI-powered profile builder, data-driven listing area strategy with demand scores from CDC, Census & HRSA data, competition intelligence, inquiry tracking, and headline generators.',
    targetAudience: 'PMHNPs who rely on Psychology Today for patient acquisition',
    painPoints: [
      'Your profile sounds like every other provider\'s',
      'You\'re not sure what patients are actually searching for',
      'Your phone isn\'t ringing even though you\'re listed',
      'You pick listing areas by guesswork instead of data',
      'You have no idea how many competitors actually match your insurance and specialties',
    ],
    whatYouLearn: [
      'How Psychology Today\'s search algorithm actually works (and what ranks you higher)',
      'The headline formula that stops scrollers and gets clicks',
      'How to write the three narrative boxes that convert browsers to callers',
      'How to choose listing areas using demand scores from CDC, Census, and HRSA data',
      'Why your real competition is a fraction of the total provider count \u2014 and how to find your number',
      'How to track inquiry patterns and correlate them with listing area changes',
      'Photo and profile optimization techniques that build instant trust',
    ],
    lessons: [
      { title: 'How Psychology Today Search Actually Works', teaser: 'The ranking factors most providers don\'t know about \u2014 and how to use them.', duration: '4 min' },
      { title: 'The Headline Formula That Gets Clicks', teaser: 'Why "Licensed PMHNP" loses to emotionally resonant alternatives every time.', duration: '4 min' },
      { title: 'Writing Your Three Narrative Boxes', teaser: 'The exact structure for About Me, Specialties, and Treatment Approach that converts.', duration: '5 min' },
      { title: 'Data-Driven Listing Area Strategy', teaser: 'Use 6 demand signals from CDC, Census, and HRSA to choose the ZIP codes where patients will seek AND pay for your care.', duration: '6 min' },
      { title: 'Understanding Your Real Competition', teaser: 'Why 400 total providers \u2260 your competition \u2014 and how to find the filtered number that actually matters.', duration: '5 min' },
      { title: 'Tracking Your Results with Inquiry Pulse', teaser: 'Stop guessing. Start tracking monthly inquiry patterns and correlating them with your listing area changes.', duration: '4 min' },
      { title: 'Photo & Profile Optimization', teaser: 'The visual elements that build trust before patients read a single word.', duration: '4 min' },
    ],
    testimonial: {
      quote: 'The profile framework changed how I think about my PT listing. Understanding my real competition number was an eye-opener \u2014 I realized I had far fewer direct competitors than I thought.',
      name: 'PMHNP, Telehealth Practice',
      role: 'Psychology Today Mastery Graduate',
      result: 'More strategic listing area decisions',
    },
    proofStats: [
      { value: '6', label: 'demand signals analyzed' },
      { value: '7', label: 'lessons with quizzes' },
      { value: '35 min', label: 'to complete' },
    ],
    faq: [
      { q: 'Does this work for telehealth providers?', a: 'Absolutely. The listing area strategy works for all providers. The demand data helps you identify high-opportunity areas whether you see patients in-person, via telehealth, or both.' },
      { q: 'How often should I update my profile?', a: 'Review your listing areas every 30 days (the default cadence). Use Inquiry Pulse to track results and adjust based on actual data.' },
      { q: 'What tool do I unlock?', a: 'The PT Optimizer \u2014 an AI-powered profile builder with demand scores, competition intelligence, inquiry tracking, area recommendations, and headline generators.' },
      { q: 'Where does the demand data come from?', a: 'All data comes from free public federal APIs: CDC PLACES (mental distress and depression rates), Census ACS (income, insurance, demographics), HRSA (shortage area designations), and NPPES (provider counts).' },
    ],
  },
  {
    slug: 'community-groups',
    title: 'Community Groups Strategy',
    subtitle: 'Finding Your Local Network',
    heroHook: 'Your ideal referral partners are already meeting weekly in local groups \u2014 NAMI chapters, therapist meetups, provider lunches. Here\'s how to find them and show up as the go-to prescriber.',
    bigStat: '12+',
    bigStatLabel: 'local groups most PMHNPs don\'t know exist',
    icon: MessageSquare,
    gradient: 'from-violet-600 to-violet-700',
    accentColor: '#23864f',
    lightBg: 'bg-violet-50',
    lightText: 'text-violet-700',
    duration: '20 min',
    lessonCount: 4,
    unlocks: 'Community Groups Tool',
    unlockDescription: 'AI-powered local group discovery that finds relevant professional and community groups near your practice.',
    targetAudience: 'PMHNPs looking to build a local professional presence and referral network',
    painPoints: [
      'You don\'t know what groups exist in your area',
      'You\'ve attended events but felt awkward and left without connections',
      'You\'re not sure how to introduce yourself without being spammy',
      'You haven\'t tracked which community efforts actually produce patients',
    ],
    whatYouLearn: [
      'The types of local groups that generate real referral partnerships',
      'How to introduce yourself at events without sounding salesy',
      'Content strategies that position you as the local expert',
      'How to measure which groups are actually driving results',
    ],
    lessons: [
      { title: 'Which Groups Actually Matter', teaser: 'NAMI chapters, therapist meetups, FB groups, BNI \u2014 which ones are worth your time.', duration: '5 min' },
      { title: 'How to Introduce Yourself Without Being Spammy', teaser: 'The 30-second intro formula that opens doors instead of closing them.', duration: '5 min' },
      { title: 'Content That Positions You as the Expert', teaser: 'What to post, share, and present that builds authority naturally.', duration: '5 min' },
      { title: 'Tracking What Works', teaser: 'Simple metrics to know which groups are actually driving referrals.', duration: '5 min' },
    ],
    testimonial: {
      quote: 'I found a local therapist networking lunch I never knew existed. Three months later, half my new patients come from connections I made there.',
      name: 'Dr. Keisha M., PMHNP',
      role: 'Private Practice \u2014 Charlotte, NC',
      result: '50% of new patients from one group',
    },
    proofStats: [
      { value: '531', label: 'PMHNPs completed' },
      { value: '12+', label: 'groups you\'re probably missing' },
      { value: '3 mo', label: 'to build a local network' },
    ],
    faq: [
      { q: 'I\'m introverted \u2014 will this work for me?', a: 'Yes. The course teaches low-pressure approaches like online groups and content-based positioning that don\'t require being the loudest person in the room.' },
      { q: 'What if there aren\'t many groups in my area?', a: 'The Community Groups Tool uses AI to discover groups you might not find with a simple Google search \u2014 including online communities serving your area.' },
      { q: 'What tool do I unlock?', a: 'The Community Groups Tool \u2014 AI-powered discovery that finds NAMI chapters, therapist meetups, professional networking groups, and online communities near you.' },
    ],
  },
  {
    slug: 'building-your-brand',
    title: 'Building Your Professional Brand',
    subtitle: 'Stand Out in Your Market',
    heroHook: 'You\'re not a commodity. Position yourself as THE psychiatric provider in your market with a clear, authentic professional identity that attracts the right patients and referral partners.',
    bigStat: '3x',
    bigStatLabel: 'more referrals with a clear professional brand',
    icon: Sparkles,
    gradient: 'from-pink-600 to-pink-700',
    accentColor: '#db2777',
    lightBg: 'bg-pink-50',
    lightText: 'text-pink-700',
    duration: '25 min',
    lessonCount: 4,
    unlocks: 'AI Bio Generator',
    unlockDescription: 'Generate platform-optimized professional bios for Psychology Today, LinkedIn, Google, and your website \u2014 in your authentic voice.',
    targetAudience: 'PMHNPs who want to differentiate themselves and attract ideal patients',
    painPoints: [
      'Your bios read like a resume instead of a connection point',
      'You sound exactly like every other psychiatric provider online',
      'You\'re not sure what your \"niche\" is or if you need one',
      'Referral partners can\'t clearly describe what makes you different',
    ],
    whatYouLearn: [
      'What \"brand\" actually means for a solo PMHNP (it\'s simpler than you think)',
      'How to choose a niche positioning that attracts patients without limiting you',
      'Building a consistent voice across all your platforms',
      'Avoiding the \"clinical robot\" trap that makes providers sound interchangeable',
    ],
    lessons: [
      { title: 'What \"Brand\" Actually Means for a Solo PMHNP', teaser: 'Forget corporate branding. This is about clarity, consistency, and connection.', duration: '6 min' },
      { title: 'Choosing Your Niche Positioning', teaser: 'How to be specific enough to attract, broad enough to sustain a practice.', duration: '7 min' },
      { title: 'Consistent Voice Across Platforms', teaser: 'Making your website, PT profile, Google listing, and social media sound like the same person.', duration: '6 min' },
      { title: 'Avoiding the \"Clinical Robot\" Trap', teaser: 'Why warmth and specificity beat credentials and jargon every time.', duration: '6 min' },
    ],
    testimonial: {
      quote: 'I repositioned from \"general psychiatry\" to \"ADHD specialist for professional women.\" Referrals tripled because therapists finally knew exactly who to send me.',
      name: 'Dr. Priya S., PMHNP-BC',
      role: 'Niche Practice \u2014 Austin, TX',
      result: '3x referrals after repositioning',
    },
    proofStats: [
      { value: '489', label: 'PMHNPs completed' },
      { value: '3x', label: 'more referrals with clarity' },
      { value: '25 min', label: 'to find your positioning' },
    ],
    faq: [
      { q: 'Do I have to pick a narrow niche?', a: 'No. The course teaches positioning \u2014 which can be broad (\"anxiety and depression in adults\") or narrow (\"ADHD in executive women\"). The key is being specific enough to be memorable.' },
      { q: 'I\'m not creative \u2014 can I still build a brand?', a: 'Absolutely. Your brand is your clinical personality expressed clearly. The AI Bio Generator does the creative heavy lifting for you.' },
      { q: 'What tool do I unlock?', a: 'The AI Bio Generator \u2014 creates platform-optimized bios for PT, LinkedIn, Google, and your website in your authentic clinical voice.' },
    ],
  },
  {
    slug: 'practice-website',
    title: 'Your Practice Website Blueprint',
    subtitle: '5 Pages That Convert',
    heroHook: 'No design skills needed. No expensive agencies. Just the 5 essential pages that turn website visitors into booked patients \u2014 built with clinical credibility in mind.',
    bigStat: '5',
    bigStatLabel: 'essential pages that do the work of 50',
    icon: Globe,
    gradient: 'from-cyan-600 to-cyan-700',
    accentColor: '#0891b2',
    lightBg: 'bg-cyan-50',
    lightText: 'text-cyan-700',
    duration: '25 min',
    lessonCount: 5,
    unlocks: 'Website Builder',
    unlockDescription: 'A guided one-page practice site builder with clinician-tested templates and AI content assistance.',
    targetAudience: 'PMHNPs who need a professional web presence but don\'t know where to start',
    painPoints: [
      'You don\'t have a website \u2014 or yours looks like it was built in 2010',
      'Patients can\'t find you when they Google your name',
      'Your booking process has too many steps and loses patients',
      'You\'ve been quoted $3k+ for a basic provider website',
    ],
    whatYouLearn: [
      'What patients look for in the first 3 seconds on your website',
      'NAP consistency and local SEO basics that get you found on Google',
      'Reducing booking friction \u2014 every extra click costs you patients',
      'Content that converts visitors into booked appointments',
      'Mobile optimization and speed basics (most patients browse on phones)',
    ],
    lessons: [
      { title: 'What Patients Look For in 3 Seconds', teaser: 'The above-the-fold content that determines whether they stay or bounce.', duration: '5 min' },
      { title: 'NAP Consistency & Local SEO Basics', teaser: 'The surprisingly simple steps that get your practice showing up on Google Maps.', duration: '5 min' },
      { title: 'Your Booking Flow: Reducing Friction', teaser: 'Every extra click between \"I want to book\" and \"appointment confirmed\" costs you patients.', duration: '5 min' },
      { title: 'Content That Converts Visitors to Patients', teaser: 'What to write, what to skip, and the call-to-action formula that works.', duration: '5 min' },
      { title: 'Mobile, Speed & Technical Basics', teaser: '70% of patients will visit your site on a phone. Here\'s how to be ready.', duration: '5 min' },
    ],
    testimonial: {
      quote: 'I built my practice site in an afternoon using the Website Builder. Within a month, I was getting 3\u20134 booking requests per week directly from Google.',
      name: 'Marcus D., PMHNP',
      role: 'New Practice \u2014 Denver, CO',
      result: '3\u20134 bookings/week from Google',
    },
    proofStats: [
      { value: '562', label: 'PMHNPs completed' },
      { value: '70%', label: 'of patients browse on mobile' },
      { value: '3 sec', label: 'to capture attention' },
    ],
    faq: [
      { q: 'Do I need to know how to code?', a: 'Not at all. The Website Builder tool walks you through every section with templates and AI-generated content suggestions.' },
      { q: 'I already have a website \u2014 is this still useful?', a: 'Yes. The course teaches principles that apply to any website. You can use the insights to audit and improve your existing site.' },
      { q: 'What tool do I unlock?', a: 'The Website Builder \u2014 a guided one-page practice site builder with clinician-tested templates and AI content assistance.' },
    ],
  },
  {
    slug: 'analytics-for-clinicians',
    title: 'Analytics for Clinicians',
    subtitle: 'Know What\'s Working',
    heroHook: 'Stop guessing which marketing efforts are bringing patients. In just 15 minutes a week, know exactly what\'s working, what\'s not, and where to focus next.',
    bigStat: '15 min',
    bigStatLabel: 'per week to track everything that matters',
    icon: BarChart3,
    gradient: 'from-indigo-600 to-indigo-700',
    accentColor: '#4f46e5',
    lightBg: 'bg-indigo-50',
    lightText: 'text-indigo-700',
    duration: '20 min',
    lessonCount: 4,
    unlocks: 'Analytics Dashboard',
    unlockDescription: 'Visual marketing performance tracker that shows your activity trends, referral pipeline, and growth metrics in one place.',
    targetAudience: 'PMHNPs who want to make data-driven marketing decisions without spreadsheets',
    painPoints: [
      'You have no idea which marketing efforts are actually producing patients',
      'Spreadsheets feel overwhelming and you never keep them updated',
      'You\'re doing things that might not be working \u2014 but you can\'t tell',
      'You don\'t know what metrics actually matter for a psychiatric practice',
    ],
    whatYouLearn: [
      'The 5 metrics that actually matter (and dozens you can safely ignore)',
      'How to read your referral pipeline like a business dashboard',
      'When to change strategy vs. when to stay the course',
      'Setting realistic growth goals based on your practice stage',
    ],
    lessons: [
      { title: 'What to Track (And What to Ignore)', teaser: 'Cut through the noise. These 5 metrics tell you everything you need to know.', duration: '5 min' },
      { title: 'Understanding Your Referral Pipeline Metrics', teaser: 'From first contact to active referrer \u2014 where\'s the bottleneck?', duration: '5 min' },
      { title: 'When to Change Strategy', teaser: 'The signals that tell you to pivot \u2014 and the patience points where you shouldn\'t.', duration: '5 min' },
      { title: 'Setting Realistic Growth Goals', teaser: 'Benchmarks for solo practices at every stage, from launch to established.', duration: '5 min' },
    ],
    testimonial: {
      quote: 'I was spending hours on social media that generated zero patients. The analytics course helped me see that referral outreach was 10x more effective \u2014 so I shifted my time accordingly.',
      name: 'Dr. Tamika W., PMHNP-BC',
      role: 'Established Practice \u2014 Seattle, WA',
      result: 'Reallocated time to 10x channel',
    },
    proofStats: [
      { value: '398', label: 'PMHNPs completed' },
      { value: '15 min', label: 'weekly time investment' },
      { value: '5', label: 'metrics that matter' },
    ],
    faq: [
      { q: 'Do I need to be good with numbers?', a: 'Not at all. The Analytics Dashboard does the math for you. This course teaches you how to read visual charts and make simple decisions.' },
      { q: 'I\'m just starting out \u2014 is it too early for analytics?', a: 'Starting with analytics from day one is actually ideal. You\'ll build good habits and know exactly what\'s working as your practice grows.' },
      { q: 'What tool do I unlock?', a: 'The Analytics Dashboard \u2014 a visual marketing performance tracker that shows activity trends, referral pipeline health, and growth metrics at a glance.' },
    ],
  },
];

export function getCourseBySlug(slug: string): CourseMarketingData | undefined {
  return COURSE_MARKETING.find(c => c.slug === slug);
}