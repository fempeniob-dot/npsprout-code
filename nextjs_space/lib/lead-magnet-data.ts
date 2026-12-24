/**
 * Lead Magnet Definitions — Extracted from course content
 * Each lead magnet is a standalone downloadable resource that serves as
 * a top-of-funnel acquisition tool.
 */

export interface LeadMagnet {
  id: string;
  courseSlug: string;
  title: string;
  subtitle: string;
  description: string;
  /** What the reader gets — bullet points for the landing page */
  benefits: string[];
  /** Preview snippet shown before email gate */
  previewContent: string;
  /** The actual downloadable content sections */
  sections: { heading: string; content: string; items?: string[] }[];
  /** CTA for the full course */
  courseCta: string;
  /** Category tag */
  category: 'templates' | 'checklists' | 'frameworks' | 'guides';
  /** Estimated read time in minutes */
  readTime: number;
  /** Color accent matching the course */
  color: string;
  /** Icon name from lucide */
  icon: string;
}

export const LEAD_MAGNETS: LeadMagnet[] = [
  {
    id: 'seven-touches-script',
    courseSlug: 'referral-relationships',
    title: 'The Seven Touches Referral Script',
    subtitle: 'The exact 7-step outreach sequence that turns cold contacts into consistent referral sources',
    description: 'Stop guessing what to say to potential referral partners. This script gives you the exact words, timing, and follow-up sequence used by PMHNPs who build 5+ active referral relationships per year.',
    benefits: [
      'Word-for-word scripts for all 7 touches',
      'Exact timing between each outreach',
      'Email templates you can copy-paste today',
      'Common mistakes that kill referral relationships',
    ],
    previewContent: 'Touch 1: The Warm Introduction Email — "Hi Dr. Chen, I\'m a psychiatric NP who recently opened a practice in [area]. I specialize in adult anxiety and ADHD — conditions I know many of your patients may be navigating alongside therapy..."',
    sections: [
      {
        heading: 'Touch 1: The Warm Introduction',
        content: 'Send within your first week of identifying a potential referral partner. Keep it personal, brief, and focused on how you can help THEIR patients.',
        items: [
          'Email subject: "Quick intro — [Your specialty] support for your patients"',
          'Lead with their needs, not yours',
          'Mention 1-2 specific conditions you treat',
          'Ask for a brief coffee or phone call',
          'Sign with your credentials and practice name',
        ],
      },
      {
        heading: 'Touch 2: The Value Drop',
        content: 'Send 5-7 days after Touch 1, regardless of whether they responded. Share something genuinely useful — a research article, a resource, or an insight relevant to their patient population.',
        items: [
          'No ask — pure value delivery',
          'Share a relevant article or clinical resource',
          'Brief personal note: "Thought of you when I saw this"',
          'Keeps you top-of-mind without being pushy',
        ],
      },
      {
        heading: 'Touch 3: The Face-to-Face',
        content: 'Aim for an in-person connection within 2-3 weeks. Coffee, lunch, or even a 10-minute office drop-by.',
        items: [
          'In-person builds trust 10x faster than email',
          'Bring something tangible — business cards, a small gift',
          'Ask about their practice and challenges',
          'Listen more than you talk',
        ],
      },
      {
        heading: 'Touches 4-7: The Maintenance Rhythm',
        content: 'After the initial 3 touches, shift to monthly check-ins. Alternate between value drops, case updates (de-identified), holiday messages, and collaborative opportunities.',
        items: [
          'Touch 4: Handwritten thank-you card',
          'Touch 5: Share a patient success story (de-identified)',
          'Touch 6: Holiday or seasonal check-in',
          'Touch 7: Lunch invitation or collaborative proposal',
        ],
      },
    ],
    courseCta: 'Want the complete referral-building system with CRM tools, AI follow-up coaching, and progress tracking?',
    category: 'frameworks',
    readTime: 5,
    color: '#23864f',
    icon: 'Users',
  },
  {
    id: 'hipaa-review-templates',
    courseSlug: 'getting-reviews',
    title: '5 HIPAA-Safe Review Request Templates',
    subtitle: 'Copy-paste scripts for asking patients to review your practice — without risking a HIPAA violation',
    description: 'Most PMHNPs know they need more reviews but are paralyzed by HIPAA concerns. These 5 templates give you the exact words to use in-office, by email, and by text — all vetted for HIPAA compliance.',
    benefits: [
      '5 ready-to-use review request scripts',
      'In-office, email, and text message versions',
      'HIPAA-safe response templates for negative reviews',
      'The exact timing that maximizes review rates',
    ],
    previewContent: 'In-Office Script: "I\'m really glad you\'re seeing progress. If you\'re comfortable, a brief Google review helps other people in our community find the care they need. No pressure at all — I\'ll email you the link just in case."',
    sections: [
      {
        heading: 'Template 1: The In-Office Ask',
        content: 'Use after a positive check-in or when a patient mentions improvement. Natural, low-pressure, and compliant.',
        items: [
          'Timing: After the patient expresses satisfaction',
          'Tone: Grateful, not transactional',
          'Follow up with an email containing the direct review link',
          'Never incentivize or pressure — one mention is enough',
        ],
      },
      {
        heading: 'Template 2: The Email Follow-Up',
        content: 'Send within 24 hours of a positive visit. Include a direct link to your Google Business profile.',
        items: [
          'Subject line: "Thank you for your visit"',
          'Personal touch — reference something specific',
          'Direct link to your Google review page',
          'One follow-up reminder maximum',
        ],
      },
      {
        heading: 'Template 3: The Text Message Version',
        content: 'For practices that communicate via text. Shorter, more casual, equally effective.',
        items: [
          'Keep it under 160 characters',
          'Include the direct review link',
          'Send during business hours only',
          'Never send to patients who haven\'t consented to texts',
        ],
      },
      {
        heading: 'Template 4: Responding to Positive Reviews',
        content: 'Never confirm someone is your patient. These templates acknowledge the review without violating HIPAA.',
        items: [
          '"Thank you for the kind words — we appreciate you sharing your experience."',
          'Never say "Thank you for being my patient"',
          'Keep responses brief and professional',
          'Respond within 48 hours',
        ],
      },
      {
        heading: 'Template 5: Responding to Negative Reviews',
        content: 'The most important template. A bad response to a negative review can destroy your reputation.',
        items: [
          '"Thank you for sharing your feedback. We take all experiences seriously."',
          'Offer to discuss offline — provide a phone number',
          'Never argue, never share clinical details',
          'Document the review and your response for your records',
        ],
      },
    ],
    courseCta: 'Get the complete review-building strategy including timing frameworks, response playbooks, and reputation monitoring tools.',
    category: 'templates',
    readTime: 4,
    color: '#0E7C4A',
    icon: 'Star',
  },
  {
    id: 'pt-optimization-checklist',
    courseSlug: 'psychology-today',
    title: 'PT Profile Optimization Checklist',
    subtitle: '23-point checklist to make your Psychology Today profile rank higher and convert more inquiries',
    description: 'Your Psychology Today profile could be your biggest patient source — but only if it\'s optimized. This 23-point checklist covers the algorithm, your headline, narrative boxes, photos, and the monthly refresh trick most providers miss.',
    benefits: [
      '23 specific optimization checkpoints',
      'The headline formula that gets clicks',
      'Three narrative box templates',
      'The monthly freshness trick for better rankings',
    ],
    previewContent: 'Checkpoint #1: Your headline. If it starts with your credentials ("Board Certified PMHNP-BC"), you\'re losing clicks. Patients search by problem, not credential. Rewrite to: "Struggling with Anxiety or ADHD? Compassionate Medication Management That Fits Your Life."',
    sections: [
      {
        heading: 'Section 1: Profile Basics (5 checkpoints)',
        content: 'The foundation — these must be right before anything else matters.',
        items: [
          '☐ Professional headshot (warm, approachable, not clinical)',
          '☐ All insurance panels listed accurately',
          '☐ Office address and phone number verified',
          '☐ Specialties match your actual patient population',
          '☐ "Accepting new clients" toggle is ON',
        ],
      },
      {
        heading: 'Section 2: Headline & Summary (6 checkpoints)',
        content: 'This is where 80% of profiles fail. Your headline is the single most important element.',
        items: [
          '☐ Headline leads with patient pain, not credentials',
          '☐ Headline is under 150 characters',
          '☐ Summary uses "you" language, not "I" language',
          '☐ First sentence hooks with empathy or a question',
          '☐ Includes your top 3 specialties naturally',
          '☐ Ends with a clear next step (call to action)',
        ],
      },
      {
        heading: 'Section 3: Three Narrative Boxes (7 checkpoints)',
        content: 'Psychology Today gives you three narrative boxes. Most providers waste them. Here\'s how to use each one strategically.',
        items: [
          '☐ Box 1 (About Me): Patient-focused, empathetic, uses "you"',
          '☐ Box 2 (My Practice): Describes the experience, not just services',
          '☐ Box 3 (My Approach): Explains your treatment philosophy accessibly',
          '☐ Each box is 150-300 words (sweet spot)',
          '☐ No jargon — written at 8th grade reading level',
          '☐ Includes scenario-based descriptions patients relate to',
          '☐ Natural keyword placement for search terms patients use',
        ],
      },
      {
        heading: 'Section 4: Ongoing Optimization (5 checkpoints)',
        content: 'A profile isn\'t "set and forget." These monthly habits keep you ranking high.',
        items: [
          '☐ Monthly profile text refresh (even small edits boost ranking)',
          '☐ ZIP code rotation for multi-area visibility',
          '☐ Track inquiry sources to measure PT effectiveness',
          '☐ Update specialties seasonally (SAD in fall, school anxiety in August)',
          '☐ Monitor competitor profiles quarterly',
        ],
      },
    ],
    courseCta: 'Master the full Psychology Today optimization system with AI-powered profile analysis and competitor tracking.',
    category: 'checklists',
    readTime: 6,
    color: '#23864f',
    icon: 'Search',
  },
  {
    id: 'community-groups-list',
    courseSlug: 'community-groups',
    title: '12 Groups Every PMHNP Should Join',
    subtitle: 'The specific Facebook, LinkedIn, and local groups where your future patients and referral partners are active',
    description: 'Community engagement is the most underused marketing channel for PMHNPs. These 12 groups are where your referral partners, patients, and peers spend time — and where your presence builds credibility.',
    benefits: [
      '12 specific groups with direct links',
      'Engagement strategies for each group type',
      'What to post (and what NOT to post)',
      'How to convert group visibility into referrals',
    ],
    previewContent: 'Group Type 1: PMHNP Professional Groups — "Psychiatric NP Network" on Facebook (15K+ members). This is where your peers share referral tips, job opportunities, and clinical advice. Being active here positions you as a thought leader.',
    sections: [
      {
        heading: 'Professional PMHNP Groups (4 groups)',
        content: 'These are your peer communities. Active participation builds your reputation as a leader.',
        items: [
          'Facebook: "Psychiatric NP Network" (15K+ members)',
          'Facebook: "PMHNP Private Practice" (8K+ members)',
          'LinkedIn: "Psychiatric-Mental Health NPs" professional group',
          'Strategy: Share wins, ask thoughtful questions, comment on others\' posts',
        ],
      },
      {
        heading: 'Local Therapist & Provider Groups (4 groups)',
        content: 'This is where referral relationships start. Therapists in your area need prescribers they trust.',
        items: [
          'Facebook: "[Your City] Therapists & Counselors" groups',
          'Facebook: "[Your City] Mental Health Professionals Network"',
          'Meetup: Local mental health professional networking events',
          'Strategy: Introduce yourself, offer collaborative care, share resources',
        ],
      },
      {
        heading: 'Community & Patient-Adjacent Groups (4 groups)',
        content: 'Where potential patients and their families seek information and support.',
        items: [
          'Facebook: Local parenting groups (for child/adolescent referrals)',
          'Facebook: Local community wellness or self-care groups',
          'Nextdoor: Neighborhood "Recommendations" section',
          'Strategy: Provide value without advertising — answer questions, share general mental health tips',
        ],
      },
    ],
    courseCta: 'Get the complete community engagement system with posting templates, engagement tracking, and group management tools.',
    category: 'guides',
    readTime: 4,
    color: '#D97706',
    icon: 'Users2',
  },
  {
    id: 'brand-identity-workbook',
    courseSlug: 'building-your-brand',
    title: 'Professional Bio Template',
    subtitle: 'Fill-in-the-blank template to create a compelling professional bio for any platform',
    description: 'Your bio is the first thing patients, referral partners, and colleagues see. This template walks you through crafting a bio that\'s professional, approachable, and optimized for each platform.',
    benefits: [
      'Fill-in-the-blank bio framework',
      'Platform-specific adaptations (PT, LinkedIn, website)',
      'Before/after examples from real PMHNPs',
      'The credibility-empathy balance formula',
    ],
    previewContent: 'The Bio Formula: [Empathy hook] + [Credentials briefly] + [What you specialize in] + [How patients feel after working with you] + [Call to action]. Example: "Feeling overwhelmed by anxiety or struggling with focus? I\'m [Name], a board-certified psychiatric nurse practitioner who helps adults find clarity..."',
    sections: [
      {
        heading: 'Section 1: Your Empathy Hook',
        content: 'Lead with the patient\'s experience, not your resume. The first sentence determines whether they keep reading.',
        items: [
          'Formula: "[Patient feeling]? [Your solution in plain language]."',
          'Example: "Living with anxiety doesn\'t have to mean living in survival mode."',
          'Avoid: Starting with "I am a board-certified..."',
        ],
      },
      {
        heading: 'Section 2: Credentials (Brief)',
        content: 'Establish trust quickly without overwhelming. Patients care more about how you help than where you went to school.',
        items: [
          'One sentence: Certification + years + specialty focus',
          'Example: "As a PMHNP-BC with 8 years of experience, I specialize in anxiety, ADHD, and mood disorders in adults."',
          'Skip: Full education history, every certification acronym',
        ],
      },
      {
        heading: 'Section 3: Your Unique Approach',
        content: 'What makes working with YOU different? This is your differentiator.',
        items: [
          'Describe your style in patient-friendly terms',
          'Example: "I take a collaborative approach — we\'ll work together to find what works for YOUR brain and YOUR life."',
          'Include what patients can expect in sessions',
        ],
      },
    ],
    courseCta: 'Create AI-powered professional bios tailored to every platform with our free Bio Generator tool.',
    category: 'templates',
    readTime: 5,
    color: '#DC2626',
    icon: 'Palette',
  },
  {
    id: 'website-blueprint',
    courseSlug: 'practice-website',
    title: '5-Page Website Blueprint',
    subtitle: 'The essential pages every PMHNP practice website needs — with content outlines for each',
    description: 'Your practice website is your 24/7 first impression. This blueprint covers the 5 essential pages, what content goes on each one, and the SEO basics that help patients find you.',
    benefits: [
      'Page-by-page content outlines',
      'SEO keyword placement guide',
      'Mobile-friendly design principles',
      'Conversion optimization tips for each page',
    ],
    previewContent: 'Page 1: Homepage — Your homepage has 3 seconds to answer: "Am I in the right place?" Lead with the patient\'s problem, not your credentials. Include: empathetic headline, 3 key services, trust signals, clear "Book Now" button above the fold.',
    sections: [
      {
        heading: 'Page 1: Homepage',
        content: 'Your digital front door. 3-second rule: visitors decide to stay or leave in 3 seconds.',
        items: [
          'Hero section: Empathetic headline + one clear CTA',
          'Services overview: 3 key specialties with brief descriptions',
          'Trust signals: credentials, insurance logos, review snippets',
          'Navigation: Simple, clean, mobile-friendly',
        ],
      },
      {
        heading: 'Page 2: About / Meet the Provider',
        content: 'This is often the most-visited page after the homepage. Patients want to know who they\'ll be working with.',
        items: [
          'Professional photo (warm, approachable)',
          'Your story — why you do this work',
          'Qualifications (brief, patient-relevant)',
          'Personal touch — hobbies, philosophy, approach',
        ],
      },
      {
        heading: 'Page 3: Services',
        content: 'Detail what you offer. Use condition-based language that patients actually search for.',
        items: [
          'Organize by condition, not service type',
          'Include: anxiety, depression, ADHD, etc. as separate sections',
          'Each section: What it is, how you help, what to expect',
          'FAQ section for common questions',
        ],
      },
      {
        heading: 'Page 4: Contact / Book',
        content: 'Make it dead simple to reach you. Every barrier = lost patients.',
        items: [
          'Contact form (name, email, phone, reason for visit)',
          'Direct phone number prominently displayed',
          'Office hours and response time expectations',
          'Map/directions if in-person',
        ],
      },
      {
        heading: 'Page 5: Resources / Blog',
        content: 'SEO powerhouse. Regular content about conditions you treat brings organic traffic.',
        items: [
          'Write about conditions patients Google',
          'One article per month is enough to start',
          '"What to expect at your first appointment" is your #1 article',
          'Include internal links to your services page',
        ],
      },
    ],
    courseCta: 'Build your practice website in minutes with our AI-powered Website Builder — no coding required.',
    category: 'guides',
    readTime: 6,
    color: '#0891B2',
    icon: 'Globe',
  },
  {
    id: 'marketing-tracker',
    courseSlug: 'analytics-for-clinicians',
    title: 'Weekly 15-Min Marketing Tracker',
    subtitle: 'The simple weekly routine that turns marketing from overwhelming into a 15-minute habit',
    description: 'You don\'t need a marketing degree — you need a system. This tracker gives you 5 key numbers to check weekly, what they mean, and what to do when they change.',
    benefits: [
      '5 key metrics to track weekly',
      '15-minute weekly check-in template',
      'Decision frameworks for each metric',
      'Red flag alerts and what to do about them',
    ],
    previewContent: 'Metric #1: New Patient Inquiries This Week. This is your north star. If this number drops 2 weeks in a row, something changed — your Psychology Today profile ranking, your review count, or your referral activity. Check those three in order.',
    sections: [
      {
        heading: 'The 5 Key Metrics',
        content: 'Track only these 5 numbers. More than that leads to analysis paralysis.',
        items: [
          '1. New Patient Inquiries (your north star)',
          '2. Referral Partner Touches This Week',
          '3. Review Count & Average Rating',
          '4. Psychology Today Profile Views (if available)',
          '5. Website Visits (Google Analytics)',
        ],
      },
      {
        heading: 'The 15-Minute Weekly Routine',
        content: 'Every Monday morning, before your first patient. Same time, same place, 15 minutes.',
        items: [
          'Minutes 1-3: Check new inquiries and their source',
          'Minutes 4-7: Review referral activity and schedule this week\'s touches',
          'Minutes 8-10: Check reviews — new ones? Rating changes?',
          'Minutes 11-13: Glance at PT and website traffic',
          'Minutes 14-15: Set ONE marketing action for the week',
        ],
      },
      {
        heading: 'Decision Frameworks',
        content: 'When a metric changes, here\'s what to investigate first.',
        items: [
          'Inquiries down → Check reviews, PT ranking, and referral activity',
          'Reviews stagnant → Revisit your review request process',
          'Referrals quiet → Time for a touch to your top 5 partners',
          'Website traffic flat → Update your blog or optimize local SEO',
        ],
      },
    ],
    courseCta: 'Get automated marketing analytics, goal tracking, and AI-powered insights with our built-in Analytics Dashboard.',
    category: 'frameworks',
    readTime: 4,
    color: '#4F46E5',
    icon: 'BarChart3',
  },
];
