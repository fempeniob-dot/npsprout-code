// ============================================
// REAL-WORLD CASE STUDIES
// Anonymized PMHNP success stories per course
// ============================================

export interface CaseStudyMilestone {
  label: string;
  detail: string;
}

export interface CaseStudy {
  id: string;
  courseSlug: string;
  title: string;
  subtitle: string;
  practiceType: string; // e.g., 'ADHD-focused', 'general psychiatric', 'anxiety clinic'
  timeline: CaseStudyMilestone[];
  results: { metric: string; before: string; after: string }[];
  keyLessons: string[];
  pitfalls: string[];
  quotation?: string;
}

export const CASE_STUDIES: CaseStudy[] = [
  // COURSE: referral-relationships
  {
    id: 'cs-referral-sarah',
    courseSlug: 'referral-relationships',
    title: 'From Zero Referrals to 4/Month in 90 Days',
    subtitle: 'How a new PMHNP in suburban Texas built a referral network from scratch',
    practiceType: 'General psychiatric — new practice',
    timeline: [
      { label: 'Week 1-2', detail: 'Identified 15 local therapists and 5 PCPs using AI Referral Discovery. Added all to pipeline.' },
      { label: 'Week 3-4', detail: 'Sent personalized introduction emails to all 20. 8 responded. Scheduled 3 coffee meetings.' },
      { label: 'Month 2', detail: 'Followed up with handwritten thank-you cards after meetings. Moved 5 contacts to "Warm" stage.' },
      { label: 'Month 3', detail: 'First referral from a therapist. Then 2 more. By month end: 4 referrals/month baseline established.' },
    ],
    results: [
      { metric: 'Monthly referrals', before: '0', after: '4' },
      { metric: 'Referral network size', before: '0 contacts', after: '12 warm contacts' },
      { metric: 'Patient acquisition cost', before: '$200/patient (ads)', after: '$0 (referral)' },
    ],
    keyLessons: [
      'Coffee meetings converted at 60% vs. 10% for cold emails alone',
      'Thank-you cards after meetings accelerated the relationship by weeks',
      'Therapists who specialize in CBT/DBT were the best referral sources for medication management',
    ],
    pitfalls: [
      'Initially sent generic "I\'m a new provider" emails — zero responses until she personalized with "I noticed you specialize in adolescent anxiety"',
      'Tried to contact 20 providers at once — couldn\'t follow up. Switched to batches of 5.',
    ],
    quotation: 'I was spending $800/month on Facebook ads getting unqualified leads. Three coffee meetings replaced all of it.',
  },
  {
    id: 'cs-referral-michael',
    courseSlug: 'referral-relationships',
    title: 'School Counselors: The Untapped Goldmine',
    subtitle: 'A child/adolescent PMHNP discovered his best referral source wasn\'t therapists',
    practiceType: 'Child & adolescent ADHD focus',
    timeline: [
      { label: 'Month 1', detail: 'Focused exclusively on therapist outreach. Got 2 referrals, but all adult patients — wrong fit for his specialty.' },
      { label: 'Month 2', detail: 'Pivoted to school counselors. Sent introduction letters to 10 schools within 5 miles.' },
      { label: 'Month 3', detail: 'Gave a 15-minute presentation at a school staff meeting on "When to refer for ADHD evaluation."' },
      { label: 'Month 4-6', detail: 'Became the go-to prescriber for 3 schools. Steady 6-8 referrals/month.' },
    ],
    results: [
      { metric: 'Monthly referrals', before: '2 (wrong demographic)', after: '6-8 (ideal patients)' },
      { metric: 'Referral sources', before: '3 therapists', after: '3 therapists + 8 school counselors' },
      { metric: 'Wait time to full panel', before: 'Projected 12 months', after: '5 months' },
    ],
    keyLessons: [
      'School counselors are desperate for prescribers — most don\'t know any PMHNPs personally',
      'A 15-minute educational presentation is the fastest way to become "their" prescriber',
      'Niche-match your referral sources to your ideal patient population',
    ],
    pitfalls: [
      'Assumed therapists would refer the same type of patients he wanted',
      'Didn\'t ask about age range/specialty when connecting with potential referral partners',
    ],
  },

  // COURSE: getting-reviews
  {
    id: 'cs-reviews-jennifer',
    courseSlug: 'getting-reviews',
    title: 'Zero to 47 Google Reviews in 6 Months',
    subtitle: 'A systematic approach that added 2 reviews per week without being pushy',
    practiceType: 'General psychiatric — established practice',
    timeline: [
      { label: 'Week 1', detail: 'Set up Google review direct link. Tested with 3 long-term stable patients who always said nice things.' },
      { label: 'Week 2-4', detail: 'Used Review Booster to generate personalized text messages. Sent to 2 patients per day after positive sessions.' },
      { label: 'Month 2-3', detail: 'Hit 20 reviews. Google map pack ranking improved from page 3 to page 1 for "psychiatrist near me."' },
      { label: 'Month 4-6', detail: 'Maintained 2/week cadence. Hit 47 reviews at 4.9 stars. Phone calls doubled.' },
    ],
    results: [
      { metric: 'Google reviews', before: '3 (4.3 stars)', after: '47 (4.9 stars)' },
      { metric: 'Monthly phone calls', before: '12', after: '28' },
      { metric: 'Google Maps ranking', before: 'Page 3', after: 'Top 3 (map pack)' },
    ],
    keyLessons: [
      'Timing is everything — asking 1-2 hours after a positive session converts 3x better',
      'Text messages get 4x more reviews than emails',
      'The first 10 reviews have the biggest ranking impact; after that it\'s compound growth',
    ],
    pitfalls: [
      'Initially asked during the session — felt awkward. Switched to text after leaving.',
      'Tried a generic review link instead of a direct Google review link — conversion dropped 60%.',
    ],
    quotation: 'I was terrified to ask for reviews. Turns out patients love being asked — they just need a direct link and a nudge.',
  },

  // COURSE: psychology-today
  {
    id: 'cs-pt-amanda',
    courseSlug: 'psychology-today',
    title: 'Tripled PT Inquiries with a Bio Rewrite',
    subtitle: 'Switching from clinical language to patient-centered copy changed everything',
    practiceType: 'Anxiety & depression — solo practice',
    timeline: [
      { label: 'Before', detail: 'Bio: "Board-certified PMHNP with 8 years of experience in psychopharmacology and evidence-based treatment..." — 2-3 inquiries/month.' },
      { label: 'Week 1', detail: 'Used AI Bio Generator with Pain-Agitate-Solution framework. New opening: "You\'ve tried everything and nothing sticks..."' },
      { label: 'Week 2', detail: 'Optimized first 200 characters (the preview window). Added specific conditions, not just "anxiety and depression."' },
      { label: 'Month 1-2', detail: 'Inquiries jumped from 3/month to 9/month. Profile views increased 120%.' },
    ],
    results: [
      { metric: 'Monthly PT inquiries', before: '3', after: '9' },
      { metric: 'Profile click-through rate', before: '~3%', after: '~6%' },
      { metric: 'Profile views', before: '~80/month', after: '~180/month' },
    ],
    keyLessons: [
      'First 200 characters are critical — that\'s the preview patients see before clicking "Read More"',
      'Patients don\'t care about your credentials first — they care about whether you understand their pain',
      'Listing specific conditions ("ADHD in adults," "postpartum anxiety") attracts more targeted inquiries',
    ],
    pitfalls: [
      'Initially wrote a full clinical CV — patients couldn\'t find themselves in it',
      'Used too much jargon: "psychopharmacology" instead of "medication management"',
    ],
  },

  // COURSE: community-groups
  {
    id: 'cs-community-groups-rachel',
    courseSlug: 'community-groups',
    title: 'One Facebook Group Post Led to 12 Referrals',
    subtitle: 'How a value-first approach in a therapist community group built a referral pipeline',
    practiceType: 'General psychiatric — telehealth practice',
    timeline: [
      { label: 'Week 1', detail: 'Used AI group discovery to find 5 local therapist Facebook groups. Joined 3 with the most active members.' },
      { label: 'Week 2', detail: 'Posted a warm introduction (not salesy): "Hi! I\'m a PMHNP accepting referrals for medication management..."' },
      { label: 'Week 3', detail: 'Answered a question about SSRI interactions in the group. Got 8 DMs asking about referral process.' },
      { label: 'Month 2-3', detail: 'Became a trusted "medication expert" in the group. 12 referrals in first quarter.' },
    ],
    results: [
      { metric: 'Referrals from groups', before: '0', after: '12 in 3 months' },
      { metric: 'Professional network', before: '5 therapists', after: '30+ therapists' },
      { metric: 'Time invested', before: 'N/A', after: '15 min/week' },
    ],
    keyLessons: [
      'Answer questions before promoting yourself — expertise builds trust faster than introductions',
      'Therapists value prescribers who explain medication rationale, not just "I can prescribe"',
      'Consistency matters: posting or commenting once a week keeps you top-of-mind',
    ],
    pitfalls: [
      'First group was too large (50K members) — posts got buried. Switched to local groups (500-2000 members).',
      'Initially joined patient-facing groups — those attract potential patients but not referral partners.',
    ],
  },

  // COURSE: building-your-brand
  {
    id: 'cs-brand-david',
    courseSlug: 'building-your-brand',
    title: 'From "Another Psych NP" to "The ADHD Expert"',
    subtitle: 'How niching down doubled inquiry quality and conversion rates',
    practiceType: 'ADHD-focused — established practice',
    timeline: [
      { label: 'Before', detail: 'Generic positioning: "I treat anxiety, depression, ADHD, PTSD, bipolar, OCD..." — attracted everyone, converted few.' },
      { label: 'Month 1', detail: 'Chose ADHD as primary brand identity. Updated all bios to lead with ADHD expertise.' },
      { label: 'Month 2', detail: 'Created ADHD-specific content for social media. Started an "ADHD Myths" series on LinkedIn.' },
      { label: 'Month 3-6', detail: 'Became the local "ADHD person." Referral partners started saying "I\'m sending you my ADHD patients."' },
    ],
    results: [
      { metric: 'Monthly new patients', before: '8 (mixed)', after: '14 (80% ADHD)' },
      { metric: 'Consultation-to-patient conversion', before: '45%', after: '78%' },
      { metric: 'Average revenue per patient', before: '$180', after: '$240 (complex ADHD = longer visits)' },
    ],
    keyLessons: [
      'Niching doesn\'t mean turning patients away — it means LEADING with what you\'re known for',
      'When you\'re known for one thing, referral partners know exactly when to call you',
      'Content about your niche builds SEO authority faster than generic mental health content',
    ],
    pitfalls: [
      'Fear of "losing" non-ADHD patients — in reality, they still came, and ADHD patients grew 75%',
      'Tried to brand as both "ADHD expert" and "holistic wellness" — confused messaging, diluted results',
    ],
  },

  // COURSE: practice-website
  {
    id: 'cs-website-emily',
    courseSlug: 'practice-website',
    title: 'How a $0 Website Outperformed a $3,000 One',
    subtitle: 'AI-generated content + SEO basics beat a professionally designed site',
    practiceType: 'Anxiety clinic — new practice',
    timeline: [
      { label: 'Before', detail: 'Paid $3,000 for a beautiful website designed by a web agency. Zero phone calls after 3 months.' },
      { label: 'Week 1', detail: 'Used NP Sprout\'s Website Builder. AI generated SEO-optimized content in one click.' },
      { label: 'Week 2', detail: 'Added Schema.org markup (automatic), published, and submitted to Google Search Console.' },
      { label: 'Month 2-3', detail: 'Started ranking for "anxiety treatment [city]." 5 phone calls/month from organic search.' },
    ],
    results: [
      { metric: 'Monthly organic inquiries', before: '0', after: '5' },
      { metric: 'Google ranking for local terms', before: 'Not indexed', after: 'Page 1 for 3 terms' },
      { metric: 'Total cost', before: '$3,000', after: '$0' },
    ],
    keyLessons: [
      'A beautiful website without SEO is invisible. Content matters more than design.',
      'Schema.org structured data is the #1 thing most practice websites miss',
      'Google cares about E-E-A-T (Experience, Expertise, Authority, Trust) — your credentials on the page matter',
    ],
    pitfalls: [
      'The agency-built site used stock photos and generic "wellness" copy with zero local keywords',
      'Didn\'t realize Google can\'t read text embedded in images — hero text was an image, not HTML',
    ],
    quotation: 'My $3,000 website was beautiful but invisible. The AI-built one was simple but Google loved it.',
  },

  // COURSE: analytics-for-clinicians
  {
    id: 'cs-analytics-lisa',
    courseSlug: 'analytics-for-clinicians',
    title: 'Data Told Her to Stop Facebook Ads',
    subtitle: 'Analytics revealed that 80% of new patients came from referrals, not ads',
    practiceType: 'General psychiatric — 2 years in practice',
    timeline: [
      { label: 'Before', detail: 'Spending $600/month on Facebook ads + Psychology Today premium. Assumed most patients came from ads.' },
      { label: 'Month 1', detail: 'Started tracking lead sources in analytics dashboard. Asked every new patient: "How did you find me?"' },
      { label: 'Month 2', detail: 'Data showed: 80% referrals, 12% Psychology Today, 8% Facebook ads. Ads producing 1 patient/month.' },
      { label: 'Month 3', detail: 'Cancelled Facebook ads. Redirected time to referral relationship building. Net gain: $600/month + better patients.' },
    ],
    results: [
      { metric: 'Marketing spend', before: '$600/month', after: '$0 (redirected to referral activities)' },
      { metric: 'Monthly new patients', before: '12', after: '14 (more referrals)' },
      { metric: 'Patient no-show rate', before: '18% (ad leads)', after: '6% (referral patients)' },
    ],
    keyLessons: [
      'Most PMHNPs don\'t track where patients actually come from — data reveals the truth',
      'Referral patients show up 3x more reliably than ad-generated leads',
      'Cutting the wrong marketing channel actually IMPROVES results by focusing your time',
    ],
    pitfalls: [
      'Initially just looked at total patient count, not SOURCE of patients',
      'Assumed "more marketing = more patients" instead of "right marketing = better patients"',
    ],
  },
];

export function getCaseStudiesForCourse(courseSlug: string): CaseStudy[] {
  return CASE_STUDIES.filter(cs => cs.courseSlug === courseSlug);
}
