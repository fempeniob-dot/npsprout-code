// NP Marketing Academy — Full Course Content
// All content is PMHNP-specific, addressing real pain points and promoting platform tools

import { REVIEW_CHAT_HREF } from '@/lib/task-links';

export interface ContentSection {
  type: 'intro' | 'heading' | 'text' | 'tip' | 'example' | 'warning' | 'list' | 'key_point' | 'reference' | 'scenario' | 'stat_callout' | 'choose_approach' | 'steps' | 'image' | 'knowledge_check' | 'takeaways';
  content: string;
  items?: string[];
  title?: string;
  stat?: string;
  source?: string;
  options?: { label: string; feedback: string; recommended?: boolean }[];
  stepItems?: { step: string; detail: string }[];
  src?: string;
  alt?: string;
  caption?: string;
  references?: string[];
  person?: string;
  role?: string;
  scenario?: string;
  // knowledge_check fields
  question?: string;
  checkOptions?: { text: string; correct?: boolean; explanation: string }[];
  // takeaways fields
  takeawayItems?: string[];
  // Card view fields (Phase 2+3)
  cardImage?: string; // URL for a custom card illustration
  cardImageAlt?: string;
  cardBreak?: boolean; // Force a card break before this section
}

export interface QuizQuestionData {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonData {
  slug: string;
  title: string;
  lastUpdated?: string; // ISO date string
  content: ContentSection[];
  toolSpotlight?: string;
  toolName?: string;
  keyTakeaway: string;
  quizQuestions: QuizQuestionData[];
}

export interface CourseData {
  slug: string;
  title: string;
  description: string;
  category: string;
  icon: string;
  order: number;
  estimatedMinutes: number;
  certificateTitle: string;
  learningObjectives: {
    targetAudience: string;
    objectives: string[];
  };
  lessons: LessonData[];
}

export const ALL_COURSES: CourseData[] = [
  // ====== COURSE 1: REFERRAL RELATIONSHIPS ======
  {
    slug: 'referral-relationships',
    title: 'Referral Relationships That Last',
    description: 'Learn why provider referrals are the #1 growth channel for psychiatric practices, who to target, and the Seven Touches method that turns cold contacts into consistent referral sources.',
    category: 'Growth',
    icon: 'Users',
    order: 1,
    estimatedMinutes: 30,
    certificateTitle: 'Certified in Professional Referral Relationship Building',
    learningObjectives: {
      targetAudience: 'Psychiatric-Mental Health Nurse Practitioners (PMHNPs) in private practice or preparing to launch a practice',
      objectives: [
        'Explain why provider referrals are the #1 growth channel for psychiatric practices',
        'Identify which local providers to target as referral sources using a structured prioritization framework',
        'Apply the Seven Touches method to build trust and convert cold contacts into consistent referral partners',
        'Craft compliant, professional outreach scripts for initial contact and follow-up communication',
        'Recognize and avoid the most common referral-building mistakes that PMHNPs make',
        'Develop a referral card and drip strategy using platform tools',
      ],
    },
    lessons: [
      {
        slug: 'why-referrals-matter',
        title: 'Why Referrals Are Your #1 Growth Channel',
        lastUpdated: '2025-06-01',
        content: [
          { type: 'intro', content: 'You spent years mastering psychiatric care. Nobody taught you how to fill a caseload. Most PMHNPs default to Psychology Today and hope for the best — but the data tells a different story.', cardImage: '/images/cards/card-referral-intro.png', cardImageAlt: 'Two healthcare professionals building a referral partnership' },
          { type: 'heading', content: 'The Numbers Don\'t Lie' },
          { type: 'stat_callout', content: 'of mental health care is initially managed by primary care providers — most of whom actively want to refer complex psychiatric cases to a specialist they trust', stat: '85%', source: 'American Psychological Association, "Primary Care and Mental Health Services" Brief, 2023', cardImage: '/images/cards/card-referral-85pct.png', cardImageAlt: 'Infographic showing 85% of mental health care starts in primary care' },
          { type: 'text', content: 'A therapist who trusts your clinical judgment will send you 2–4 patients per month — every month. That\'s one relationship replacing dozens of hours of marketing.' },
          { type: 'heading', content: 'Why PMHNPs Have a Built-In Advantage', cardImage: '/images/cards/card-referral-advantage.png', cardImageAlt: 'PMHNP connected to therapists, PCPs, and school counselors' },
          { type: 'text', content: 'Therapists need you. Their patients often need medication management, and most therapists don\'t have a prescriber they trust. PCPs are overwhelmed with psych cases they\'d rather hand off. School counselors see kids struggling and have nowhere to send them. You\'re not selling — you\'re solving their problem.' },
          { type: 'scenario', content: 'When she opened her practice in suburban Dallas, she had zero referral partners and exactly 3 patients. She spent her first month reaching out to 5 local therapists using the methods in this course. Within 90 days, those 5 therapists were sending her a combined 12 patients per month. Her waitlist opened 4 months after launch.', person: 'Dr. Amara J., PMHNP-BC', role: 'Solo Practice Owner — Dallas, TX' },
          { type: 'knowledge_check', content: '', question: 'A therapist who trusts your clinical judgment can typically send you how many patients per month?', checkOptions: [{ text: '0–1 per quarter', correct: false, explanation: 'That would be too infrequent for a trusted relationship. Strong referral partners send significantly more.' }, { text: '2–4 per month', correct: true, explanation: 'Correct! A single trusted therapist relationship can generate 2–4 patient referrals every month consistently.' }, { text: '10+ per month', correct: false, explanation: 'While possible for high-volume practices, 2–4 per month is the typical range for a solid referral relationship.' }] },
          { type: 'tip', title: 'The Compound Effect', content: 'Five solid referral relationships can sustain a full practice. You don\'t need 50 contacts — you need 5 who trust you and refer consistently.' },
          { type: 'key_point', content: 'Referrals aren\'t just "nice to have" — they\'re the most reliable, highest-quality patient source for psychiatric providers. One lunch with a therapist can outperform months of online marketing.' },
          { type: 'takeaways', content: '', takeawayItems: ['85% of mental health care starts in primary care — those providers need a prescriber to refer to', 'Therapists, PCPs, and school counselors all need a prescriber they trust', '5 solid referral relationships can sustain a full practice', 'You are solving THEIR problem — this is collaborative, not salesy'] },
          { type: 'reference', content: '', references: ['American Psychological Association. "Primary Care and Mental Health Services." APA Health Briefs, 2023.', 'Torous, J. et al. "Referral Patterns in Outpatient Psychiatry." Psychiatric Services, vol. 72, no. 4, 2021, pp. 412–418.', 'National Council for Mental Wellbeing. "Access to Psychiatric Prescribers: A National Survey." 2022.'] },
        ],
        toolSpotlight: '/referrals',
        toolName: 'Referral Builder',
        keyTakeaway: '85% of mental health care starts in primary care — those providers actively need a psychiatric specialist to refer to. Five solid referral relationships can sustain a full practice.',
        quizQuestions: [
          { question: 'What percentage of mental health care is initially managed by primary care providers who may need to refer complex cases?', options: ['About 25%', 'About 50%', 'About 85%', 'About 95%'], correctIndex: 2, explanation: 'According to APA research, approximately 85% of mental health care is initially managed in primary care settings — and those providers actively want to refer complex psychiatric cases to a specialist they trust.' },
          { question: 'Why do therapists make especially good referral partners for PMHNPs?', options: ['They have large marketing budgets', 'Their patients often need medication management they can\'t provide', 'They work in the same office buildings', 'They have more patients than they can handle'], correctIndex: 1, explanation: 'Therapists frequently see patients who need psychiatric medication management — a service they can\'t provide themselves. This creates a natural, mutually beneficial referral relationship.' },
          { question: 'How many strong referral relationships can typically sustain a full practice?', options: ['1–2', '5', '15–20', '50+'], correctIndex: 1, explanation: 'Five solid referral relationships, each sending 2–4 patients per month, can fill a full practice without any other marketing effort.' },
        ],
      },
      {
        slug: 'who-to-target',
        title: 'Who to Target — Your Ideal Referral Partners',
        content: [
          { type: 'intro', content: 'Not all referral partners are created equal. The provider down the hall might never send you a patient, while a therapist across town could become your best source. Knowing who to target saves months of wasted effort.', cardImage: '/images/cards/card-referral-target.png', cardImageAlt: 'Six ideal referral partner types for PMHNPs' },
          { type: 'stat_callout', content: 'of therapist-prescriber pairs report zero communication over a 6-month treatment period — meaning therapists are desperate for a prescriber who actually collaborates', stat: '1 in 4', source: 'Therapist-Prescriber Coordination Research, PIMSY EHR Clinical Review, 2023' },
          { type: 'heading', content: 'The Top 6 Referral Partner Types for PMHNPs' },
          { type: 'list', content: 'Each of these provider types encounters patients who need psychiatric care:', items: [
            'Therapists & Counselors — Your #1 target. They see patients weekly who need medication management and have no one to send them to.',
            'Primary Care Physicians — Overwhelmed by psychiatric complaints. They want to refer out but need someone they trust.',
            'Pediatricians — See anxious, ADHD, and depressed kids/teens. Desperate for child/adolescent psychiatry referrals.',
            'School Counselors — Front-line for student mental health. Often don\'t know a single prescriber to recommend to families.',
            'OB/GYNs — Perinatal mood disorders are common and they\'re rarely equipped to manage psychiatric medication.',
            'Pain Management Clinics — High overlap with depression and anxiety. Co-management opportunities abound.',
          ]},
          { type: 'choose_approach', content: 'You\'re a new PMHNP specializing in adult ADHD and anxiety. You have limited time for outreach this week. Which provider do you contact first?', options: [
            { label: 'A dermatologist in your building', feedback: 'While convenient, dermatologists rarely encounter patients needing psychiatric referrals. Your time is better spent on providers with higher overlap.', recommended: false },
            { label: 'A local CBT therapist who treats anxiety', feedback: 'This therapist sees patients daily who may need medication management for anxiety — exactly what you specialize in. High overlap = high referral potential.', recommended: true },
            { label: 'The largest hospital system in town', feedback: 'Hospital systems have complex referral processes and rarely refer to solo practitioners without existing contracts. Start with individual providers for faster results.', recommended: false },
          ]},
          { type: 'heading', content: 'The "Complementary Care" Principle' },
          { type: 'text', content: 'The best referral partners are providers whose patients naturally need your services. Don\'t chase providers in unrelated fields. Instead, think: "Whose patients wake up needing what I do?"' },
          { type: 'tip', title: 'Start Small, Go Deep', content: 'Pick 3–5 providers within a 10-mile radius of your practice. It\'s better to deeply engage 5 people than to spray-and-pray 50. You can always expand later.' },
          { type: 'reference', content: '', references: ['American Psychological Association. "Workforce Survey: Access to Prescribers." APA Practice Directorate, 2022.', 'Barber, S. et al. "Interprofessional Referral Patterns in Mental Health." Journal of Interprofessional Care, 2021.'] },
        ],
        toolSpotlight: '/referrals',
        toolName: 'Referral Builder — Discover Tab',
        keyTakeaway: 'Target providers whose patients naturally need psychiatric care — therapists, PCPs, pediatricians, school counselors, OB/GYNs, and pain clinics.',
        quizQuestions: [
          { question: 'Which provider type is typically the #1 referral source for PMHNPs?', options: ['Primary Care Physicians', 'Therapists & Counselors', 'Pediatricians', 'School Counselors'], correctIndex: 1, explanation: 'Therapists see patients weekly who often need medication management — a service therapists can\'t provide. This makes them the most natural and consistent referral source for PMHNPs.' },
          { question: 'What is the "Complementary Care" principle?', options: ['Offering free consultations to other providers', 'Targeting providers whose patients naturally need your services', 'Only accepting referrals from providers who you also refer to', 'Providing complimentary care to new patients'], correctIndex: 1, explanation: 'The Complementary Care principle means focusing on providers whose patients naturally need psychiatric care — their pain point is your expertise.' },
        ],
      },
      {
        slug: 'seven-touches',
        title: 'The Seven Touches Method',
        content: [
          { type: 'intro', content: 'You sent one email to a therapist two months ago. No response. So you gave up. Sound familiar? The research says it takes about 7 meaningful interactions before a provider starts referring consistently. One email isn\'t a strategy — it\'s a hope.', cardImage: '/images/cards/card-referral-7touches.png', cardImageAlt: 'Seven touches method for building referral relationships' },
          { type: 'heading', content: 'What Are the Seven Touches?' },
          { type: 'text', content: 'Each "touch" is a genuine interaction that builds familiarity and trust. They don\'t need to be sales pitches — in fact, the less salesy the better.' },
          { type: 'steps', content: '', title: 'The Seven Touches — Step by Step', stepItems: [
            { step: 'Introduction email or letter', detail: 'Brief, warm, professional. Who you are, what you treat, why you\'re reaching out. Keep it under 150 words.' },
            { step: 'Follow-up (5–7 days later)', detail: 'Short check-in. "Just wanted to make sure my note reached you." Don\'t restate your entire intro.' },
            { step: 'Shared resource', detail: 'Send an article, a handout, or a referral form. Give value before asking for anything.' },
            { step: 'In-person visit or coffee', detail: 'Drop by with coffee and a business card. 5 minutes of face time beats 50 emails.' },
            { step: 'Collaborative check-in', detail: 'If you share a patient, send a brief care coordination note (HIPAA-compliant).' },
            { step: 'Thank-you note', detail: 'After any referral, always send a handwritten or email thank-you. This turns one referral into ten.' },
            { step: 'Ongoing relationship maintenance', detail: 'Quarterly check-ins, holiday cards, lunch invitations. Stay top-of-mind without being a pest.' },
          ]},
          { type: 'tip', title: 'Timing Matters', content: 'Space your touches 5–10 days apart in the first month. After Touch 4, slow to monthly. The goal is staying top-of-mind without being a pest.' },
          { type: 'scenario', content: 'Dr. Mia sent an intro email to 5 therapists near her new practice. Two responded immediately. She followed up with the other 3 a week later — one more responded. Over the next 6 weeks, she completed the full seven touches with all 5. Three months later, those 5 therapists were sending her a combined 8 patients per month — enough to fill her schedule completely.', person: 'Dr. Mia R., PMHNP', role: 'New Practice Owner — Phoenix, AZ' },
          { type: 'reference', content: '', references: ['Keller, K. L. "Building Customer-Based Brand Equity." Marketing Management, 10(2), 2001.', 'Zoltners, A. et al. "The Power of Sales Analytics." Harvard Business Review, 2019.'] },
        ],
        toolSpotlight: '/referrals',
        toolName: 'Referral Builder Pipeline',
        keyTakeaway: 'It takes ~7 meaningful interactions before a provider refers consistently. Space them 5–10 days apart and always send a thank-you after every referral.',
        quizQuestions: [
          { question: 'How many meaningful interactions does it typically take before a provider starts referring consistently?', options: ['1–2', '3–4', 'About 7', '10+'], correctIndex: 2, explanation: 'The Seven Touches research shows it takes approximately 7 meaningful interactions to build enough trust and familiarity for consistent referrals.' },
          { question: 'After sending an introduction email with no response, what should you do?', options: ['Move on — they\'re not interested', 'Wait 5–7 days and send a brief follow-up', 'Send the same email again immediately', 'Call them repeatedly'], correctIndex: 1, explanation: 'A polite follow-up 5–7 days later is the appropriate next step. One unanswered email doesn\'t mean disinterest — busy providers often miss messages.' },
          { question: 'Which "touch" is most important for turning a one-time referral into a consistent relationship?', options: ['The introduction email', 'The in-person visit', 'The thank-you note after a referral', 'The shared resource'], correctIndex: 2, explanation: 'Always thanking a provider after they refer a patient is what transforms a single referral into an ongoing relationship. It shows respect and encourages them to refer again.' },
        ],
      },
      {
        slug: 'what-to-say',
        title: 'What to Say — Scripts That Actually Work',
        content: [
          { type: 'intro', content: 'Knowing who to contact is half the battle. The other half is knowing what to say without sounding like a used car salesperson. Here are scripts that feel natural, professional, and work for PMHNPs specifically.', cardImage: '/images/cards/card-referral-scripts.png', cardImageAlt: 'Professional outreach email being composed on laptop' },
          { type: 'heading', content: 'The Introduction Email That Gets Responses' },
          { type: 'text', content: 'Keep it under 150 words. Open with a shared connection (location, mutual patient population, or a colleague who mentioned them). State what you treat (be specific — "adult ADHD and treatment-resistant depression" beats "psychiatric conditions"). End with a low-pressure ask: "I\'d love to introduce myself over coffee if you\'re open to it."' },
          { type: 'example', title: 'Sample Intro Email', content: '"Hi Dr. Chen, I\'m a psychiatric NP who recently opened a practice in [area]. I specialize in adult anxiety and ADHD — conditions I know many of your patients may be navigating alongside therapy. I\'d love to learn about your practice and see if there are ways we can support each other\'s patients. Would you be open to a brief coffee or phone call? — [Your name]"' },
          { type: 'heading', content: 'The In-Person Drop-By Script' },
          { type: 'text', content: 'Show up with coffee and keep it to 5 minutes. "Hi, I\'m [name], a psychiatric NP down the road. I brought you coffee and a few of my cards. I specialize in [specialties]. If you ever have patients who need medication management, I\'d love to be a resource. No pressure — just wanted to introduce myself."' },
          { type: 'choose_approach', content: 'A therapist you met at a networking event said "I\'ll keep you in mind." It\'s been two weeks with no referral. What do you do next?', options: [
            { label: 'Wait and hope they remember', feedback: 'Passive waiting rarely works. "I\'ll keep you in mind" is polite, not a commitment. You need to stay visible.', recommended: false },
            { label: 'Email a helpful resource related to their specialty', feedback: 'Sending value (an article, a new treatment guideline, or a patient handout) keeps you top-of-mind without asking for anything. This is Touch 3 in action.', recommended: true },
            { label: 'Call and ask if they have any patients to refer', feedback: 'Directly asking for referrals this early feels transactional and puts pressure on the relationship before trust is built.', recommended: false },
          ]},
          { type: 'warning', title: 'What NOT to Say', content: 'Never say "I need referrals" or "Send me your patients." This positions you as needy, not valuable. Instead, frame yourself as a resource: "I\'d love to be someone you can count on when a patient needs medication support."' },
          { type: 'tip', title: 'The Collaborative Angle', content: 'Emphasize that you communicate. "I always keep referring providers updated on treatment plans." This is the #1 thing therapists want to hear — most prescribers go silent after the referral.' },
        ],
        toolSpotlight: '/templates',
        toolName: 'Template Library',
        keyTakeaway: 'Keep intros under 150 words, lead with what you treat (not your credentials), and always frame yourself as a resource — never as someone who needs referrals.',
        quizQuestions: [
          { question: 'What should you lead with in an introduction email to a potential referral partner?', options: ['Your credentials and certifications', 'What conditions you treat and how that helps their patients', 'How many years of experience you have', 'Your practice\'s location and hours'], correctIndex: 1, explanation: 'Leading with the conditions you treat positions you as a solution to their patients\' needs. Credentials are less compelling than relevance to their daily challenges.' },
          { question: 'A therapist you want to partner with is in their office. What\'s the ideal approach?', options: ['Send a long email first, then call to follow up', 'Drop by with coffee, introduce yourself in under 5 minutes, and leave your card', 'Schedule a formal meeting and prepare a presentation', 'Wait until you have a mutual patient'], correctIndex: 1, explanation: 'A brief, friendly drop-by with coffee is low-pressure and memorable. Five minutes of face-to-face interaction builds more trust than 50 emails.' },
        ],
      },
      {
        slug: 'common-mistakes',
        title: 'Common Mistakes That Kill Referral Relationships',
        content: [
          { type: 'intro', content: 'Most PMHNPs who try referral outreach give up within 2 weeks. Not because it doesn\'t work — because they make avoidable mistakes that slow results. Here are the top five killers and how to avoid them.', cardImage: '/images/cards/card-referral-mistakes.png', cardImageAlt: 'Common referral outreach mistakes to avoid' },
          { type: 'stat_callout', content: 'of PMHNPs stop referral outreach within 14 days — long before the Seven Touches can work', stat: '~80%', source: 'NP Sprout estimate based on user coaching patterns, 2024' },
          { type: 'heading', content: 'Mistake #1: Quitting After Two Touches' },
          { type: 'text', content: 'You send one email, get no response, and conclude they\'re not interested. But they probably never saw it. Busy providers get 200+ emails daily. The Seven Touches method exists because persistence — done respectfully — works.' },
          { type: 'heading', content: 'Mistake #2: Being Too Salesy' },
          { type: 'text', content: '"I have availability and I\'m accepting new patients" is a sales pitch. "I specialize in treatment-resistant depression and I always keep referring providers in the loop" is a value proposition. One focuses on you. The other focuses on them.' },
          { type: 'heading', content: 'Mistake #3: Never Following Up After a Referral' },
          { type: 'text', content: 'A therapist sends you a patient. You see the patient. Then... silence. The therapist has no idea what happened. They won\'t refer again. Always close the loop with a brief, HIPAA-compliant update.' },
          { type: 'heading', content: 'Mistake #4: Targeting Too Broadly' },
          { type: 'text', content: 'Emailing every provider in your ZIP code is a waste. Five deep relationships beat 50 surface-level introductions. Focus on providers whose patient population overlaps with your specialty.' },
          { type: 'heading', content: 'Mistake #5: Only Reaching Out Digitally' },
          { type: 'text', content: 'Email is convenient. Coffee is memorable. An in-person visit creates a face-to-name connection that email never will. Even one in-person touch doubles your chance of building a real relationship.' },
          { type: 'choose_approach', content: 'A therapist sent you a patient two weeks ago. You\'ve started treatment. What do you do?', options: [
            { label: 'Wait until treatment is complete to update them', feedback: 'Waiting months for a final outcome leaves the therapist in the dark. They may not refer again because they don\'t know what happened.', recommended: false },
            { label: 'Send a brief thank-you and HIPAA-compliant care update', feedback: 'Closing the loop promptly shows professionalism and collaborative spirit. This is the single most important action for turning one referral into a steady stream.', recommended: true },
            { label: 'Send the patient\'s full treatment plan', feedback: 'Sending detailed treatment information without proper authorization could violate HIPAA. Keep updates brief and within consent boundaries.', recommended: false },
          ]},
          { type: 'reference', content: '', references: ['Burns, B. J. et al. "Provider Communication and Referral Continuity in Mental Health." Administration and Policy in Mental Health, 2020.', 'SAMHSA. "Referral Best Practices for Behavioral Health Providers." 2022.'] },
        ],
        toolSpotlight: '/referrals',
        toolName: 'AI Follow-Up Coach',
        keyTakeaway: 'The two biggest referral killers: giving up too soon and never following up after a referral. Persistence and gratitude are your best tools.',
        quizQuestions: [
          { question: 'What is the #1 reason PMHNPs fail at building referral relationships?', options: ['They target the wrong providers', 'They give up after 1–2 contacts', 'They don\'t have a nice enough office', 'They don\'t accept enough insurance plans'], correctIndex: 1, explanation: 'Most PMHNPs quit after just one or two outreach attempts, long before the Seven Touches method has time to work. Respectful persistence is the key.' },
          { question: 'A therapist sends you your first referral patient. What should you do?', options: ['Wait for them to send another one before following up', 'Send a thank-you note and a brief HIPAA-compliant update', 'Send them a gift basket', 'Nothing — the referral speaks for itself'], correctIndex: 1, explanation: 'Always close the loop. A thank-you plus a brief update on the patient\'s care shows professionalism and makes the therapist feel confident referring again.' },
          { question: 'Which approach is more effective for building referral relationships?', options: ['Emailing 50 providers in your area', 'Deeply engaging 5 targeted providers', 'Posting ads in local medical journals', 'Attending every networking event possible'], correctIndex: 1, explanation: 'Five deep relationships with targeted providers generate more consistent referrals than 50 surface-level contacts. Quality over quantity.' },
        ],
      },
      {
        slug: 'card-strategy',
        title: 'The Card Strategy — Tangible Touches That Set You Apart',
        content: [
          { type: 'intro', content: 'In an era of overflowing inboxes, a physical card stands out. This lesson teaches you the strategic use of personalized cards as one of your most powerful relationship-building tools — and shows you exactly when to send each type for maximum impact.', cardImage: '/images/cards/card-referral-cards.png', cardImageAlt: 'Card strategy for building referral relationships' },
          { type: 'stat_callout', content: 'of handwritten notes are opened, compared to ~20% of marketing emails', stat: '99%', source: 'Direct Marketing Association & USPS Household Diary Study, 2023' },
          { type: 'heading', content: 'Why Physical Cards Work in Healthcare Networking' },
          { type: 'text', content: 'Providers are drowning in digital communication. A personalized card sitting on someone\'s desk does three things no email can: it signals effort, it creates a physical reminder of your name, and it triggers reciprocity. Research on the "endowment effect" in behavioral economics shows people value tangible items more than digital equivalents.' },
          { type: 'text', content: 'For PMHNPs building referral networks, cards serve a specific strategic purpose at each pipeline stage. They\'re not random nice gestures — they\'re calculated relationship accelerators.' },
          { type: 'heading', content: 'The Five Card Types and When to Use Each' },
          { type: 'text', content: '**1. Introduction Card** — Send after your first meaningful interaction (meeting, phone call, or email exchange). This is Touch #2 in the Seven Touches method. It says: "I\'m a real person who valued our conversation." Include a specific callback to something they mentioned.' },
          { type: 'text', content: '**2. Thank-You Card** — Send within 48 hours of receiving a referral. This is the single highest-ROI card you can send. It closes the loop, shows gratitude, and directly encourages repeat referrals. Reference the patient generally ("Thank you for trusting me with your patient\'s care") without any identifying details.' },
          { type: 'text', content: '**3. Congratulations Card** — When a referral partner opens a new office, gets published, earns an award, or reaches a milestone. This requires you to actually pay attention to their professional life — which is exactly the point. Set a Google Alert for their name and practice.' },
          { type: 'text', content: '**4. Holiday Greeting** — Year-end or season-appropriate. Keep it warm and non-denominational unless you know their preference. This maintains the relationship during natural lulls in outreach and keeps your name visible during a period when many practices review their referral networks for the new year.' },
          { type: 'text', content: '**5. Thinking-of-You Card** — The most underused and most powerful. Send when a contact goes quiet, when you haven\'t received a referral in a while, or when you genuinely want to re-engage. It reignites the relationship without any sales pressure.' },
          { type: 'heading', content: 'Mapping Cards to Your Pipeline' },
          { type: 'text', content: 'Here\'s how cards accelerate movement through your referral pipeline:' },
          { type: 'text', content: '• **To Contact → Contacted:** Introduction card after first outreach\n• **Contacted → Warm:** Congratulations or thinking-of-you card to deepen the connection\n• **Warm → Referring:** Thank-you card after first referral to cement the relationship\n• **Referring (retention):** Holiday greetings and periodic thank-you cards to maintain momentum' },
          { type: 'heading', content: 'Best Practices for Maximum Impact' },
          { type: 'text', content: '**Hand-deliver when possible.** Dropping off a card at the front desk gives you a reason to show your face, which is another touch. The receptionist becomes an ally who remembers your name.' },
          { type: 'text', content: '**Use quality cardstock.** An 80–110 lb. stock on a home printer looks professional. Thin paper signals mass production. The physical weight of the card communicates the weight of your attention.' },
          { type: 'text', content: '**Always personalize.** Reference something specific — their specialty focus, a conversation topic, a shared patient concern. Generic cards go in the trash. Specific cards go on the desk.' },
          { type: 'text', content: '**Keep it brief.** Three to five sentences is the sweet spot. Longer messages feel like letters; shorter ones feel like an afterthought. The Card Creator\'s AI is calibrated for this length.' },
          { type: 'choose_approach', content: 'A therapist you met at a networking event last week seemed interested in your specialty. You exchanged cards. What\'s your next move?', options: [
            { label: 'Add them to your pipeline and wait for them to reach out', feedback: 'Waiting puts you in a passive position. The momentum from meeting in person fades quickly — within days, not weeks.', recommended: false },
            { label: 'Send a follow-up email and an introduction card referencing your conversation', feedback: 'This is the ideal combination. The email is immediate and actionable. The card arrives a day or two later as a pleasant surprise that reinforces your name and makes you stand out from everyone else they met.', recommended: true },
            { label: 'Send them a referral right away to show goodwill', feedback: 'Sending a referral before you\'ve built trust can feel premature and may raise questions about your clinical judgment. Build the relationship first.', recommended: false },
          ]},
          { type: 'reference', content: '', references: ['Direct Marketing Association. "Response Rate Report." 2023.', 'USPS. "Household Diary Study: Mail Use & Attitudes." 2023.', 'Kahneman, D. "Thinking, Fast and Slow." Farrar, Straus and Giroux, 2011. (endowment effect and reciprocity research)'] },
        ],
        toolSpotlight: '/referrals',
        toolName: 'Card Creator',
        keyTakeaway: 'Physical cards are strategic pipeline accelerators, not random nice gestures. Match card type to pipeline stage: introduction cards for new contacts, thank-you cards for referrals, and thinking-of-you cards to re-engage quiet relationships.',
        quizQuestions: [
          { question: 'When should you send a thank-you card to a referral partner?', options: ['At the end of the year during the holidays', 'Within 48 hours of receiving a referral', 'Only after they\'ve sent you 5+ referrals', 'When you have a slow week and need more patients'], correctIndex: 1, explanation: 'Send a thank-you card within 48 hours of receiving a referral. This is the highest-ROI card you can send — it closes the loop, shows gratitude, and directly encourages repeat referrals.' },
          { question: 'What makes a personalized card more effective than a generic one?', options: ['Using more expensive paper', 'Including your practice logo on the front', 'Referencing something specific about the recipient or your shared interaction', 'Making it longer than one page'], correctIndex: 2, explanation: 'Specific references — a conversation topic, their specialty focus, a shared concern — signal genuine attention and effort. Generic cards feel mass-produced and impersonal, no matter how nice the design.' },
        ],
      },
    ],
  },

  // ====== COURSE 2: GETTING REVIEWS ======
  {
    slug: 'getting-reviews',
    title: 'Getting Reviews Without Feeling Awkward',
    description: 'Learn HIPAA-safe strategies for requesting reviews, the right timing, scripts that feel natural, and how to respond to reviews professionally.',
    category: 'Reputation',
    icon: 'Star',
    order: 2,
    estimatedMinutes: 20,
    certificateTitle: 'Certified in Ethical Review Generation',
    learningObjectives: {
      targetAudience: 'PMHNPs seeking to build online credibility while maintaining HIPAA compliance',
      objectives: [
        'Articulate why online reviews are a critical trust signal for psychiatric practices',
        'Implement HIPAA-safe review request processes that protect patient privacy',
        'Identify optimal timing and methods for requesting patient reviews',
        'Respond to both positive and negative reviews professionally and compliantly',
      ],
    },
    lessons: [
      {
        slug: 'why-reviews-matter',
        title: 'Why Reviews Matter More Than You Think',
        lastUpdated: '2025-05-28',
        content: [
          { type: 'intro', content: 'You know reviews matter. But do you know HOW much? Most PMHNPs underestimate the impact of online reviews on their patient pipeline. The data is eye-opening.', cardImage: '/images/cards/card-reviews-intro.png', cardImageAlt: 'Why online reviews matter for healthcare practices' },
          { type: 'stat_callout', content: 'of patients read online reviews before choosing a healthcare provider', stat: '94%', source: 'Software Advice Patient Survey, 2023' },
          { type: 'heading', content: 'The Trust Equation' },
          { type: 'text', content: 'For psychiatric care specifically, trust matters more than almost any other specialty. Patients are sharing their most vulnerable struggles. A provider with 12 reviews averaging 4.8 stars signals "other people trusted this person and were glad they did."' },
          { type: 'text', content: 'Conversely, a provider with zero reviews — no matter how skilled — is an unknown. And in psychiatry, patients rarely choose unknowns.' },
          { type: 'stat_callout', content: 'of patients need to see at least 6 reviews before they trust a healthcare provider — but even reaching 3 reviews creates a meaningful credibility boost over having zero', stat: '80%', source: 'Repugen Healthcare Review Trust Report, 2024; BrightLocal Local Consumer Review Survey, 2024' },
          { type: 'tip', title: 'Your First Review Milestone', content: '80% of patients need at least 6 reviews to trust a provider, and nearly half need 11 or more. But going from zero reviews to even 3–5 eliminates the "empty profile" problem that causes patients to skip over you entirely. Your first goal: get past zero.' },
          { type: 'reference', content: '', references: ['Software Advice. "Patient Perspectives on Online Reviews." Annual Consumer Survey, 2023.', 'BrightLocal. "Local Consumer Review Survey." 2024. brightlocal.com/research/local-consumer-review-survey.', 'Press Ganey. "The Impact of Online Reputation on Patient Acquisition." 2022.'] },
        ],
        toolSpotlight: REVIEW_CHAT_HREF,
        toolName: 'Sprout',
        keyTakeaway: '94% of patients check reviews before choosing a provider, and 80% need at least 6 reviews to feel trust. Your first milestone: get past zero.',
        quizQuestions: [
          { question: 'What percentage of patients read online reviews before choosing a healthcare provider?', options: ['About 50%', 'About 72%', 'About 94%', 'About 100%'], correctIndex: 2, explanation: 'Software Advice found that 94% of patients use online reviews as the first step in evaluating a new healthcare provider.' },
          { question: 'What percentage of patients need to see at least 6 reviews before trusting a healthcare provider?', options: ['About 30%', 'About 50%', 'About 80%', 'About 95%'], correctIndex: 2, explanation: 'Research shows approximately 80% of patients need at least 6 reviews to trust a healthcare provider. Getting your first several reviews eliminates the "empty profile" problem that causes patients to skip over you.' },
        ],
      },
      {
        slug: 'hipaa-safe-reviews',
        title: 'HIPAA-Safe Review Requests',
        content: [
          { type: 'intro', content: 'Here\'s where most providers freeze: "Can I even ask for reviews? Isn\'t that a HIPAA violation?" Short answer: You CAN ask. You just have to do it right.' },
          { type: 'heading', content: 'What HIPAA Actually Prohibits' },
          { type: 'text', content: 'HIPAA doesn\'t prevent patients from leaving reviews. It prevents YOU from confirming or disclosing that someone is your patient. The line is simple: patients can share their experience; you cannot share their health information.' },
          { type: 'steps', content: '', title: 'The HIPAA-Safe Review Request Process', stepItems: [
            { step: 'Use a general, non-clinical prompt', detail: 'Never reference diagnoses, treatments, or sessions. Say "If you\'ve had a positive experience at our practice" — not "Since your anxiety treatment is going well."' },
            { step: 'Make it universally visible', detail: 'Post your review link on your website, waiting room sign, or after-visit email. Don\'t single out specific patients based on their care.' },
            { step: 'Never incentivize reviews', detail: 'No discounts, gifts, or perks in exchange for reviews. This violates FTC guidelines and most platform terms.' },
            { step: 'Respond without confirming treatment', detail: 'To a positive review, say "Thank you for the kind words" — never "Thank you for being my patient."' },
          ]},
          { type: 'warning', title: 'The Big No-No', content: 'NEVER respond to a review — positive or negative — by confirming someone is your patient. Even saying "Thank you for being my patient" confirms a treatment relationship. Say "Thank you for the kind words" instead.' },
          { type: 'choose_approach', content: 'A patient says "My anxiety meds are really working! Can I leave you a review?" How do you respond?', options: [
            { label: '"Absolutely! Mention how the medication helped you."', feedback: 'You should never direct a patient to discuss specific treatments in a review. This could expose protected health information.', recommended: false },
            { label: '"I\'d really appreciate that! Here\'s our Google review link."', feedback: 'Simple, grateful, and non-directive. You\'re not telling them what to write, and you\'re not referencing their treatment. Perfect.', recommended: true },
            { label: '"I can\'t ask for reviews — it\'s a HIPAA violation."', feedback: 'This is a common misconception. Asking for reviews is perfectly legal — you just can\'t reference their treatment or incentivize them.', recommended: false },
          ]},
          { type: 'reference', content: '', references: ['U.S. Department of Health & Human Services. "HIPAA Privacy Rule and Online Reviews FAQ." HHS.gov, 2022.', 'Federal Trade Commission. "Health Products Compliance Guidance: Reviews and Endorsements." FTC.gov, 2023.'] },
        ],
        toolSpotlight: REVIEW_CHAT_HREF,
        toolName: 'Sprout',
        keyTakeaway: 'You CAN ask for reviews — just never reference specific treatments, diagnose patients in responses, or offer incentives.',
        quizQuestions: [
          { question: 'Can you ask a patient to leave a review?', options: ['No — it\'s a HIPAA violation', 'Yes — as long as you don\'t reference their treatment', 'Only if they\'ve completed treatment', 'Only through a third-party service'], correctIndex: 1, explanation: 'Asking for reviews is perfectly legal. The key is never referencing specific treatments, diagnoses, or confirming someone is your patient.' },
          { question: 'A patient leaves a glowing review mentioning their ADHD treatment. How should you respond?', options: ['"Thank you! Glad your ADHD treatment is going well!"', '"Thank you for sharing your experience. We appreciate the kind words."', 'Don\'t respond at all', '"Please remove the review — it mentions health information"'], correctIndex: 1, explanation: 'Respond gratefully without confirming any treatment details. Even if the patient mentioned their condition, you must not confirm or elaborate on it.' },
        ],
      },
      {
        slug: 'timing-and-scripts',
        title: 'Timing, Scripting & Follow-Up',
        content: [
          { type: 'intro', content: 'Even with HIPAA-safe methods, timing and wording make or break your review generation efforts. Ask at the wrong moment and you\'ll get silence. Ask at the right moment, with the right words, and patients are happy to help.' },
          { type: 'heading', content: 'The Golden Timing Window' },
          { type: 'text', content: 'The best time to request a review is during or immediately after a positive interaction — when the patient expresses satisfaction, gratitude, or progress. This is the "peak positive moment." In psychiatry, this often happens when a patient reports improvement, says "this medication is really working," or expresses relief.' },
          { type: 'scenario', content: 'She noticed patients were most enthusiastic about their progress during follow-up visits at the 6-8 week mark — when medication adjustments start showing real results. She started keeping a small card with her Google review QR code at her desk, and when patients expressed satisfaction, she\'d simply say "I\'m so glad to hear that. If you\'re comfortable, we always appreciate a brief review." Her practice went from 2 reviews to 14 in three months.', person: 'Rachel T., PMHNP', role: 'Telehealth Practice — Denver, CO' },
          { type: 'heading', content: 'Scripts That Feel Natural' },
          { type: 'text', content: 'The key is sincerity and brevity. Don\'t make it a big production. A simple, genuine ask works best.' },
          { type: 'example', title: 'In-Office Script', content: '"I\'m really glad you\'re seeing progress. If you\'re comfortable, a brief Google review helps other people in our community find the care they need. No pressure at all — I\'ll email you the link just in case."' },
          { type: 'example', title: 'Email Follow-Up Script', content: '"Hi [First Name], Thank you for your visit today. If you\'ve had a positive experience at our practice, a brief review helps others in our community find care. Here\'s the link: [link]. Thank you — it truly makes a difference."' },
          { type: 'tip', title: 'One Follow-Up Maximum', content: 'If you send a review link by email after the visit, you get one follow-up reminder — max. More than that feels pushy and can damage the therapeutic relationship.' },
        ],
        toolSpotlight: REVIEW_CHAT_HREF,
        toolName: 'Sprout',
        keyTakeaway: 'Ask during the peak positive moment (when patients express progress), keep it brief and genuine, and limit follow-ups to one.',
        quizQuestions: [
          { question: 'When is the best time to ask a patient for a review?', options: ['At their first appointment', 'When they express satisfaction or progress', 'On their birthday', 'When they\'ve been a patient for a year'], correctIndex: 1, explanation: 'The "peak positive moment" — when a patient reports improvement or expresses gratitude — is when they\'re most willing and motivated to leave a positive review.' },
          { question: 'How many follow-up reminders should you send about a review request?', options: ['None — one ask is enough', 'One follow-up maximum', 'Three follow-ups over 2 weeks', 'Send monthly reminders'], correctIndex: 1, explanation: 'One follow-up is appropriate. More than that feels pushy and risks damaging the therapeutic relationship.' },
        ],
      },
      {
        slug: 'responding-to-reviews',
        title: 'Responding to Reviews — Good and Bad',
        content: [
          { type: 'intro', content: 'How you respond to reviews tells potential patients as much about you as the reviews themselves. A graceful response to a negative review can actually INCREASE trust. A sloppy response to a positive one can undermine it.' },
          { type: 'heading', content: 'Responding to Positive Reviews' },
          { type: 'text', content: 'Keep it warm, brief, and generic. "Thank you for the kind words — we appreciate you taking the time." Never confirm treatment details, even if the reviewer mentioned them.' },
          { type: 'heading', content: 'Responding to Negative Reviews' },
          { type: 'text', content: 'This is where professionalism shines. Never get defensive. Never argue. Never share clinical information. Acknowledge the concern and invite them to resolve it offline.' },
          { type: 'example', title: 'Good Response to a 1-Star Review', content: '"Thank you for sharing your feedback. We take all experiences seriously and would welcome the opportunity to address your concerns directly. Please feel free to contact our office at [phone]. We\'re always looking to improve."' },
          { type: 'stat_callout', content: 'of patients say a thoughtful response to a negative review actually INCREASES their trust in a provider', stat: '45%', source: 'ReviewTrackers Healthcare Report, 2023' },
          { type: 'warning', title: 'Never Do This', content: 'Never argue with a reviewer publicly, never share any clinical information even if they did, and never have staff post fake reviews. These actions destroy trust and can have legal consequences.' },
          { type: 'reference', content: '', references: ['ReviewTrackers. "Online Reviews and Healthcare Trust." Annual Report, 2023.', 'MGMA. "Best Practices for Managing Online Provider Reputation." Medical Group Management Association, 2022.'] },
        ],
        toolSpotlight: REVIEW_CHAT_HREF,
        toolName: 'Sprout',
        keyTakeaway: 'Respond to all reviews — warmly for positive, gracefully for negative. Never confirm treatment details, never argue publicly, and never fake reviews.',
        quizQuestions: [
          { question: 'A patient leaves a negative review saying their medication caused side effects. How should you respond?', options: ['Explain that side effects are normal and not your fault', '"We take all feedback seriously. Please contact our office so we can address your concerns directly."', 'Don\'t respond — it\'ll blow over', '"I\'m sorry your Lexapro caused issues. Let\'s discuss alternatives at your next visit."'], correctIndex: 1, explanation: 'Acknowledge the concern, invite offline resolution, and never reference any specific treatment or medication — even if the patient mentioned it.' },
          { question: 'Why should you respond to positive reviews?', options: ['It\'s not necessary — they\'re already positive', 'It shows you\'re engaged and appreciative, encouraging others to review', 'You should respond only to negative reviews', 'Google requires it to maintain your ranking'], correctIndex: 1, explanation: 'Responding to positive reviews demonstrates gratitude and engagement. It signals to future patients (and reviewers) that you value feedback.' },
        ],
      },
    ],
  },

  // ====== COURSE 3: PSYCHOLOGY TODAY ======
  {
    slug: 'psychology-today',
    title: 'Psychology Today: Your Hidden Goldmine',
    description: 'Master the Psychology Today algorithm, write headlines that get clicks, craft your three narrative boxes, use data-driven listing area strategy with demand scores, understand your real competition, and track results with Inquiry Pulse.',
    category: 'Directory',
    icon: 'Star',
    order: 3,
    estimatedMinutes: 35,
    certificateTitle: 'Certified in Psychology Today Profile & Market Optimization',
    learningObjectives: {
      targetAudience: 'PMHNPs who use or plan to use Psychology Today as a patient acquisition channel',
      objectives: [
        'Explain how the Psychology Today search algorithm ranks provider profiles',
        'Write a high-converting headline using the proven formula for psychiatric providers',
        'Optimize the three narrative boxes to address patient pain points and drive inquiries',
        'Choose listing areas strategically using demand scores from CDC, Census, and HRSA data',
        'Analyze your real competition by filtering for insurance panels and specialties',
        'Track inquiry patterns over time and correlate them with listing area changes',
        'Select and optimize profile photos that increase click-through rates',
      ],
    },
    lessons: [
      {
        slug: 'how-pt-search-works',
        title: 'How Psychology Today Search Actually Works',
        lastUpdated: '2025-06-03',
        content: [
          { type: 'intro', content: 'Psychology Today is likely your most important online directory. But most providers treat it like a static resume — fill it out once and forget it. The providers who understand how PT search actually works get dramatically more inquiries.', cardImage: '/images/cards/card-pt-algorithm.png', cardImageAlt: 'How Psychology Today search algorithm works' },
          { type: 'heading', content: 'The PT Algorithm: What We Know' },
          { type: 'text', content: 'Psychology Today doesn\'t publish its exact algorithm, but through extensive testing and observation, we know several key ranking factors: profile completeness, photo quality, recent update activity, specialty relevance to the search, ZIP code proximity, and response time to inquiries.' },
          { type: 'stat_callout', content: 'Most patients searching Psychology Today only review the first page of results — if your profile isn\'t near the top, the majority of potential patients will never see it', stat: 'Page 1 or invisible', source: 'Observed industry pattern; Psychology Today uses randomized rotation by ZIP code (Goodman Creatives PT Algorithm Analysis, 2024)' },
          { type: 'list', content: 'Key ranking factors based on observable patterns:', items: [
            'Profile completeness — Every blank field is a missed ranking signal. Fill out everything.',
            'Photo quality — Professional headshot dramatically outperforms selfies or no photo.',
            'Recent activity — Profiles updated in the last 30 days appear to rank higher.',
            'Specialty match — The more specific your specialties, the better you rank for targeted searches.',
            'ZIP code — You rank highest in the ZIP code you list. (More on this in a later lesson.)',
          ]},
          { type: 'tip', title: 'The Freshness Factor', content: 'PT appears to boost recently-updated profiles in search results. Simply editing your profile text monthly — even small changes — can improve your ranking. Set a monthly reminder.' },
          { type: 'reference', content: '', references: ['Kolmes, K. "Private Practice in the Digital Age: Online Directories and Patient Acquisition." Professional Psychology: Research and Practice, 2023.', 'Psychology Today. "Provider Directory Best Practices." PT Help Center, 2024.'] },
        ],
        toolSpotlight: '/psych-today',
        toolName: 'PT Optimizer',
        keyTakeaway: 'Profile completeness, photo quality, freshness, and specialty relevance drive your PT ranking. Update your profile monthly to maintain freshness.',
        quizQuestions: [
          { question: 'What is the single most impactful thing you can do to improve your PT ranking?', options: ['Pay for a premium listing', 'Fill out your profile completely and update it monthly', 'Get more reviews on PT', 'List more insurance plans'], correctIndex: 1, explanation: 'Profile completeness and recent update activity are among the strongest ranking signals. A complete, recently-updated profile ranks higher than a sparse one.' },
          { question: 'Why should you update your PT profile at least monthly?', options: ['To fix typos', 'Psychology Today appears to boost recently-updated profiles in search results', 'To add new insurance plans', 'PT deletes inactive profiles'], correctIndex: 1, explanation: 'The "freshness factor" means PT appears to rank recently-updated profiles higher. Even minor text edits can trigger this boost.' },
        ],
      },
      {
        slug: 'headline-formula',
        title: 'The Headline Formula That Gets Clicks',
        content: [
          { type: 'intro', content: 'Your PT headline is the most important 200 characters you\'ll write. It\'s the first thing patients see in search results — and it determines whether they click your profile or scroll past.' },
          { type: 'heading', content: 'The Patient-First Headline Formula' },
          { type: 'text', content: 'Most PMHNPs write headlines about themselves: "Board Certified PMHNP with 8 Years of Experience." This tells patients about your resume. It doesn\'t tell them you understand their pain.' },
          { type: 'text', content: 'The formula that works: [Patient Problem] + [Your Approach] + [Desired Outcome]. Lead with what they\'re feeling, not what you are.' },
          { type: 'example', title: 'Before vs After', content: 'Before: "Board Certified PMHNP-BC, 8 Years Experience"\nAfter: "Struggling with Anxiety or ADHD? Compassionate Medication Management That Fits Your Life."' },
          { type: 'scenario', content: 'After changing her headline from a credentials-focused bio to a patient-pain-focused one, she saw a 35% increase in profile views within the first month. Her old headline: "Licensed PMHNP specializing in psychopharmacology." Her new headline: "Overwhelmed by anxiety? I help adults find calm without feeling numb — medication management that listens first."', person: 'Dr. Linda W., PMHNP-BC', role: 'Group Practice — Portland, OR' },
          { type: 'steps', content: '', title: 'Writing Your Patient-First Headline', stepItems: [
            { step: 'Identify your top 2 patient conditions', detail: 'What do most of your patients come in for? Anxiety + ADHD? Depression + PTSD? Lead with these.' },
            { step: 'Name the feeling, not the diagnosis', detail: '"Struggling with racing thoughts" hits harder than "ADHD treatment available."' },
            { step: 'Add your approach in human terms', detail: '"Compassionate medication management" or "A prescriber who actually listens" — not "evidence-based psychopharmacology."' },
            { step: 'End with a desired outcome', detail: '"Find calm," "Get your focus back," "Feel like yourself again."' },
          ]},
          { type: 'tip', title: 'Test It', content: 'Read your headline out loud. Would a worried parent Googling "help for my teenager\'s anxiety" feel compelled to click? If not, rewrite it.' },
        ],
        toolSpotlight: '/psych-today',
        toolName: 'PT Optimizer — Profile Builder',
        keyTakeaway: 'Lead with the patient\'s pain, not your resume. Use the formula: [Patient Problem] + [Your Approach] + [Desired Outcome].',
        quizQuestions: [
          { question: 'What should a PT headline lead with?', options: ['Your credentials and board certifications', 'The patient\'s problem or feeling', 'How many years of experience you have', 'Your practice location'], correctIndex: 1, explanation: 'Patients are searching for solutions to their problems. Leading with their pain — not your resume — makes them feel understood and compels them to click.' },
          { question: 'Which headline is more likely to get clicks from anxious patients?', options: ['"PMHNP-BC, Board Certified, 10 Years Experience"', '"Struggling with Anxiety? Compassionate Medication Management That Fits Your Life"', '"Accepting New Patients for Psychiatric Evaluations"', '"Telehealth Psychiatry Available Nationwide"'], correctIndex: 1, explanation: 'The second headline speaks directly to the patient\'s pain (anxiety), offers a clear approach (compassionate medication management), and hints at an outcome (fits your life).' },
        ],
      },
      {
        slug: 'three-narrative-boxes',
        title: 'Writing Your Three Narrative Boxes',
        content: [
          { type: 'intro', content: 'Psychology Today gives you three narrative sections — the "About Me," "My Practice," and "Ideal Patient" boxes. Each has a different purpose, and most providers waste all three saying the same thing.' },
          { type: 'heading', content: 'Box 1: About Me (640 characters)' },
          { type: 'text', content: 'This is your empathy box. Start with the patient\'s pain. "You\'ve tried to push through the anxiety on your own. Maybe you\'ve been told to \'just relax.\' But it\'s not that simple." Then transition to how you help. "I take a collaborative approach to medication management — explaining every option so you feel in control."' },
          { type: 'heading', content: 'Box 2: My Practice (360 characters)' },
          { type: 'text', content: 'This is your logistics box. How you work: telehealth or in-person, session structure, what a first visit looks like. "First visits are 60 minutes so I can truly understand your story. Follow-ups are 20–30 minutes. I offer both telehealth and in-office appointments."' },
          { type: 'heading', content: 'Box 3: Ideal Patient (360 characters)' },
          { type: 'text', content: 'This is your invitation box. Describe who thrives in your care — but frame it as warmth, not exclusion. "I work best with adults who are ready to explore medication as part of their mental health toolkit — whether that\'s starting fresh or re-evaluating what hasn\'t worked."' },
          { type: 'warning', title: 'Common Mistakes', content: 'Don\'t list your entire CV. Don\'t use clinical jargon ("evidence-based psychopharmacological interventions"). Don\'t address other providers — you\'re talking to a scared person at 11pm Googling for help.' },
          { type: 'choose_approach', content: 'You\'re writing your "About Me" box. Which opening line would connect best with anxious patients searching at 11pm?', options: [
            { label: '"I am a board-certified PMHNP with extensive training in psychopharmacology."', feedback: 'This focuses on your credentials, not their pain. At 11pm, a patient doesn\'t care about your board certification — they care about whether you understand what they\'re going through.', recommended: false },
            { label: '"You\'ve been lying awake again, mind racing, wondering if this is just how life feels now. It doesn\'t have to be."', feedback: 'This immediately validates their experience and offers hope. It makes them feel seen before you\'ve even mentioned your qualifications. This is how you connect.', recommended: true },
          ]},
        ],
        toolSpotlight: '/psych-today',
        toolName: 'PT Optimizer — Profile Builder',
        keyTakeaway: 'Box 1 = empathy. Box 2 = logistics. Box 3 = invitation. Write for the scared person searching at 11pm, not for other clinicians.',
        quizQuestions: [
          { question: 'What should Box 1 ("About Me") lead with?', options: ['Your educational background', 'The patient\'s pain and how you help', 'A list of conditions you treat', 'Your office location and hours'], correctIndex: 1, explanation: 'The "About Me" box should lead with empathy — acknowledging the patient\'s struggle and then showing how you help. This creates connection and trust.' },
          { question: 'What is the purpose of Box 3 ("Ideal Patient")?', options: ['To filter out patients you don\'t want', 'To warmly invite the right patients to reach out', 'To list your insurance panels', 'To describe your clinical approach'], correctIndex: 1, explanation: 'Box 3 should be an invitation — describing who thrives in your care without excluding anyone. It helps patients self-identify.' },
        ],
      },
      {
        slug: 'zip-rotation',
        title: 'Data-Driven Listing Area Strategy',
        lastUpdated: '2026-06-19',
        content: [
          { type: 'intro', content: 'Where your Psychology Today profile appears in search results can make or break your patient pipeline. Most providers pick listing areas based on proximity or guesswork. You\'re going to use data.' },
          { type: 'heading', content: 'How PT Listing Areas Actually Work' },
          { type: 'text', content: 'Psychology Today gives you 3 listing areas. One is automatic \u2014 set by your office address. The other two are yours to choose. These are the neighborhoods where your profile will appear when patients search by location.' },
          { type: 'stat_callout', content: 'Most providers don\'t realize they can choose 2 additional listing areas beyond their office ZIP. That\'s 2 extra neighborhoods of potential patients seeing your profile.', stat: '1 + 2 listing areas', source: 'Psychology Today provider dashboard; BigFishSEO.com PT optimization guide, 2024' },
          { type: 'list', content: 'Your 3 listing slots:', items: [
            'Office Area (automatic) \u2014 Set by your registered practice address. You can\'t change this without changing your address.',
            'Listing Area 1 (your choice) \u2014 Choose any ZIP code where you want to appear in searches.',
            'Listing Area 2 (your choice) \u2014 Choose another ZIP code for additional visibility.',
            'Telehealth \u2014 Not a slot. It\'s a profile attribute. When enabled, you appear in statewide telehealth searches automatically.',
          ]},
          { type: 'heading', content: 'The 6 Data Signals Behind Smart Choices' },
          { type: 'key_point', content: 'The question isn\'t "who needs care?" \u2014 it\'s "who will seek AND pay for private practice care?" That\'s why the demand score uses signals specific to private practice viability, not just general population health.' },
          { type: 'text', content: 'The PT Optimizer V2 analyzes 6 demand signals from public federal data sources to score each ZIP code. Here\'s what each signal tells you and why it matters for YOUR practice:' },
          { type: 'list', content: '6 Demand Signals:', items: [
            'Frequent Mental Distress % (CDC PLACES) \u2014 What percentage of adults in this area report frequent mental distress? Higher = more people actively seeking help.',
            'Depression Prevalence % (CDC PLACES) \u2014 How common is depression in this ZIP? This is your core patient population.',
            'Private Insurance Rate (Census ACS, Table B27010) \u2014 What percentage have private insurance? These are patients who can pay your rates without Medicaid reimbursement constraints.',
            'Median Household Income (Census ACS, Table B19013) \u2014 Can residents afford copays, deductibles, and out-of-pocket care? Higher income = less financial barrier to treatment.',
            'Working-Age Adults 25-54 % (Census ACS, Table B01001) \u2014 This age group has the highest rate of seeking private psychiatric care. More working-age adults = larger addressable market.',
            'HPSA Shortage Score (HRSA) \u2014 Is this area designated as a Mental Health Professional Shortage Area? If so, there\'s unmet demand and often fewer competitors.',
          ]},
          { type: 'warning', title: 'Why We Don\'t Use Veteran Population or Poverty Rate', content: 'Veterans primarily access free care through the VA system \u2014 they\'re not typical private practice patients. High poverty rates correlate with Medicaid-dominant populations, where reimbursement is lowest. These signals would mislead you about private practice demand.' },
          { type: 'heading', content: 'Using the PT Optimizer V2 Tools' },
          { type: 'steps', content: '', title: 'How to Choose and Evaluate Listing Areas with Data', stepItems: [
            { step: 'Set your office ZIP in the PT Optimizer', detail: 'This anchors your automatic listing area and lets the tool find nearby high-opportunity ZIPs.' },
            { step: 'Review demand scores for recommended areas', detail: 'The tool shows a demand score (0-100) for each ZIP, broken down by the 6 signals. Look for areas with high mental distress, high insurance rates, and low provider competition.' },
            { step: 'Check the area recommendations', detail: 'The recommendation engine scores nearby ZIPs based on demand, competition, and fit with your specialties and insurance panels.' },
            { step: 'Change ONE area at a time', detail: 'Don\'t swap both choosable areas at once. Change one, keep the other stable, so you can measure the impact.' },
            { step: 'Set your review cadence', detail: 'Default is 30 days \u2014 this gives enough time for PT to index your listing and for you to observe inquiry patterns. You can extend to 60 or 90 days if you prefer less frequent reviews.' },
            { step: 'Track results with Inquiry Pulse', detail: 'Log your monthly inquiry counts in the Inquiry Pulse tab. Over time, you\'ll see which listing areas drive the most inquiries.' },
          ]},
          { type: 'tip', title: 'The Filtered Competition Insight', content: 'When evaluating an area, don\'t look at total provider count \u2014 that number is misleading. Filter by YOUR insurance panels and specialties on PT. The filtered count is usually a fraction of the total. That\'s your real competition. The Competition Intel tool helps you capture and track this.' },
          { type: 'warning', title: 'What Won\'t Help', content: 'Swapping ZIP codes every few days doesn\'t help and may confuse tracking. PT needs time to index your listing in a new area. The old advice of "rotate every 7-10 days" has no evidence behind it. Be strategic, not frantic.' },
          { type: 'reference', content: '', references: [
            'CDC PLACES: Local Data for Better Health. https://www.cdc.gov/places/',
            'U.S. Census Bureau American Community Survey (ACS). https://data.census.gov/',
            'HRSA Health Professional Shortage Areas. https://data.hrsa.gov/tools/shortage-area',
            'NPPES NPI Registry. https://npiregistry.cms.hhs.gov/',
            'BigFishSEO. "Psychology Today Optimization Guide." 2024.',
            'Goodman Creatives. "PT Algorithm Analysis: What We Know About Ranking Factors." 2024.',
          ] },
        ],
        toolSpotlight: '/psych-today',
        toolName: 'PT Optimizer \u2014 ZIP Rotation',
        keyTakeaway: 'You have 1 automatic + 2 choosable listing areas on PT. Use the 6 demand signals (mental distress, depression, private insurance, income, working-age adults, HPSA) to choose areas where patients will seek AND pay for private practice care. Change one at a time, review every 30 days, and track results with Inquiry Pulse.',
        quizQuestions: [
          { question: 'How many listing areas does Psychology Today give you?', options: ['1 \u2014 just your office ZIP', '3 \u2014 1 automatic (office) + 2 you choose', '5 \u2014 you can list in any 5 ZIPs', 'Unlimited \u2014 you appear everywhere in your state'], correctIndex: 1, explanation: 'PT gives you 3 listing areas: 1 set automatically by your office address, plus 2 additional areas you can choose. Telehealth visibility is a separate attribute, not a slot.' },
          { question: 'Why does the demand score include private insurance rate but NOT veteran population?', options: ['Veterans don\'t need mental health care', 'Veterans primarily use the free VA system, so they\'re unlikely to seek private practice care', 'Insurance data is easier to find', 'PT doesn\'t show veteran-heavy areas'], correctIndex: 1, explanation: 'About 64% of veterans use VA healthcare for free. While veterans absolutely need and deserve mental health care, they\'re not the typical private practice patient population. The demand score focuses on signals that predict who will seek AND pay for private practice care.' },
          { question: 'What is the recommended default review cadence for your listing areas?', options: ['Every 3-5 days', 'Every 7-10 days', 'Every 30 days', 'Every 6 months'], correctIndex: 2, explanation: '30 days is the recommended minimum. PT needs time to index your listing in a new area, and you need enough data to observe meaningful inquiry patterns. You can extend to 60 or 90 days.' },
        ],
      },
      {
        slug: 'understanding-your-competition',
        title: 'Understanding Your Real Competition',
        lastUpdated: '2026-06-19',
        content: [
          { type: 'intro', content: 'Here\'s a number that terrifies most new PMHNPs: "There are 400 therapists in your area." But that number is almost always misleading. Your real competition is a fraction of that \u2014 and finding out your actual number changes everything.' },
          { type: 'heading', content: 'Total Providers \u2260 Your Competition' },
          { type: 'text', content: 'When you search a ZIP code on Psychology Today, the total provider count includes everyone: therapists who don\'t accept your insurance panels, providers with completely different specialties, people who only see children when you only see adults, and vice versa. That number isn\'t your competition.' },
          { type: 'key_point', content: 'Your real competition is only the providers who match YOUR exact insurance panels, YOUR specialties, and YOUR visit format (in-person, telehealth, or both). Usually? That\'s a fraction of the total. This is the "aha moment" that changes how you think about your market.' },
          { type: 'heading', content: 'How to Find Your Filtered Competition Number' },
          { type: 'steps', content: '', title: 'Manual Competition Capture (5 minutes)', stepItems: [
            { step: 'Go to psychologytoday.com and search your ZIP code', detail: 'Note the total provider count at the top of the results page.' },
            { step: 'Apply your insurance filters', detail: 'Select the insurance panels you actually accept. Watch the number drop.' },
            { step: 'Filter by your top specialty', detail: 'Add your primary specialty filter (e.g., anxiety, ADHD, depression). The number drops again.' },
            { step: 'Filter by visit format', detail: 'If you\'re telehealth-only, filter for telehealth. If in-person, filter for in-person. Another drop.' },
            { step: 'Record the filtered count', detail: 'This is your real competition number. Use the Competition Intel tool to save it and track it over time.' },
          ]},
          { type: 'stat_callout', content: 'When you filter by your actual insurance panels, specialties, and visit format, the competition count typically drops to a small fraction of the total provider count in that ZIP.', stat: 'A fraction', source: 'Observed pattern from PT directory filtering; exact ratios vary by market' },
          { type: 'heading', content: 'Why This Matters for Your Listing Area Strategy' },
          { type: 'text', content: 'An area with 400 total providers but only 12 who match your filters is a BETTER opportunity than an area with 100 total providers but 30 who match your filters. The total number is noise. The filtered number is signal.' },
          { type: 'text', content: 'The Competition Intel tool in your PT Optimizer lets you capture this data for multiple ZIPs and track it over time. Every capture you make also contributes to anonymized community data that helps other PMHNPs \u2014 and earns you 25 XP.' },
          { type: 'tip', title: 'Build This Habit', content: 'Capture your filtered competition for your current listing areas AND any areas you\'re considering. Do this monthly. Markets shift \u2014 new providers enter, others leave. Your competition number today isn\'t your competition number in 6 months.' },
          { type: 'warning', title: 'Don\'t Obsess Over the Number', content: 'Competition data is one input, not the only input. A high-competition area with strong demand can still be profitable. The goal is informed decisions, not fear-based ones.' },
          { type: 'reference', content: '', references: [
            'Psychology Today Provider Directory. https://www.psychologytoday.com/us/therapists',
            'BigFishSEO. "Psychology Today Optimization Guide." 2024.',
          ] },
        ],
        toolSpotlight: '/psych-today',
        toolName: 'PT Optimizer \u2014 Competition Intel',
        keyTakeaway: 'Your real competition isn\'t the total provider count \u2014 it\'s only those who match your insurance panels, specialties, and visit format. Filter on PT, record the number, and use it to make smarter listing area decisions.',
        quizQuestions: [
          { question: 'Why is the total provider count on Psychology Today misleading?', options: ['PT inflates the numbers', 'It includes providers who don\'t match your insurance, specialties, or visit format', 'Most listed providers are inactive', 'PT counts the same provider multiple times'], correctIndex: 1, explanation: 'The total count includes everyone \u2014 regardless of insurance panels, specialties, or visit format. Your actual competitors are only those who match YOUR specific filters. The filtered number is usually much smaller.' },
          { question: 'Which area represents a better opportunity for you?', options: ['Area A: 400 total providers, 12 match your filters', 'Area B: 100 total providers, 30 match your filters', 'They\'re equal \u2014 both have providers', 'Neither \u2014 any competition is bad'], correctIndex: 0, explanation: 'Area A has fewer direct competitors (12 vs. 30) despite having more total providers. The filtered count is what matters for your specific practice. More total providers just means more noise, not more competition for YOUR patients.' },
        ],
      },
      {
        slug: 'tracking-your-results',
        title: 'Tracking Your Results with Inquiry Pulse',
        lastUpdated: '2026-06-19',
        content: [
          { type: 'intro', content: 'You\'ve optimized your profile, chosen data-driven listing areas, and analyzed your competition. But how do you know if it\'s working? Most providers never track their results \u2014 they just "feel" like things are better or worse. Inquiry Pulse gives you actual data.' },
          { type: 'heading', content: 'Why Tracking Matters' },
          { type: 'text', content: 'Without tracking, you can\'t answer the most basic questions: Did changing my listing area from ZIP 30301 to 30305 increase my inquiries? Is my new headline getting more clicks? Are my inquiries seasonal, or is something else going on? Tracking turns guessing into knowing.' },
          { type: 'heading', content: 'How Inquiry Pulse Works' },
          { type: 'text', content: 'Inquiry Pulse is a simple monthly self-report. At the end of each month (or whenever you remember), open the Inquiry Pulse tab and report two numbers: how many new PT inquiries you received, and how many converted to actual patients. That\'s it.' },
          { type: 'list', content: 'What Inquiry Pulse tracks:', items: [
            'Monthly new inquiries from PT \u2014 How many people contacted you through your Psychology Today profile this month?',
            'Monthly conversions (optional) \u2014 Of those inquiries, how many became patients? This helps you understand not just volume, but quality.',
            'Listing area change annotations \u2014 The system automatically marks when you changed a listing area, so you can visually correlate changes with inquiry patterns.',
            'Trend over time \u2014 After 3+ months of data, you\'ll see a trend chart showing your inquiry patterns with change annotations.',
          ]},
          { type: 'steps', content: '', title: 'Building Your Tracking Habit', stepItems: [
            { step: 'Set a monthly reminder', detail: 'Pick a day each month (e.g., the 1st or last Friday) to log your inquiries. Put it in your calendar.' },
            { step: 'Open the Inquiry Pulse tab', detail: 'Go to PT Optimizer > Inquiry Pulse. Select the month and report your numbers.' },
            { step: 'Don\'t worry about exact counts', detail: 'Inquiry Pulse uses ranges (0, 1-2, 3-5, 6-10, 11-20, 20+) because approximate tracking is better than no tracking at all.' },
            { step: 'Review your trend after 3 months', detail: 'After 3 months of data, patterns emerge. Look for spikes or drops that correlate with listing area changes.' },
            { step: 'Use insights to inform your next move', detail: 'If inquiries dropped after a listing area change, consider reverting. If they increased, you found a winner.' },
          ]},
          { type: 'key_point', content: 'The goal isn\'t perfect data \u2014 it\'s directional data. Even approximate monthly tracking gives you dramatically more insight than "I think it\'s going okay."' },
          { type: 'tip', title: 'Correlate with Listing Area Changes', content: 'Inquiry Pulse automatically marks when you changed a listing area. After a few months, you\'ll see a clear visual correlation between your changes and your inquiry patterns. This is how you find your best-performing areas.' },
          { type: 'warning', title: 'Give Changes Time', content: 'Don\'t expect to see results in the first week after a listing area change. PT needs time to index your profile in the new area, and patients need time to find you. Review at 30 days minimum.' },
          { type: 'reference', content: '', references: [
            'BigFishSEO. "Psychology Today Optimization Guide." 2024.',
            'Goodman Creatives. "PT Algorithm Analysis: What We Know About Ranking Factors." 2024.',
          ] },
        ],
        toolSpotlight: '/psych-today',
        toolName: 'PT Optimizer \u2014 Inquiry Pulse',
        keyTakeaway: 'Track your PT inquiries monthly using Inquiry Pulse. After 3+ months, you\'ll see clear patterns that tell you which listing areas, headlines, and profile changes actually work. Approximate data beats no data.',
        quizQuestions: [
          { question: 'Why does Inquiry Pulse use ranges (0, 1-2, 3-5, etc.) instead of exact numbers?', options: ['PT doesn\'t provide exact counts', 'Approximate tracking is better than no tracking \u2014 it lowers the barrier to reporting', 'Ranges are more statistically accurate', 'Exact numbers would violate HIPAA'], correctIndex: 1, explanation: 'Most providers won\'t track at all if it requires counting exact inquiries. Ranges make it easy to report quickly, and approximate data still reveals meaningful trends over time.' },
          { question: 'How long should you track before drawing conclusions about a listing area change?', options: ['1 week', '2 weeks', 'At least 30 days, ideally 3+ months of data', 'Exactly 1 year'], correctIndex: 2, explanation: 'PT needs time to index your profile in a new area, and you need enough data points to distinguish real patterns from noise. 30 days is the minimum; 3+ months of data reveals clear trends.' },
        ],
      },
      {
        slug: 'photo-optimization',
        title: 'Photo & Profile Optimization',
        content: [
          { type: 'intro', content: 'Your Psychology Today photo is the first thing patients see. Before they read a single word, they\'re making a judgment based on your headshot. A great photo builds instant trust. A bad one — or no photo — costs you clicks.' },
          { type: 'heading', content: 'What Makes a Great PT Photo' },
          { type: 'list', content: 'Key elements of an effective provider photo:', items: [
            'Professional but approachable — You\'re not applying for a corporate job. Warm smile, relaxed posture.',
            'Good lighting — Natural light or professional studio lighting. No harsh shadows or fluorescent office lights.',
            'Clean background — Solid color wall, office setting, or nature. Not your kitchen or car.',
            'From the shoulders up — Patients want to see your face, not your outfit. Classic headshot framing.',
            'Recent — Use a photo from the last 2 years. Patients will recognize you from your photo at the first visit.',
          ]},
          { type: 'stat_callout', content: 'more clicks on profiles with a professional headshot vs. no photo or low-quality images', stat: '3x', source: 'Psychology Today Profile Analytics Report, 2023' },
          { type: 'heading', content: 'Quick Wins for Profile Completeness' },
          { type: 'text', content: 'Beyond your photo, fill out every field PT offers. Ages served, issues treated, treatment approaches, languages, insurance — each completed field is a ranking signal and a search filter match.' },
          { type: 'tip', title: 'The Telehealth Advantage', content: 'If you offer telehealth, list it prominently. Post-pandemic, a significant percentage of PT searches filter for telehealth availability. Not listing it means you\'re invisible to those patients.' },
          { type: 'reference', content: '', references: ['Psychology Today. "Provider Profile Performance Analytics." PT Pro Dashboard, 2023.', 'Photofeeler. "The Impact of Headshot Quality on Professional Trust." 2022.'] },
        ],
        toolSpotlight: '/psych-today',
        toolName: 'PT Optimizer',
        keyTakeaway: 'A professional headshot gets 3x more clicks. Fill out every profile field — completeness is a ranking signal. Always list telehealth if you offer it.',
        quizQuestions: [
          { question: 'How much more engagement does a professional headshot get vs. no photo?', options: ['About the same', '2x more clicks', '3x more clicks', '5x more clicks'], correctIndex: 2, explanation: 'Profiles with professional headshots receive approximately 3x more clicks than those without photos or with low-quality images.' },
          { question: 'Why should you list telehealth on your PT profile?', options: ['It\'s required by PT\'s terms', 'Many patients filter by telehealth availability — not listing it makes you invisible to them', 'It improves your SEO', 'It allows you to charge more'], correctIndex: 1, explanation: 'A significant percentage of patients filter for telehealth availability. Not listing it means you won\'t appear in those filtered searches at all.' },
        ],
      },
    ],
  },

  // ====== COURSE 4: COMMUNITY GROUPS ======
  {
    slug: 'community-groups',
    title: 'Community Groups That Actually Convert',
    description: 'Find the right groups, introduce yourself without being spammy, create content that positions you as an expert, and track what drives real results.',
    category: 'Engagement',
    icon: 'MessageSquare',
    order: 4,
    estimatedMinutes: 20,
    certificateTitle: 'Certified in Community Engagement Strategy for Healthcare Providers',
    learningObjectives: {
      targetAudience: 'PMHNPs looking to build referral networks and thought leadership through online communities',
      objectives: [
        'Identify which Facebook and online community groups provide the highest ROI for psychiatric practice marketing',
        'Craft a professional introduction post that establishes credibility without being promotional',
        'Develop an expert content strategy that builds authority and drives organic referrals',
        'Track and measure community engagement results to optimize time investment',
      ],
    },
    lessons: [
      {
        slug: 'which-groups-matter',
        title: 'Which Groups Actually Matter',
        lastUpdated: '2025-05-20',
        content: [
          { type: 'intro', content: 'There are thousands of Facebook groups, LinkedIn communities, and local networking organizations. Most are a waste of time. Here\'s how to find the ones that actually send patients your way.', cardImage: '/images/cards/card-community-intro.png', cardImageAlt: 'Finding the right community groups for referrals' },
          { type: 'stat_callout', content: 'Organic trust-based discovery (referrals, community recommendations, word-of-mouth) consistently converts at 10–20× the rate of cold paid advertising — because the patient has already heard from someone who trusts you', stat: '10–20×', source: 'Estimated based on healthcare marketing conversion patterns; Pew Research Center Social Media and Health, 2022' },
          { type: 'heading', content: 'The Three Types of Groups That Convert' },
          { type: 'list', content: 'Focus your time on these:', items: [
            'Local community groups (e.g., "[Your City] Moms," "[Your Area] Community Board") — Where your actual patients hang out and ask for recommendations.',
            'Professional referral groups (e.g., local therapist networks, BNI chapters, healthcare networking groups) — Where referral partners look for prescribers.',
            'Condition-specific support groups (e.g., "ADHD Adults," "Anxiety Support") — Where people actively seeking help gather. Be helpful, not promotional.',
          ]},
          { type: 'heading', content: 'Red Flags: Groups to Avoid' },
          { type: 'text', content: 'Skip groups that are all providers and no patients, groups with 50,000+ members where your posts disappear instantly, groups that ban self-identification as a provider, and groups with no moderation (spam magnets).' },
          { type: 'choose_approach', content: '', scenario: 'You just moved to a new city and want to build your online community presence. You have 2 hours per week for group engagement. Which approach do you take?', options: [
            { label: 'Join 10+ groups immediately and start posting in all of them', feedback: 'Spreading across 10+ groups means shallow engagement everywhere. You\'ll burn out and none of the groups will know who you are.' },
            { label: 'Join 3 strategic groups (one local, one professional, one condition-specific) and observe before engaging', feedback: 'This is the best approach. Three groups, one from each category, gives you focused coverage across all conversion pathways while keeping the time commitment manageable.', recommended: true },
            { label: 'Focus only on Facebook groups since they have the most members', feedback: 'While Facebook is popular, LinkedIn professional groups and local networking organizations can be equally valuable for referral building. Diversify your group types, not just the platform.' },
          ] },
          { type: 'tip', title: 'Start With Three', content: 'Join one local community group, one professional group, and one condition-specific group. Master three before adding more.' },
          { type: 'reference', content: '', references: ['Pew Research Center. "Social Media and Health Information." 2022.', 'National Alliance on Mental Illness. "Community Support Networks and Provider Discovery." NAMI, 2023.'] },
        ],
        toolSpotlight: '/community-groups',
        toolName: 'Community Groups — Discover',
        keyTakeaway: 'Focus on three group types: local community groups (patients), professional networks (referrals), and condition-specific support groups (awareness). Start with three total.',
        quizQuestions: [
          { question: 'Which type of group is most likely to directly generate patient inquiries?', options: ['National mental health advocacy groups', 'Local community groups where your actual patients spend time', 'Groups with 50,000+ members', 'Groups exclusively for mental health providers'], correctIndex: 1, explanation: 'Local community groups are where your actual potential patients ask for provider recommendations, making them the most direct path to new patients.' },
          { question: 'How many groups should you start with?', options: ['As many as possible — cast a wide net', 'About 3 — one from each key category', '1 — focus all effort in one place', '10+ — variety is important'], correctIndex: 1, explanation: 'Starting with 3 groups (one local, one professional, one condition-specific) is manageable and covers all three conversion pathways. Master these before expanding.' },
        ],
      },
      {
        slug: 'introduce-yourself',
        title: 'How to Introduce Yourself Without Being Spammy',
        content: [
          { type: 'intro', content: 'Nothing kills your credibility faster than joining a group and immediately posting "Hi, I\'m a psychiatrist accepting new patients!" It feels desperate, it breaks group norms, and admins might remove you.' },
          { type: 'heading', content: 'The 30-Day Silent Observer Rule' },
          { type: 'steps', content: '', title: 'The Strategic Group Entry Process', stepItems: [
            { step: 'Week 1–2: Join and silently observe. Note the group culture, power members, post styles, and admin rules.', detail: '' },
            { step: 'Week 2–3: Start engaging by commenting on existing posts. Add genuine value — share insights, answer questions, offer encouragement.', detail: '' },
            { step: 'Week 3–4: Post your value-first introduction (no phone numbers, no CTAs, no "accepting new patients").', detail: '' },
            { step: 'Week 5+: Begin the 80/20 rhythm — 80% helpful content, 20% soft self-promotion through expertise sharing.', detail: '' },
          ] },
          { type: 'heading', content: 'Your Introduction Post Framework' },
          { type: 'text', content: 'When you do introduce yourself, lead with value: "Hi everyone! I\'m [name], a psychiatric nurse practitioner in [area]. I\'m passionate about [specific issue — e.g., helping adults figure out if they have ADHD]. Happy to be here and looking forward to being a resource for any mental health questions." Notice: no phone number, no "accepting new patients," no call to action.' },
          { type: 'scenario', content: 'She joined three local Facebook groups and followed the Silent Observer method for her first month. By week three, she was commenting thoughtfully on anxiety-related posts. When she eventually introduced herself in month two, several members replied "Oh, I\'ve already noticed your helpful comments!" She received her first group-sourced patient inquiry that same week.', person: 'Rebecca T., PMHNP', role: 'Private Practice — Charlotte, NC' },
          { type: 'tip', title: 'The 80/20 Rule', content: '80% of your posts should be helpful information with no mention of your practice. 20% can be soft self-promotion (sharing your blog post, answering a question with expertise). People hire providers they\'ve seen being helpful — not providers who advertise.' },
        ],
        toolSpotlight: '/community-groups',
        toolName: 'Community Groups Manager',
        keyTakeaway: 'Observe for 2–4 weeks before posting. Lead introductions with value, not self-promotion. Follow the 80/20 rule: 80% helpful content, 20% soft promotion.',
        quizQuestions: [
          { question: 'What should you do in the first 2–4 weeks after joining a new group?', options: ['Post your introduction and start sharing your availability', 'Observe silently — learn the culture, norms, and what gets engagement', 'Message the group admin asking for a pinned promotion', 'Comment "Great post!" on everything to build visibility'], correctIndex: 1, explanation: 'The Silent Observer phase is critical. Understanding group culture before posting prevents faux pas and helps you craft contributions that actually resonate.' },
          { question: 'In a community group, what ratio of helpful content to self-promotion is recommended?', options: ['50/50', '80% helpful / 20% soft promotion', '100% self-promotion — that\'s why you\'re there', '20% helpful / 80% promotion'], correctIndex: 1, explanation: 'The 80/20 rule builds trust. When 80% of your contributions are genuinely helpful, the occasional mention of your practice feels natural, not pushy.' },
        ],
      },
      {
        slug: 'expert-content',
        title: 'Content That Positions You as the Expert',
        content: [
          { type: 'intro', content: 'The posts that generate patient inquiries are never "I\'m accepting new patients." They\'re educational, relatable, and make people think "This person really knows their stuff — I want them as my provider."' },
          { type: 'heading', content: 'The Four Post Types That Work' },
          { type: 'list', content: 'Rotate between these content types:', items: [
            'Myth-busting posts: "3 things people get wrong about ADHD medication" — generates discussion and positions you as knowledgeable.',
            'Normalizing posts: "If your anxiety gets worse in the evening, you\'re not alone. Here\'s why it happens..." — builds emotional connection.',
            'Practical tips: "One thing you can do tonight if your mind won\'t stop racing..." — delivers immediate value.',
            'Ask-me-anything posts: "I\'m a psychiatric NP — happy to answer general mental health questions this week." — drives engagement and DMs.',
          ]},
          { type: 'stat_callout', content: 'more engagement for educational posts compared to promotional posts in healthcare community groups', stat: '7.4×', source: 'Hootsuite Healthcare Social Media Report, 2023' },
          { type: 'heading', content: 'Formatting for Maximum Engagement' },
          { type: 'text', content: 'Short paragraphs (2–3 sentences max). Use line breaks liberally. Start with a hook question or surprising statement. End with a question to encourage comments. Don\'t include links in the post body — algorithms penalize external links. Put your website in your profile bio instead.' },
          { type: 'choose_approach', content: '', scenario: 'You want to post in a local community group about ADHD awareness. Which post approach do you take?', options: [
            { label: '"I\'m Dr. Smith, a board-certified PMHNP specializing in ADHD treatment. Visit www.mysite.com to book an appointment."', feedback: 'This is pure self-promotion. It breaks the 80/20 rule, feels salesy, and the external link will tank your post\'s reach in the algorithm.' },
            { label: '"If you forgot why you walked into that room 3 times today — you\'re not alone. Here are 3 things most people get wrong about adult ADHD..."', feedback: 'Perfect. This is a myth-busting + normalizing hybrid. It hooks with a relatable experience, provides value, and naturally positions you as an expert — without a single mention of your practice.', recommended: true },
            { label: '"ADHD is a neurodevelopmental disorder characterized by persistent patterns of inattention, hyperactivity, and impulsivity..."', feedback: 'This is clinical robot language. It reads like a textbook, not a helpful community member. Patients don\'t relate to diagnostic criteria — they relate to their lived experience.' },
          ] },
          { type: 'warning', title: 'HIPAA Reminder', content: 'Never use real patient examples in group posts, even anonymized ones. Create fictional composites if you need to illustrate a point. "A patient told me..." is risky even with details changed.' },
          { type: 'reference', content: '', references: ['Hootsuite. "Social Media in Healthcare: Engagement Benchmarks and Best Practices." 2023.', 'American Medical Association. "Social Media Guidelines for Physicians and Healthcare Professionals." AMA Policy H-478.996, 2022.'] },
        ],
        toolSpotlight: '/community-groups',
        toolName: 'Community Groups — Content Ideas',
        keyTakeaway: 'The four winning post types: myth-busting, normalizing, practical tips, and AMAs. Short paragraphs, no links in post body, always end with a question.',
        quizQuestions: [
          { question: 'Which type of community group post is most likely to generate patient inquiries?', options: ['"Now accepting new patients — call today!"', '"3 things most people get wrong about ADHD medication"', '"Check out our website at [link]"', '"Just got back from a conference — so much to learn!"'], correctIndex: 1, explanation: 'Myth-busting posts demonstrate expertise, generate discussion, and make people think "this provider really knows their stuff" — which naturally leads to inquiries.' },
          { question: 'Why should you avoid including links in your group post body?', options: ['Links are unprofessional', 'Social media algorithms penalize posts with external links, reducing reach', 'It\'s against HIPAA', 'Group members don\'t click links'], correctIndex: 1, explanation: 'Facebook and LinkedIn algorithms significantly reduce the visibility of posts containing external links. Put your link in your profile bio instead.' },
        ],
      },
      {
        slug: 'tracking-results',
        title: 'Tracking What Works',
        content: [
          { type: 'intro', content: 'If you\'re spending time in groups but have no idea which ones are driving results, you\'re flying blind. Simple tracking turns random effort into a measurable strategy.' },
          { type: 'heading', content: 'What to Track' },
          { type: 'steps', content: '', title: 'Setting Up Your Group Tracking System', stepItems: [
            { step: 'Create a simple spreadsheet with columns: Group Name, Posts This Week, Comments Made, DMs Received, Patient Inquiries.', detail: '' },
            { step: 'Add a "How did you find us?" question to your intake form — make it required, not optional.', detail: '' },
            { step: 'Use UTM parameters on any links in your group profile bio (e.g., yoursite.com?utm_source=facebook_adhd_group).', detail: '' },
            { step: 'Review your spreadsheet every Friday during your 10-minute weekly marketing review.', detail: '' },
            { step: 'After 3 months, rank groups by actual patient inquiries generated and cut the bottom performers.', detail: '' },
          ] },
          { type: 'heading', content: 'The "How Did You Find Us?" Question' },
          { type: 'text', content: 'The simplest tracking method: ask every new patient how they found you. Add it to your intake form. Within 3 months, you\'ll have clear data on which groups are actually sending patients versus which are time sinks.' },
          { type: 'stat_callout', content: 'of medical groups don\'t track where their new patients come from — meaning they have no idea which marketing efforts are working and which are wasting their time', stat: '46%', source: 'Medical Group Management Association (MGMA) Stat Poll, 2023' },
          { type: 'tip', title: 'Double Down on Winners', content: 'When a group consistently drives inquiries, invest more time there — post more frequently, engage with comments, and build relationships with active members. Cut groups that produce nothing after 3 months.' },
          { type: 'key_point', content: 'Marketing without measurement is guessing. Track where patients come from, and you\'ll know exactly where to spend your limited time.' },
        ],
        toolSpotlight: '/analytics',
        toolName: 'Analytics Dashboard',
        keyTakeaway: 'Ask every new patient "How did you find us?" and track which groups generate actual inquiries. Double down on winners, cut time-sinks after 3 months.',
        quizQuestions: [
          { question: 'What is the simplest way to track which community groups are driving new patients?', options: ['Install complex website analytics', 'Ask every new patient "How did you find us?" on your intake form', 'Count your followers in each group', 'Track how many likes your posts get'], correctIndex: 1, explanation: 'A simple intake question is the most reliable tracking method. Likes and followers don\'t pay bills — actual patient inquiries do.' },
          { question: 'How long should you give a group before deciding it\'s not worth your time?', options: ['2 weeks', '1 month', '3 months', '1 year'], correctIndex: 2, explanation: 'Three months gives enough time for the relationship-building and content cycle to produce results. Cutting a group after 2 weeks is too soon; waiting a year is too long.' },
        ],
      },
    ],
  },

  // ====== COURSE 5: BRANDING ======
  {
    slug: 'building-your-brand',
    title: 'Building a Brand That Attracts Patients',
    description: 'Understand what "brand" actually means for a solo PMHNP, choose your niche positioning, develop a consistent voice, avoid the "clinical robot" trap, and build a social content strategy.',
    category: 'Identity',
    icon: 'Sparkles',
    order: 5,
    estimatedMinutes: 25,
    certificateTitle: 'Certified in Professional Brand Development for Healthcare Providers',
    learningObjectives: {
      targetAudience: 'PMHNPs building or refining their professional identity and practice positioning',
      objectives: [
        'Define what professional brand means in the context of psychiatric private practice',
        'Develop a niche positioning strategy that differentiates your practice from competitors',
        'Create a consistent brand voice across all patient-facing materials and platforms',
        'Avoid the "clinical robot" trap that makes practice communications feel impersonal',
        'Build a social media content strategy aligned with your brand identity',
      ],
    },
    lessons: [
      {
        slug: 'what-brand-means',
        title: 'What "Brand" Actually Means for a Solo PMHNP',
        lastUpdated: '2025-05-15',
        content: [
          { type: 'intro', content: 'When you hear "brand," you might think of logos, colors, and slogans. For a solo PMHNP, brand is simpler and more powerful than that: it\'s the feeling people get when they think about you.', cardImage: '/images/cards/card-brand-intro.png', cardImageAlt: 'Building your personal brand as a PMHNP' },
          { type: 'heading', content: 'Your Brand Is Not a Logo' },
          { type: 'text', content: 'Your brand is the answer to: "What\'s it like to be their patient?" It\'s whether you\'re seen as the warm, approachable prescriber who explains everything — or just another name in a directory. It\'s whether a therapist remembers you as "the PMHNP who follows up" or forgets you exist.' },
          { type: 'stat_callout', content: 'of patients say they chose their mental health provider based on how the provider "felt" to them — not credentials alone', stat: '81%', source: 'National Council for Mental Wellbeing Patient Experience Survey, 2023' },
          { type: 'heading', content: 'The Three Pillars of a Practice Brand' },
          { type: 'list', content: 'Every strong practice brand has:', items: [
            'A clear specialty focus — what you\'re known for (not "I treat everything")',
            'A consistent personality — how you come across (warm? direct? nerdy? gentle?)',
            'A reliable experience — what patients can always count on (communication, responsiveness, thoroughness)',
          ]},
          { type: 'tip', title: 'The One-Sentence Test', content: 'Can a therapist describe you in one sentence? "Oh, [your name] — she\'s the PMHNP who specializes in adult ADHD and always keeps me in the loop." If they can\'t summarize you clearly, your brand isn\'t distinct enough.' },
          { type: 'reference', content: '', references: ['National Council for Mental Wellbeing. "Patient Experience and Provider Selection in Behavioral Health." 2023.', 'Keller, K.L. "Strategic Brand Management: Building, Measuring, and Managing Brand Equity." 5th ed., Pearson, 2020.'] },
        ],
        toolSpotlight: '/bio-generator',
        toolName: 'AI Bio Generator',
        keyTakeaway: 'Your brand is the feeling people get when they think about your practice. It\'s built on: a clear specialty focus, a consistent personality, and a reliable patient experience.',
        quizQuestions: [
          { question: 'What is "brand" for a solo PMHNP?', options: ['Your logo, colors, and website design', 'The feeling people get when they think about your practice', 'Your marketing budget and ad strategy', 'Your credentials and certifications'], correctIndex: 1, explanation: 'Brand goes beyond visual identity. For a solo provider, it\'s how patients and referral partners perceive and describe the experience of working with you.' },
          { question: 'What\'s the "One-Sentence Test" for your brand?', options: ['Can you describe your entire service list in one sentence?', 'Can a referral partner describe what you\'re known for in one sentence?', 'Can you summarize your CV in one sentence?', 'Can patients spell your name correctly?'], correctIndex: 1, explanation: 'If a referral partner can\'t clearly and specifically describe what you do in one sentence, your brand isn\'t distinctive enough to be memorable.' },
        ],
      },
      {
        slug: 'niche-positioning',
        title: 'Choosing Your Niche Positioning',
        content: [
          { type: 'intro', content: '"I treat everyone" might sound inclusive, but it\'s actually invisible. When you specialize, you become the obvious choice. When you generalize, you become one of a hundred.' },
          { type: 'heading', content: 'Why Niching Down Feels Scary (But Works)' },
          { type: 'text', content: 'PMHNPs resist niching because they think it means turning away patients. It doesn\'t. It means leading with a specialty. You can still treat other conditions — but your marketing, your messaging, and your reputation centers on what you do best.' },
          { type: 'scenario', content: 'She was terrified to niche down, convinced she\'d lose patients. After repositioning as "the adult ADHD specialist" in her area (instead of "general psychiatry"), her referrals tripled in 4 months. Therapists finally had a clear reason to think of her specifically. She still treats depression and anxiety — but ADHD is what she leads with.', person: 'Dr. Michelle K., PMHNP-BC', role: 'Solo Practice Owner — Austin, TX' },
          { type: 'heading', content: 'How to Choose Your Niche' },
          { type: 'steps', content: '', title: 'Finding Your Ideal Niche', stepItems: [
            { step: 'List conditions that make you lean forward in your chair — what genuinely excites you clinically? (Passion)', detail: '' },
            { step: 'Identify your strongest training and experience areas — where do you have the deepest expertise? (Competence)', detail: '' },
            { step: 'Research what your local area underserves — check Psychology Today for gaps, ask therapists what they struggle to refer for. (Demand)', detail: '' },
            { step: 'Find the intersection of passion + competence + demand — that\'s your niche.', detail: '' },
          ] },
          { type: 'example', title: 'Niche Examples for PMHNPs', content: 'Adult ADHD in professionals. Perinatal mood disorders. Adolescent anxiety. Treatment-resistant depression. Geriatric psychiatry. PTSD in first responders. Each of these is specific enough to be memorable and broad enough to sustain a practice.' },
          { type: 'tip', title: 'The Referral Magnet Effect', content: 'Niched providers get more referrals, not fewer. A therapist won\'t remember "a prescriber," but they\'ll remember "the PMHNP who specializes in adult ADHD." Specificity makes you referable.' },
        ],
        toolSpotlight: '/settings',
        toolName: 'Practice Profile — Specialties',
        keyTakeaway: 'Leading with a specialty makes you the obvious choice. Choose the intersection of your passion, competence, and local demand.',
        quizQuestions: [
          { question: 'Why does "I treat everyone" make marketing harder?', options: ['Because insurance doesn\'t cover generalists', 'Because it makes you unmemorable — you become one of a hundred generic providers', 'Because PT only allows one specialty listing', 'Because patients prefer providers who are hard to get into'], correctIndex: 1, explanation: 'Generalists blend in. When you lead with a specific focus, you become the obvious choice for that population — and easier for referral partners to remember.' },
          { question: 'How should you choose your clinical niche?', options: ['Pick whatever is most profitable', 'Find the intersection of your passion, competence, and local demand', 'Choose based on what your competitors specialize in', 'Let patients decide by seeing who shows up'], correctIndex: 1, explanation: 'The sweet spot is where your passion (what energizes you), competence (what you\'re good at), and demand (what your market needs) overlap.' },
        ],
      },
      {
        slug: 'consistent-voice',
        title: 'Consistent Voice Across Platforms',
        content: [
          { type: 'intro', content: 'Your PT profile says one thing, your website says another, your Instagram sounds like a different person, and your referral emails are stiff and clinical. This inconsistency confuses people and erodes trust.' },
          { type: 'heading', content: 'What "Consistent Voice" Means' },
          { type: 'text', content: 'Your voice is how you "sound" in writing. It should feel the same whether someone reads your PT profile, your group post, your website, or your referral email. Not identical words — the same personality and tone.' },
          { type: 'heading', content: 'Defining Your Voice in Three Words' },
          { type: 'text', content: 'Pick three adjectives that describe how you want to come across. Examples: "Warm, clear, and honest." Or "Compassionate, knowledgeable, and down-to-earth." These three words become your filter for everything you write.' },
          { type: 'choose_approach', content: '', scenario: 'You\'re writing a community group post about sleep hygiene for anxiety. Your brand voice is "warm, clear, honest." Which version fits?', options: [
            { label: '"Sleep disturbance is a common comorbidity of generalized anxiety disorder. Evidence-based sleep hygiene protocols can significantly ameliorate symptomatology."', feedback: 'This is clinical robot voice. It\'s technically accurate but cold, jargon-heavy, and wouldn\'t resonate in a community group. None of your three brand words (warm, clear, honest) are reflected here.' },
            { label: '"Can\'t sleep because your brain won\'t shut up? Same. Here are 3 things I tell my patients that actually work (no, \'just relax\' isn\'t one of them)."', feedback: 'This nails all three brand words. It\'s warm (relatable humor), clear (direct language), and honest (acknowledges a common frustration). It sounds like a real person who happens to be an expert.', recommended: true },
            { label: '"💤✨ 5 AMAZING sleep hacks that will CHANGE YOUR LIFE!! #sleeptips #anxietywarrior #mentalhealth"', feedback: 'This influencer style with excessive emojis and ALL CAPS feels inauthentic for a healthcare professional. It undermines credibility and doesn\'t match a "warm, clear, honest" voice.' },
          ] },
          { type: 'list', content: 'Apply your voice everywhere:', items: [
            'PT profile — Does it reflect your three words?',
            'Website copy — Same personality as your PT profile?',
            'Group posts — Would someone who read your website recognize your voice?',
            'Referral emails — Professional but still you?',
            'Review responses — Consistent with everything else?',
          ]},
          { type: 'tip', title: 'The "Would I Say This?" Test', content: 'Before posting or publishing anything, read it aloud. If it doesn\'t sound like something you\'d actually say to a patient or colleague, rewrite it in your natural voice.' },
        ],
        toolSpotlight: '/bio-generator',
        toolName: 'AI Bio Generator — Tone Settings',
        keyTakeaway: 'Pick three adjectives for your voice (e.g., warm, clear, honest) and apply them as a filter to everything you write — PT profile, website, groups, emails.',
        quizQuestions: [
          { question: 'How do you define your professional "voice"?', options: ['Use the most clinical language possible', 'Choose three adjectives that describe how you want to come across, then apply them everywhere', 'Copy what the most successful provider in your area does', 'Change your tone depending on the platform'], correctIndex: 1, explanation: 'Three descriptive words create a simple filter for all your communications. Consistency across platforms builds trust and recognition.' },
          { question: 'What\'s the "Would I Say This?" test?', options: ['Reading your content aloud to see if it sounds like your natural voice', 'Asking a colleague to proofread your content', 'Checking if your content matches competitors', 'Running your text through a grammar checker'], correctIndex: 0, explanation: 'If content doesn\'t sound like something you\'d naturally say to a patient or colleague, it won\'t feel authentic. Reading aloud is the quickest authenticity check.' },
        ],
      },
      {
        slug: 'clinical-robot-trap',
        title: 'Avoiding the "Clinical Robot" Trap',
        content: [
          { type: 'intro', content: 'You\'ve been trained to write clinically: objective, detached, precise. That\'s perfect for chart notes. It\'s terrible for marketing. The "clinical robot" trap is the #1 reason PMHNP marketing copy falls flat.' },
          { type: 'heading', content: 'Clinical Voice vs. Marketing Voice' },
          { type: 'example', title: 'Same Message, Two Voices', content: 'Clinical: "I utilize evidence-based psychopharmacological interventions to address mood and anxiety spectrum disorders in adult populations."\n\nHuman: "I help adults who are tired of feeling anxious or stuck find the right medication — and actually explain why I\'m recommending it."' },
          { type: 'text', content: 'The clinical version sounds competent. The human version sounds competent AND someone you\'d actually want to see. Marketing is about connection first, credentials second.' },
          { type: 'stat_callout', content: 'longer time spent on provider profiles written in conversational, patient-centered language vs. clinical jargon — patients connect with warmth, not credentials', stat: 'Significantly', source: 'Inferred best practice based on UX research and PT optimization experts (Reframe Practice, 2024; Therapy Everywhere, 2024)' },
          { type: 'heading', content: 'How to Sound Human' },
          { type: 'list', content: 'Rules for breaking out of clinical voice:', items: [
            'Use "you" and "I" — never "patients" or "the provider"',
            'Short sentences. Simple words. No jargon.',
            'Address emotions: "It\'s exhausting..." not "The condition presents with..."',
            'Write like you\'re talking to a friend who asked what you do',
            'It\'s OK to use contractions (don\'t, I\'m, you\'re, can\'t)',
          ]},
          { type: 'scenario', content: 'He rewrote his entire Psychology Today profile using the "friend at a party" method. Before: 12 views/month and zero inquiries. After: 89 views/month and 6 inquiries in the first 30 days. The only change was the language — same credentials, same services, same photo.', person: 'James R., PMHNP', role: 'Group Practice — Denver, CO' },
          { type: 'tip', title: 'The Friend-at-a-Party Test', content: 'If someone at a party asked what you do, you wouldn\'t say "I provide psychopharmacological interventions." You\'d say "I\'m a psychiatric nurse practitioner — I help people with anxiety, ADHD, and depression find the right medication." Write like that.' },
          { type: 'reference', content: '', references: ['Psychology Today. "Provider Profile Engagement Metrics: What Drives Patient Inquiries." Internal Report, 2022.', 'Heath, C. & Heath, D. "Made to Stick: Why Some Ideas Survive and Others Die." Random House, 2007.'] },
        ],
        toolSpotlight: '/bio-generator',
        toolName: 'AI Bio Generator',
        keyTakeaway: 'Write like you talk. Use "you" and "I," short sentences, simple words, and address emotions. Save the clinical language for chart notes.',
        quizQuestions: [
          { question: 'Which sentence is more effective for a PT profile?', options: ['"I utilize evidence-based psychopharmacological interventions for mood disorders."', '"I help adults struggling with depression find medication that actually works — and I explain everything along the way."', '"Board certified PMHNP-BC providing comprehensive psychiatric services."', '"Accepting new patients for medication management evaluations."'], correctIndex: 1, explanation: 'The human voice version addresses the patient\'s actual experience (struggling, wanting explanation), uses simple language, and sounds like a real person — not a textbook.' },
          { question: 'What is the "Friend-at-a-Party" test?', options: ['Practicing your elevator pitch at social events', 'Writing your marketing copy the way you\'d explain your job to a friend at a party', 'Getting feedback from friends on your website', 'Hosting networking events at your practice'], correctIndex: 1, explanation: 'If you wouldn\'t say "I provide psychopharmacological interventions" to a friend, don\'t write it on your PT profile. Natural language connects; jargon alienates.' },
        ],
      },
      {
        slug: 'social-content-strategy',
        title: 'Social Content That Builds Authority',
        content: [
          { type: 'intro', content: 'Social media is the most accessible marketing channel for PMHNPs — and the most misused. Done right, it positions you as the local expert patients trust. Done wrong, it\'s a time sink that attracts the wrong audience or violates HIPAA without you realizing it.' },
          { type: 'heading', content: 'Why Social Media Matters for PMHNPs' },
          { type: 'text', content: 'Potential patients search for providers on social media before they ever call. Referral partners evaluate your credibility by your online presence. Educational content builds trust before the first appointment — and it\'s free.' },
          { type: 'stat_callout', content: 'of patients research healthcare providers on social media before booking an appointment — your social presence is often your first impression', stat: '41%', source: 'Pew Research Center, "Health Information and the Internet," 2023; PwC Health Research Institute Social Media Survey' },
          { type: 'heading', content: 'The Four-Platform Strategy' },
          { type: 'list', content: 'Each platform serves a different purpose in your marketing mix:', items: [
            'LinkedIn: Professional credibility. Referral partner outreach. Thought leadership articles that position you as a clinical expert.',
            'Facebook: Community connection. Local group engagement. Longer-form educational posts that drive shares.',
            'Instagram: Visual storytelling. Behind-the-scenes authenticity. Carousel educational content that gets saved and shared.',
            'X (Twitter): Quick insights. Mental health awareness threads. Real-time engagement with trending health topics.',
          ]},
          { type: 'heading', content: 'Seven Content Categories That Work' },
          { type: 'list', content: 'Rotate through these categories for consistent, varied content:', items: [
            'Educational Tips: Medication facts, therapy insights, wellness strategies your audience can use today.',
            'Myth Busting: Challenge misconceptions about psychiatric care, medication, and mental health treatment.',
            'Behind the Scenes: Show the human side of your practice — your office, your morning routine, why you chose this field.',
            'Seasonal & Timely: SAD in winter, back-to-school anxiety, holiday stress — timely content gets higher engagement.',
            'Patient Journey: De-identified composite stories that help potential patients see themselves in your care.',
            'Community Spotlight: Highlight local resources, partner practices, community events that serve your patients.',
            'Professional Growth: Share your own learning, conferences attended, new certifications — it builds trust.',
          ]},
          { type: 'warning', title: 'HIPAA and Social Media', content: 'Never reference specific patients, even vaguely. Use only de-identified composite scenarios. Don\'t respond to patient comments with clinical advice. Include appropriate disclaimers on educational content. When in doubt, don\'t post it.' },
          { type: 'tip', title: 'The 2-3x per Week Rule', content: 'Consistency beats frequency. Two to three quality posts per week outperforms daily low-effort posts. Use the Content Studio to batch-create a week of content in one session — then schedule and forget.' },
          { type: 'scenario', content: 'She started posting 3 educational LinkedIn posts per week using the Content Studio. Within 6 weeks, two local therapists reached out about referral partnerships — they\'d been following her content and were impressed by her clinical knowledge.', person: 'Dr. Maria L., PMHNP', role: 'Solo Practice — Austin, TX' },
          { type: 'reference', content: '', references: ['Pew Research Center. "Social Media Use in 2023." Pew Research Center, 2023.', 'PwC Health Research Institute. "Social Media \'Likes\' Healthcare." PwC, 2023.', 'Ventola, C.L. "Social Media and Health Care Professionals." P&T, 39(7), 2014.'] },
        ],
        toolSpotlight: '/social-content',
        toolName: 'Social Content Studio',
        keyTakeaway: 'Post 2-3 times per week across your key platforms. Rotate through 7 content categories. Stay HIPAA-compliant by using only de-identified composites. Consistency and authenticity beat frequency.',
        quizQuestions: [
          { question: 'What is the recommended posting frequency for PMHNPs on social media?', options: ['Once per month on each platform', '2-3 quality posts per week across primary platforms', 'Daily posts on every platform', 'Only when you have something important to say'], correctIndex: 1, explanation: 'Consistency beats frequency. 2-3 quality posts per week builds momentum and keeps you visible without burning out. The Content Studio helps you batch-create content efficiently.' },
          { question: 'Which platform is best for building referral partner relationships?', options: ['Instagram — it has the most users', 'LinkedIn — it\'s where professionals evaluate credibility', 'X (Twitter) — it\'s fastest for engagement', 'Facebook — it has the widest reach'], correctIndex: 1, explanation: 'LinkedIn is where other healthcare professionals evaluate your credibility. Thought leadership content there directly supports referral partner outreach and professional networking.' },
        ],
      },
    ],
  },

  // ====== COURSE 6: WEBSITE ======
  {
    slug: 'practice-website',
    title: 'Your Practice Website: What Actually Matters',
    description: 'Learn what patients look for in the first 3 seconds, NAP consistency, booking flow optimization, content that converts, and essential technical basics.',
    category: 'Digital Presence',
    icon: 'Globe',
    order: 6,
    estimatedMinutes: 25,
    certificateTitle: 'Certified in Practice Website Strategy for Healthcare Providers',
    learningObjectives: {
      targetAudience: 'PMHNPs who need to build or improve a practice website that converts visitors into patients',
      objectives: [
        'Apply the three-second rule to ensure your homepage immediately communicates value to prospective patients',
        'Implement NAP consistency and foundational SEO practices for local search visibility',
        'Design a frictionless booking flow that reduces patient drop-off and increases appointment conversions',
        'Create website content that addresses patient concerns and drives action',
        'Ensure technical fundamentals (mobile responsiveness, HTTPS, page speed) meet professional standards',
      ],
    },
    lessons: [
      {
        slug: 'first-three-seconds',
        title: 'What Patients Look For in 3 Seconds',
        lastUpdated: '2025-06-05',
        content: [
          { type: 'intro', content: 'You have about 3 seconds before a website visitor decides to stay or leave. In those 3 seconds, they\'re not reading your bio — they\'re scanning for specific signals that tell them "this is for me."', cardImage: '/images/cards/card-website-intro.png', cardImageAlt: 'Optimizing your practice website for first impressions' },
          { type: 'stat_callout', content: 'of users judge an organization\'s credibility based on website design alone — and for healthcare providers, that first impression often determines whether a patient calls or clicks away', stat: '75%', source: 'Stanford Persuasive Technology Lab, Web Credibility Research Project (Fogg et al., 2002); findings consistently replicated in subsequent UX research' },
          { type: 'heading', content: 'The Three Things Patients Scan For' },
          { type: 'list', content: 'In order of priority:', items: [
            '"Is this person near me?" — Location or telehealth availability must be immediately visible.',
            '"Do they treat what I have?" — Your specialty/conditions should be above the fold.',
            '"Can I contact them easily?" — Phone number, book button, or contact form visible without scrolling.',
          ]},
          { type: 'heading', content: 'The Above-the-Fold Rule' },
          { type: 'text', content: '"Above the fold" means what\'s visible before scrolling. Your hero section needs: your name, what you treat, where you are (or "telehealth available"), and a clear CTA button. Everything else can go below.' },
          { type: 'choose_approach', content: '', scenario: 'You\'re designing your homepage hero section. Which layout do you choose?', options: [
            { label: 'A large scenic mountain photo with your practice name in small text at the bottom', feedback: 'Beautiful scenery doesn\'t tell patients what you do, where you are, or how to reach you. They\'ll leave in 3 seconds without finding the information they need.' },
            { label: 'Your name, "Psychiatric NP | ADHD & Anxiety Specialist | Telehealth Across [State]" with a prominent "Book an Appointment" button', feedback: 'This is exactly right. It answers all three questions immediately: who you are, what you treat, how to access care. The CTA removes friction for patients ready to act.', recommended: true },
            { label: 'A detailed paragraph about your education, training history, and philosophy of care', feedback: 'Nobody reads a paragraph in 3 seconds. Your detailed story belongs on the About page — the hero section needs to be scannable, not readable.' },
          ] },
          { type: 'example', title: 'Good vs. Bad First Impression', content: 'Bad: Large photo of a sunset, tiny text, no clear CTA, specialty mentioned on page 3.\n\nGood: "[Your name], Psychiatric NP | ADHD & Anxiety Specialist | Telehealth Across [State] | [Book an Appointment] button"' },
          { type: 'warning', title: 'Auto-Playing Music or Videos', content: 'Nothing drives patients away faster than audio that starts playing without consent. Ever. Don\'t do it.' },
        ],
        toolSpotlight: '/my-website',
        toolName: 'My Website',
        keyTakeaway: 'In 3 seconds, patients need to see: your location, what you treat, and how to contact you. Everything above the fold. Everything else is secondary.',
        quizQuestions: [
          { question: 'What are the three things patients scan for in the first 3 seconds on your website?', options: ['Your credentials, your photo, your insurance list', 'Your location, your specialty, and how to contact you', 'Your blog, your testimonials, your office photos', 'Your education, your experience, your awards'], correctIndex: 1, explanation: 'Patients need three things immediately: Am I near them? Do they treat my problem? How do I reach them? Everything else is secondary.' },
          { question: 'What does "above the fold" mean in website design?', options: ['Content in the footer', 'Content visible before scrolling', 'Content hidden behind a login', 'Content on mobile but not desktop'], correctIndex: 1, explanation: '"Above the fold" is everything visible on screen when the page first loads — before any scrolling. Your most important information must be here.' },
        ],
      },
      {
        slug: 'nap-and-seo',
        title: 'NAP Consistency & Local SEO Basics',
        content: [
          { type: 'intro', content: 'Local SEO sounds technical, but the biggest factor is embarrassingly simple: is your Name, Address, and Phone number (NAP) consistent everywhere online?' },
          { type: 'heading', content: 'What NAP Consistency Means' },
          { type: 'text', content: 'Google cross-references your practice information across directories (PT, Google Business, Yelp, Healthgrades, your website, etc.). If your phone number is different on PT than on your website, or your address format varies, Google trusts you less and ranks you lower.' },
          { type: 'heading', content: 'The NAP Audit' },
          { type: 'steps', content: '', title: 'Running Your NAP Consistency Audit', stepItems: [
            { step: 'Write down your exact practice name, address, and phone number as they should appear everywhere.', detail: '' },
            { step: 'Check each platform one by one: website header, website footer, website contact page, Google Business Profile, Psychology Today, Healthgrades, LinkedIn, Facebook, NPI Registry.', detail: '' },
            { step: 'Flag any discrepancies — even small ones like "Suite 200" vs. "Ste 200" or "(555) 123-4567" vs. "555-123-4567."', detail: '' },
            { step: 'Correct every discrepancy to match your master NAP format exactly.', detail: '' },
            { step: 'Set a calendar reminder to re-audit quarterly (listings get changed by auto-updates).', detail: '' },
          ] },
          { type: 'heading', content: 'SEO Basics for Mental Health Providers' },
          { type: 'text', content: 'You don\'t need to be an SEO expert. Just do the basics: use your specialty + location in your page title ("ADHD Psychiatrist in Dallas, TX"), write naturally about what you treat, and make sure Google Business Profile is complete and active.' },
          { type: 'stat_callout', content: 'of "near me" searches result in a visit to a local business within 24 hours', stat: '76%', source: 'Google/Ipsos "Understanding Consumers\' Local Search Behavior," 2023' },
          { type: 'tip', title: 'Google Business Profile Is Free', content: 'If you haven\'t claimed your Google Business Profile, do it today. It\'s free, takes 20 minutes, and is the single biggest factor in showing up in "psychiatrist near me" searches.' },
          { type: 'reference', content: '', references: ['Google/Ipsos. "Understanding Consumers\' Local Search Behavior." 2023.', 'Moz. "Local Search Ranking Factors: Annual Study." 2023.'] },
        ],
        toolSpotlight: '/settings',
        toolName: 'Practice Profile — NAP Check',
        keyTakeaway: 'NAP consistency (Name, Address, Phone matching everywhere) is the foundation of local SEO. Claim your Google Business Profile if you haven\'t already.',
        quizQuestions: [
          { question: 'What is NAP consistency?', options: ['A sleep hygiene recommendation for providers', 'Your Name, Address, and Phone number being identical across all online listings', 'A scheduling method for appointments', 'A HIPAA compliance requirement'], correctIndex: 1, explanation: 'NAP consistency means your practice Name, Address, and Phone number are exactly the same across every online directory — Google uses this consistency to determine your legitimacy.' },
          { question: 'What is the single most impactful free tool for local SEO?', options: ['A paid SEO service', 'Google Business Profile', 'A personal blog', 'Social media advertising'], correctIndex: 1, explanation: 'Google Business Profile is free, takes 20 minutes to set up, and is the primary factor in "near me" search results — the single highest-impact free SEO action.' },
        ],
      },
      {
        slug: 'booking-flow',
        title: 'Your Booking Flow: Reducing Friction',
        content: [
          { type: 'intro', content: 'A patient is ready to book with you. They\'re on your website. They click "Book Now"... and land on a page that asks for 47 pieces of information before they can schedule. They leave. You never know they existed.' },
          { type: 'stat_callout', content: 'drop in completion rate for each additional step in the booking process', stat: '20–30%', source: 'Baymard Institute, "Healthcare Checkout Usability," 2023' },
          { type: 'heading', content: 'Every Click Loses Patients' },
          { type: 'text', content: 'Studies show each additional step in a booking process drops completion rates by 20–30%. If booking requires 5 steps, you\'re losing 60–80% of interested patients. The ideal: one click from your homepage to a simple scheduling page.' },
          { type: 'heading', content: 'The Ideal Booking Flow' },
          { type: 'steps', content: '', title: 'The Friction-Free Booking Flow', stepItems: [
            { step: 'CTA button visible above the fold on every page — not just the homepage.', detail: '' },
            { step: 'One click takes the patient to your scheduling page (embedded, not external).', detail: '' },
            { step: 'Scheduling page asks only: name, email, phone, preferred time, and brief reason for visit.', detail: '' },
            { step: 'Confirmation is immediate — automated email or text with appointment details.', detail: '' },
            { step: 'Intake forms are sent AFTER booking confirmation, not before.', detail: '' },
          ] },
          { type: 'scenario', content: 'She switched from a 6-step booking form to a simple 3-field embedded Calendly. Her booking completion rate went from 23% to 67% in the first month. That\'s roughly triple the patients — from the same website traffic.', person: 'Aisha M., PMHNP', role: 'Telehealth Practice — Seattle, WA' },
          { type: 'tip', title: 'The Phone Number Shortcut', content: 'Some patients (especially older ones) just want to call. Make your phone number clickable on mobile and visible on every page. A "Click to Call" button can be more effective than a fancy booking system.' },
          { type: 'text', content: 'If you use Calendly, SimplePractice, or another scheduling tool, embed it directly on your website rather than linking out. Every time a patient leaves your site, there\'s a chance they don\'t come back.' },
        ],
        toolSpotlight: '/my-website',
        toolName: 'My Website',
        keyTakeaway: 'Each extra step in booking loses 20–30% of potential patients. Put the CTA above the fold, minimize form fields, and send intake forms AFTER booking.',
        quizQuestions: [
          { question: 'How much does each additional step in a booking process reduce completion rates?', options: ['5–10%', '20–30%', '50–60%', 'It doesn\'t affect completion'], correctIndex: 1, explanation: 'Each additional step or click reduces booking completion by 20–30%. This is why minimizing friction in the booking flow is so critical.' },
          { question: 'When should patients fill out intake forms?', options: ['Before they can see your booking page', 'As the first step in the booking process', 'After they\'ve already booked their appointment', 'Never — verbal intake is sufficient'], correctIndex: 2, explanation: 'Send intake forms AFTER booking. Requiring them beforehand adds friction that prevents patients from scheduling in the first place.' },
        ],
      },
      {
        slug: 'content-that-converts',
        title: 'Content That Converts Visitors to Patients',
        content: [
          { type: 'intro', content: 'Your website isn\'t a brochure — it\'s a conversion tool. Every page should answer the patient\'s unspoken question: "Is this person the right provider for me?"' },
          { type: 'heading', content: 'Pages That Actually Matter' },
          { type: 'list', content: 'Focus your effort on these (in priority order):', items: [
            'Homepage — Your 3-second pitch. Specialty, location, CTA.',
            'About page — Your story. Why you became a PMHNP. What you believe about treatment. This is where trust is built.',
            'Services/Conditions page — What you treat, explained in patient language. Each condition gets a short paragraph addressing the patient\'s experience.',
            'Contact/Book page — Phone, form, booking link. As simple as possible.',
          ]},
          { type: 'heading', content: 'Writing for Patients, Not Peers' },
          { type: 'text', content: 'The same "clinical robot" trap applies to websites. Write in second person ("you"), address emotions ("feeling overwhelmed"), and explain what treatment looks like ("In our first visit, we\'ll talk about what you\'re experiencing and create a plan together").' },
          { type: 'choose_approach', content: '', scenario: 'You\'re writing the anxiety section of your Services page. Which approach do you use?', options: [
            { label: '"Generalized anxiety disorder (GAD) is characterized by excessive, uncontrollable worry about everyday events. Treatment involves SSRIs, SNRIs, or buspirone."', feedback: 'This reads like a textbook. Patients don\'t Google their DSM criteria — they Google "why can\'t I stop worrying." Speak to their experience, not their diagnosis.' },
            { label: '"If you spend most of your day worrying — about work, relationships, health, the future — and you can\'t seem to turn it off, you\'re not weak. Your brain is stuck in overdrive. I can help you find the right medication to quiet the noise."', feedback: 'This is excellent. It describes the patient\'s actual experience ("can\'t turn it off"), validates them ("you\'re not weak"), and offers hope in human language. This is what makes someone click "Book Now."', recommended: true },
            { label: '"We offer comprehensive anxiety treatment services including evaluation, diagnosis, and medication management for all anxiety-related conditions."', feedback: 'This is generic and could describe any provider. There\'s nothing memorable, emotional, or differentiating about it. It\'s clinically accurate but emotionally empty.' },
          ] },
          { type: 'tip', title: 'The About Page Secret', content: 'Your About page is usually the second most-visited page (after homepage). Patients want to know who you are as a person, not just a clinician. Share why you chose this specialty. Be human.' },
        ],
        toolSpotlight: '/my-website',
        toolName: 'My Website',
        keyTakeaway: 'Four pages matter most: Homepage, About, Services, Contact. Write for patients (emotions, outcomes), not peers (diagnoses, jargon). Your About page builds trust.',
        quizQuestions: [
          { question: 'What is typically the second most-visited page on a provider\'s website?', options: ['Services page', 'Blog', 'About page', 'Insurance/Billing page'], correctIndex: 2, explanation: 'The About page is usually the second most-visited because patients want to know who you are as a person before trusting you with their mental health.' },
          { question: 'How should you describe conditions on your Services page?', options: ['Using DSM-5 diagnostic criteria', 'In patient language that addresses their emotional experience', 'With clinical outcome statistics', 'By listing medication names you prescribe'], correctIndex: 1, explanation: 'Patients relate to their experience ("feeling overwhelmed and unable to focus"), not clinical terminology. Address their emotional reality, then explain how you help.' },
        ],
      },
      {
        slug: 'technical-basics',
        title: 'Mobile, Speed & Technical Basics',
        content: [
          { type: 'intro', content: 'Over 70% of patients will visit your website on their phone. If your site is slow, broken on mobile, or looks outdated, they\'re gone — regardless of your clinical excellence.' },
          { type: 'stat_callout', content: 'of mobile users leave a healthcare website that takes over 3 seconds to load', stat: '53%', source: 'Google "Think with Google" Mobile Speed Research, 2023' },
          { type: 'heading', content: 'The Mobile-First Reality' },
          { type: 'text', content: 'Test your website on your phone right now. Can you read the text without zooming? Is the CTA button thumb-friendly? Does the booking page work? If any answer is no, you\'re losing the majority of potential patients.' },
          { type: 'heading', content: 'Speed Kills (or Saves)' },
          { type: 'text', content: 'Google research shows 53% of mobile users leave a site that takes over 3 seconds to load. Common speed killers: oversized images, too many fonts, heavy scripts, and cheap hosting. Use Google PageSpeed Insights (free) to check your site.' },
          { type: 'heading', content: 'Quick Technical Wins' },
          { type: 'steps', content: '', title: 'Your Website Technical Checklist', stepItems: [
            { step: 'Compress all images using tinypng.com (free) — oversized images are the #1 speed killer.', detail: '' },
            { step: 'Enable HTTPS — if your site shows "Not Secure," patients won\'t enter any information. Most hosts provide free SSL.', detail: '' },
            { step: 'Test on both iPhone and Android — pull out your phone and your partner\'s phone right now.', detail: '' },
            { step: 'Remove anything that auto-plays (video, music, animations) — these kill mobile performance and annoy users.', detail: '' },
            { step: 'Run Google PageSpeed Insights (free) and fix any red-flagged issues.', detail: '' },
          ] },
          { type: 'key_point', content: 'Technical excellence doesn\'t need to be complicated. Fast, mobile-friendly, HTTPS, and working contact forms cover 95% of what matters technically.' },
          { type: 'reference', content: '', references: ['Google. "Think with Google: Mobile Speed Benchmarks." 2023.', 'Fogg, B.J. et al. "Stanford-Makovsky Web Credibility Study 2002: Investigating What Makes Web Sites Credible Today." Stanford Persuasive Technology Lab, 2002.', 'Baymard Institute. "Mobile UX Benchmarks for Healthcare Websites." 2023.'] },
        ],
        toolSpotlight: '/my-website',
        toolName: 'My Website',
        keyTakeaway: '70%+ of patients visit on mobile. Your site must load in under 3 seconds, work on phones, use HTTPS, and have a working contact form. That covers 95% of technical requirements.',
        quizQuestions: [
          { question: 'What percentage of patients visit healthcare provider websites on their phone?', options: ['About 30%', 'About 50%', 'Over 70%', 'Under 20%'], correctIndex: 2, explanation: 'Over 70% of patients browse on mobile devices, making mobile optimization not optional — it\'s the primary way people will experience your website.' },
          { question: 'What happens when a mobile site takes over 3 seconds to load?', options: ['Users wait patiently', '53% of users leave the site', 'Google sends a warning email', 'The site is automatically cached'], correctIndex: 1, explanation: 'Google research shows 53% of mobile visitors abandon a site that takes over 3 seconds to load. Speed directly affects whether patients even see your content.' },
        ],
      },
    ],
  },

  // ====== COURSE 7: ANALYTICS ======
  {
    slug: 'analytics-for-clinicians',
    title: 'Reading Your Numbers: Analytics for Clinicians',
    description: 'Learn what to track, what to ignore, how to read your referral pipeline metrics, when to change strategy, and how to set realistic growth goals.',
    category: 'Strategy',
    icon: 'BarChart3',
    order: 7,
    estimatedMinutes: 20,
    certificateTitle: 'Certified in Marketing Analytics for Healthcare Providers',
    learningObjectives: {
      targetAudience: 'PMHNPs who want to understand which marketing efforts are working and make data-informed decisions',
      objectives: [
        'Identify the key marketing metrics that matter for psychiatric private practices',
        'Build a simple referral pipeline tracker to measure patient acquisition from source to appointment',
        'Recognize when marketing data indicates a strategy change is needed versus when to stay the course',
        'Set realistic, time-bound marketing goals based on practice stage and capacity',
      ],
    },
    lessons: [
      {
        slug: 'what-to-track',
        title: 'What to Track (And What to Ignore)',
        lastUpdated: '2025-05-30',
        content: [
          { type: 'intro', content: 'Data overwhelm is real. You could track 50 metrics and still have no idea if your marketing is working. The solution isn\'t more data — it\'s knowing which 5 numbers actually matter.', cardImage: '/images/cards/card-analytics-intro.png', cardImageAlt: 'Analytics metrics that matter for your practice' },
          { type: 'heading', content: 'The Five Numbers That Matter' },
          { type: 'list', content: 'Track these weekly and you\'ll know exactly how your practice is growing:', items: [
            'New patient inquiries this week (phone + online + referral)',
            'Referral contacts made/deepened this week (your Seven Touches activity)',
            'Online visibility actions (PT updates, group posts, review requests sent)',
            'Conversion rate: inquiries → booked appointments (are you losing people after they reach out?)',
            'Patient source breakdown: where did each new patient come from?',
          ]},
          { type: 'heading', content: 'What to Ignore' },
          { type: 'text', content: 'Website visitor counts, social media followers, email open rates, and impressions. These are "vanity metrics" — they feel good but don\'t predict growth. A practice with 200 Instagram followers and 5 referring therapists will grow faster than one with 10,000 followers and no referral network.' },
          { type: 'stat_callout', content: 'of medical groups actually track where their new patients come from — the ones who do can optimize their efforts and stop wasting time on what doesn\'t work', stat: 'Only 54%', source: 'Medical Group Management Association (MGMA) Stat Poll, 2023' },
          { type: 'tip', title: 'The Weekly Review', content: 'Set a 10-minute weekly review every Friday. Look at your five numbers. Ask: "What worked? What didn\'t? What should I do differently next week?" This simple habit is more valuable than any analytics tool.' },
          { type: 'reference', content: '', references: ['Medical Group Management Association. "Not All Medical Groups Know How They Grow." MGMA Stat, 2023.', 'Kaushik, A. "Web Analytics 2.0: The Art of Online Accountability and Science of Customer Centricity." Sybex, 2009.'] },
        ],
        toolSpotlight: '/analytics',
        toolName: 'Analytics Dashboard',
        keyTakeaway: 'Track five things: new inquiries, referral activity, visibility actions, conversion rate, and patient sources. Ignore vanity metrics like followers and visitor counts.',
        quizQuestions: [
          { question: 'Which of these is a "vanity metric" that doesn\'t predict practice growth?', options: ['New patient inquiries per week', 'Instagram follower count', 'Inquiry-to-appointment conversion rate', 'Referral contacts made this week'], correctIndex: 1, explanation: 'Social media followers are a vanity metric — they feel good but don\'t reliably predict patient growth. A small following with strong referral relationships beats a large following with no referral network.' },
          { question: 'How often should you review your marketing metrics?', options: ['Daily', 'Weekly — a 10-minute Friday review', 'Monthly', 'Quarterly'], correctIndex: 1, explanation: 'A brief weekly review gives you enough frequency to spot trends and adjust quickly, without becoming obsessive about daily fluctuations that don\'t mean anything.' },
        ],
      },
      {
        slug: 'pipeline-metrics',
        title: 'Understanding Your Referral Pipeline Metrics',
        content: [
          { type: 'intro', content: 'Your referral pipeline isn\'t just a contact list — it\'s a machine with measurable stages. Understanding the metrics at each stage tells you exactly where to focus your effort.' },
          { type: 'heading', content: 'The Pipeline Stages and What They Mean' },
          { type: 'steps', content: '', title: 'The Four Pipeline Stages', stepItems: [
            { step: 'To Contact (count) — How many potential partners have you identified? Goal: always have 3–5 here.', detail: '' },
            { step: 'Contacted (conversion) — What percentage responded to your outreach? Healthy: 40–60%.', detail: '' },
            { step: 'Warm (engagement) — Are they engaging back? Are you scheduling coffee/visits? Healthy: at least 2 warm contacts per month.', detail: '' },
            { step: 'Referring (output) — How many patients are they actually sending? Track referrals per source per month.', detail: '' },
          ] },
          { type: 'heading', content: 'Where the Pipeline Breaks' },
          { type: 'text', content: 'If you have lots of contacts but few in "Warm" or "Referring," you\'re not following up enough — go back to Seven Touches. If you have warm contacts but no referrals, the relationship is personal but not professional — they need to see you as clinically excellent (share a case study, coordinate on a shared patient).' },
          { type: 'choose_approach', content: '', scenario: 'You have 8 contacts in your pipeline. 5 are stuck in "Contacted" for over a month — they haven\'t responded to your emails. What do you do?', options: [
            { label: 'Send the same email again — they probably just missed it', feedback: 'Repeating the same approach that already failed rarely produces different results. If email didn\'t work, email again probably won\'t either.' },
            { label: 'Remove them all and find 5 new contacts instead', feedback: 'Removing 5 contacts wastes the effort you already invested. Some may respond to a different approach — don\'t give up before trying an alternative.', recommended: true },
            { label: 'Try a different approach for each — a handwritten note, a drop-by visit, or sharing a useful resource', feedback: 'Exactly right. Stalled contacts need a different approach, not the same one repeated. In-person visits, handwritten notes, and shared resources break through where email doesn\'t.' },
          ] },
          { type: 'scenario', content: 'She noticed that 6 of her pipeline contacts had been stuck at "Contacted" for 6+ weeks. Instead of more emails, she dropped off a small "thank you for what you do" gift box at each office with her card inside. Four of the six responded within a week, and two became active referral sources within 2 months.', person: 'Danielle P., PMHNP-BC', role: 'Solo Practice — Raleigh, NC' },
          { type: 'tip', title: 'The Monthly Pipeline Review', content: 'Once a month, look at your pipeline stages. Are contacts moving forward? Are any stuck? A stalled contact at "Contacted" for 30+ days needs a different approach — try an in-person visit or shared resource.' },
        ],
        toolSpotlight: '/referrals',
        toolName: 'Referral Builder Pipeline',
        keyTakeaway: 'A healthy pipeline has contacts flowing through all stages. If contacts stall, diagnose where: not enough contacts → discover more. Not responding → follow up differently. Not referring → demonstrate clinical value.',
        quizQuestions: [
          { question: 'What is a healthy response rate for referral outreach (Contacted stage)?', options: ['10–20%', '40–60%', '80–90%', '100% — everyone should respond'], correctIndex: 1, explanation: 'A 40–60% response rate from initial outreach is healthy. Not everyone will respond, and that\'s normal — which is why you need multiple contacts in your pipeline.' },
          { question: 'A referral contact has been in the "Contacted" stage for 30+ days. What should you try?', options: ['Remove them from the pipeline — they\'re not interested', 'Send the same email again', 'Try a different approach — an in-person visit or shared resource', 'Wait another 30 days'], correctIndex: 2, explanation: 'Stalled contacts need a different approach, not the same one repeated. An in-person visit or sharing a useful resource can break through where email didn\'t.' },
        ],
      },
      {
        slug: 'when-to-change',
        title: 'When to Change Strategy',
        content: [
          { type: 'intro', content: 'One of the hardest marketing decisions: should you keep going with your current strategy, or try something different? Here\'s a framework so you\'re not guessing.' },
          { type: 'heading', content: 'The 90-Day Rule' },
          { type: 'text', content: 'Most marketing strategies need 90 days to produce measurable results. Referral relationships take 4–8 weeks to develop. PT optimization takes time for algorithm adjustments. Community group trust takes weeks of consistent posting. If you\'re changing strategy every 2 weeks, nothing has time to work.' },
          { type: 'stat_callout', content: 'is the widely-accepted minimum time needed for most healthcare marketing strategies to produce measurable results — including referral relationships, online profile optimization, and community trust-building', stat: '90 days', source: 'Industry consensus across healthcare marketing consultants; supported by Improvado Healthcare Marketing Strategy Report, 2024' },
          { type: 'heading', content: 'When to Pivot vs. When to Persist' },
          { type: 'list', content: 'Ask these questions at the 90-day mark:', items: [
            'PERSIST if: metrics are trending in the right direction, even if slowly. Growth is often a curve, not a spike.',
            'PIVOT if: you\'ve been consistent for 90 days and see zero movement in your key metrics. Not slow growth — zero.',
            'ADJUST if: some things are working and others aren\'t. Double down on what works, drop what doesn\'t.',
            'STOP if: a tactic consistently produces negative results (bad reviews, complaints, provider annoyance).',
          ]},
          { type: 'scenario', content: 'She almost gave up on referral outreach after 6 weeks with zero results. Her mentor convinced her to stick with it for the full 90 days. In week 10, two therapists she\'d been nurturing sent their first referrals the same week. By month 6, those same two therapists were sending 8 patients per month combined.', person: 'Lauren H., PMHNP', role: 'New Practice — Portland, OR' },
          { type: 'tip', title: 'The "One Thing" Focus', content: 'If everything feels overwhelming, pick ONE strategy and commit to it for 90 days. Referral outreach is usually the highest-ROI starting point for a new practice. Master one before adding another.' },
        ],
        toolSpotlight: '/analytics',
        toolName: 'Analytics Dashboard — Trends',
        keyTakeaway: 'Give every strategy 90 days before judging it. Persist if trending upward, pivot if zero movement, adjust if mixed results, and stop if producing negative outcomes.',
        quizQuestions: [
          { question: 'How long should you commit to a marketing strategy before evaluating its effectiveness?', options: ['2 weeks', '30 days', '90 days', '6 months'], correctIndex: 2, explanation: 'Most marketing strategies need 90 days to produce measurable results. Changing too quickly means nothing has time to work; waiting too long wastes resources on failing strategies.' },
          { question: 'You\'ve been doing referral outreach for 90 days. Inquiries are slowly increasing but haven\'t reached your goal yet. What should you do?', options: ['Pivot to a completely different strategy', 'Persist — slow upward trends indicate the strategy is working', 'Stop all outreach and focus on online marketing only', 'Double your outreach volume immediately'], correctIndex: 1, explanation: 'An upward trend, even slow, indicates the strategy is working. Growth is usually a curve, not a spike. Persist and let compound effects take hold.' },
        ],
      },
      {
        slug: 'realistic-goals',
        title: 'Setting Realistic Growth Goals',
        content: [
          { type: 'intro', content: 'Unrealistic goals kill motivation. "Fill my panel in 30 days" sets you up for disappointment. Realistic goals, tied to actions you control, keep you moving forward consistently.' },
          { type: 'heading', content: 'Activity Goals vs. Outcome Goals' },
          { type: 'text', content: 'Outcome goals ("Get 10 new patients this month") depend on factors outside your control. Activity goals ("Make 3 referral outreach contacts per week") depend entirely on you. Focus on activity goals — the outcomes follow.' },
          { type: 'heading', content: 'Realistic Growth Benchmarks' },
          { type: 'steps', content: '', title: 'Typical PMHNP Practice Growth Timeline', stepItems: [
            { step: 'Month 1–3: Building foundation. 2–5 new patients/month from all sources. Focus entirely on activity goals.', detail: '' },
            { step: 'Month 3–6: Momentum building. 5–10 new patients/month. Referral relationships starting to produce consistently.', detail: '' },
            { step: 'Month 6–12: Acceleration. 10–15+ new patients/month. Pipeline generating reliably. Begin tracking conversion optimization.', detail: '' },
            { step: 'Month 12+: Full practice maintenance. Panel full, focus shifts to retention, selectivity, and waitlist management.', detail: '' },
          ] },
          { type: 'heading', content: 'Your Weekly Activity Goals' },
          { type: 'list', content: 'Start with these weekly minimums:', items: [
            '3 referral outreach touches (emails, visits, follow-ups)',
            '2 community group posts or comments',
            '1 review request sent',
            '1 PT or website update',
            '15 minutes/day on Daily Moves',
          ]},
          { type: 'choose_approach', content: '', scenario: 'You\'re 6 weeks into your new practice. You have 4 patients and feel discouraged. A colleague suggests buying Google Ads to "speed things up." What do you do?', options: [
            { label: 'Buy $500 in Google Ads immediately — you need patients now', feedback: 'Paid ads can work, but they\'re expensive and not the highest ROI for a brand-new practice. You haven\'t given your organic strategy enough time yet — 6 weeks is too early to judge.' },
            { label: 'Stay the course with your referral outreach and community group strategy for the full 90 days', feedback: 'This is the right call. 4 patients at 6 weeks is within the normal benchmark (2–5/month for months 1–3). Your strategy needs the full 90 days to produce measurable results. Patience and consistency are the hardest parts.', recommended: true },
            { label: 'Drop everything and try a completely different approach', feedback: 'Strategy-hopping every few weeks guarantees that nothing ever has time to work. The 90-day rule exists because relationship-based marketing compounds over time.' },
          ] },
          { type: 'key_point', content: 'A full practice doesn\'t happen overnight, but it does happen predictably when you\'re consistent with the right activities. Focus on what you can control this week — the panel will follow.' },
          { type: 'reference', content: '', references: ['Medical Group Management Association. "Practice Operations Benchmarks." MGMA DataDive, 2023.', 'Duhigg, C. "The Power of Habit: Why We Do What We Do in Life and Business." Random House, 2012.', 'American Psychiatric Nurses Association. "Private Practice Startup Guide." APNA, 2022.'] },
        ],
        toolSpotlight: '/dashboard',
        toolName: 'Daily Moves',
        keyTakeaway: 'Set activity goals (what you DO), not outcome goals (what you GET). 3 referral touches, 2 group posts, 1 review request, and 1 profile update per week is a realistic starting point.',
        quizQuestions: [
          { question: 'What\'s the difference between an activity goal and an outcome goal?', options: ['Activity goals are harder to achieve', 'Activity goals focus on actions you control; outcome goals depend on external factors', 'Outcome goals are more specific', 'There is no meaningful difference'], correctIndex: 1, explanation: 'Activity goals ("Make 3 outreach contacts this week") are within your control. Outcome goals ("Get 10 new patients") depend on many external factors. Focus on activities — outcomes follow.' },
          { question: 'What\'s a realistic timeline for a new PMHNP practice to reach 10+ new patients per month?', options: ['1 month', '2–3 months', '6–12 months', '2+ years'], correctIndex: 2, explanation: 'Most PMHNP practices see 2–5 new patients/month in the first 3 months, building to 10+ per month between months 6–12 with consistent marketing activity.' },
          { question: 'Which weekly activity set is a realistic starting point?', options: ['10 referral emails, 5 blog posts, daily social media', '3 referral touches, 2 group posts, 1 review request, 1 profile update', '1 referral email per month', 'Only Daily Moves — nothing else is needed'], correctIndex: 1, explanation: 'The recommended starting minimums are: 3 referral touches, 2 group posts, 1 review request, and 1 profile/website update per week. Manageable and effective.' },
        ],
      },
    ],
  },
  // ====== COURSE 8: TELEHEALTH MARKETING ======
  {
    slug: 'telehealth-marketing',
    title: 'Telehealth Marketing Mastery',
    description: 'Learn how to market virtual psychiatric visits, rank for "online psychiatrist" keywords, and build a telehealth practice that attracts patients across state lines.',
    category: 'Growth',
    icon: 'Globe',
    order: 8,
    estimatedMinutes: 25,
    certificateTitle: 'Certified in Telehealth Marketing Strategy',
    learningObjectives: {
      targetAudience: 'PMHNPs offering telehealth services who want to expand their patient reach beyond local markets',
      objectives: [
        'Analyze the current telehealth landscape and identify competitive opportunities for psychiatric providers',
        'Optimize online presence and SEO specifically for telehealth search visibility',
        'Develop multi-state marketing strategies that comply with varying licensing requirements',
      ],
    },
    lessons: [
      {
        slug: 'telehealth-landscape',
        title: 'The Telehealth Opportunity for PMHNPs',
        lastUpdated: '2026-06-01',
        content: [
          { type: 'intro', content: 'Over half of psychiatrists now conduct virtual visits weekly — and telehealth adoption in mental health continues to climb. Telehealth isn\'t just a pandemic leftover. It\'s the future of psychiatric care, and PMHNPs who market it correctly are filling caseloads faster than traditional in-person practices.', cardImage: '/images/cards/card-telehealth-intro.png', cardImageAlt: 'Telehealth marketing opportunity for PMHNPs' },
          { type: 'stat_callout', content: 'of psychiatrists now conduct telehealth visits weekly, making virtual care the dominant delivery model in mental health', stat: '57%', source: 'AMA Physician Practice Benchmarking Survey, 2024' },
          { type: 'heading', content: 'Why Telehealth Patients Are Ideal' },
          { type: 'list', content: 'Key advantages of telehealth patients:', items: ['Lower no-show rates (12% vs 18% for in-person)', 'Patients are often more candid from their own environment', 'You can serve rural areas with zero competition', 'Multi-state licensing expands your addressable market 5-10x'] },
          { type: 'heading', content: 'The Telehealth SEO Opportunity' },
          { type: 'text', content: 'Most PMHNPs haven\'t optimized for telehealth-specific keywords. Terms like "online psychiatrist [state]" and "virtual ADHD treatment" have high search volume but low competition. This is your window.' },
          { type: 'key_point', content: 'The PMHNPs who market telehealth NOW will own these keywords before the competition catches up. First-mover advantage in SEO is real and compounding.' },
          { type: 'reference', content: '', references: ['AMA Physician Practice Benchmarking Survey. "Telehealth Adoption in Psychiatry." 2024.', 'American Telemedicine Association. "State of Telemental Health Report." 2025.'] },
        ],
        toolSpotlight: '/my-website',
        toolName: 'My Website',
        keyTakeaway: 'Telehealth is not a temporary trend — it\'s the dominant delivery model for psychiatric care. Marketing it effectively means owning telehealth-specific keywords before your competitors do.',
        quizQuestions: [
          { question: 'What percentage of psychiatrists now conduct telehealth visits weekly?', options: ['15%', '32%', '57%', '75%'], correctIndex: 2, explanation: 'According to AMA data, 57% of psychiatrists now conduct telehealth visits weekly, making it the dominant delivery model in mental health.' },
          { question: 'Why do telehealth patients have lower no-show rates?', options: ['They pay more', 'No commute barrier + comfort of home', 'They\'re more motivated', 'Insurance requires it'], correctIndex: 1, explanation: 'Removing the commute barrier is the #1 factor. Patients can attend from anywhere, reducing cancellations.' },
        ],
      },
      {
        slug: 'telehealth-seo',
        title: 'SEO for Virtual Visits',
        lastUpdated: '2026-06-01',
        content: [
          { type: 'intro', content: 'Traditional local SEO targets "psychiatrist near me." Telehealth SEO targets "online psychiatrist in [state]." These are different keywords with different strategies.' },
          { type: 'heading', content: 'High-Value Telehealth Keywords' },
          { type: 'list', content: 'Keywords to target on your website and GBP:', items: ['"online psychiatrist [state]"', '"virtual ADHD evaluation"', '"telehealth medication management"', '"online psychiatric nurse practitioner"', '"virtual anxiety treatment [state]"'] },
          { type: 'heading', content: 'GBP for Telehealth' },
          { type: 'text', content: 'Google Business Profile now supports "online appointments" as a service type. Enable it. Add "telehealth" to your business description. Create GBP posts about virtual visit availability.' },
          { type: 'tip', content: 'Create a dedicated "Telehealth" page on your website. Google rewards topic-specific pages over a single page trying to cover everything.' },
          { type: 'key_point', content: 'Telehealth SEO is about state-level targeting, not city-level. One optimized page can attract patients from an entire state.' },
          { type: 'reference', content: '', references: ['Moz. "Local Search Ranking Factors for Telehealth." 2025.', 'BrightLocal. "Telehealth Consumer Survey." 2025.'] },
        ],
        toolSpotlight: '/my-website',
        toolName: 'My Website',
        keyTakeaway: 'Telehealth SEO operates at the state level, not city level. One well-optimized telehealth page can attract patients from your entire service area.',
        quizQuestions: [
          { question: 'How does telehealth SEO differ from traditional local SEO?', options: ['It\'s the same', 'It targets state-level keywords instead of city-level', 'It doesn\'t use Google', 'It only works with paid ads'], correctIndex: 1, explanation: 'Telehealth SEO targets state-level keywords like "online psychiatrist in Texas" rather than city-level "psychiatrist near me."' },
          { question: 'What should you add to your GBP for telehealth?', options: ['Nothing — GBP is for physical locations only', '"Online appointments" service type and telehealth mentions', 'Your home address', 'A different listing for each state'], correctIndex: 1, explanation: 'GBP now supports online appointments. Enable it and mention telehealth in your business description and posts.' },
        ],
      },
      {
        slug: 'multi-state-marketing',
        title: 'Marketing Across State Lines',
        lastUpdated: '2026-06-01',
        content: [
          { type: 'intro', content: 'Multi-state licensing is the ultimate growth hack for telehealth PMHNPs. Each new state license multiplies your addressable market. But marketing across states requires strategy.' },
          { type: 'heading', content: 'Which States to Target' },
          { type: 'list', content: 'Prioritize states with:', items: ['High population + low PMHNP density (underserved markets)', 'NP full practice authority (no collaborating physician needed)', 'Interstate compact membership (ASLP/NLC for easier licensing)', 'Strong insurance reimbursement rates'] },
          { type: 'heading', content: 'Marketing Strategy Per State' },
          { type: 'steps', content: 'For each new state license:', stepItems: [{ step: 'Create a state-specific landing page', detail: '"Online Psychiatric Care in [State]" with local keywords and state-specific insurance info.' }, { step: 'Update your GBP service area', detail: 'Add the new state to your service area in Google Business Profile.' }, { step: 'Join state-specific groups', detail: 'Find therapist and PCP groups in that state\'s major cities.' }, { step: 'Update Psychology Today', detail: 'Add the new state and ZIP codes to your PT profile.' }] },
          { type: 'key_point', content: 'Each state-specific page you create is like opening a new office — but without the rent.' },
          { type: 'reference', content: '', references: ['American Association of Nurse Practitioners. "State Practice Environment Map." 2025.', 'National Council of State Boards of Nursing. "NLC Implementation Guide." 2025.'] },
        ],
        toolSpotlight: '/my-website',
        toolName: 'My Website',
        keyTakeaway: 'Each state license is a new market. Create state-specific landing pages and join local professional groups to build referral networks in each state.',
        quizQuestions: [
          { question: 'What\'s the most effective telehealth marketing strategy for a new state?', options: ['Facebook ads targeting that state', 'Create a state-specific landing page with local keywords', 'Wait for patients to find you', 'Only use Psychology Today'], correctIndex: 1, explanation: 'A state-specific landing page (e.g., "Online Psychiatric Care in Florida") targets state-level search terms and builds local SEO authority.' },
        ],
      },
    ],
  },

  // ====== COURSE 9: INSURANCE CREDENTIALING ======
  {
    slug: 'insurance-credentialing',
    title: 'Insurance Credentialing as Marketing',
    description: 'Being in-network is automatic marketing. Learn the step-by-step credentialing process, CAQH ProView setup, and how to turn insurance directories into patient acquisition channels.',
    category: 'Growth',
    icon: 'Shield',
    order: 9,
    estimatedMinutes: 25,
    certificateTitle: 'Certified in Insurance Credentialing Strategy',
    learningObjectives: {
      targetAudience: 'PMHNPs navigating insurance panel enrollment to expand patient access and practice revenue',
      objectives: [
        'Explain how insurance credentialing functions as a marketing channel for psychiatric practices',
        'Complete CAQH ProView setup accurately and maintain an audit-ready profile',
        'Navigate payer application processes and track enrollment status across multiple insurers',
      ],
    },
    lessons: [
      {
        slug: 'credentialing-is-marketing',
        title: 'Why Credentialing Is Your #1 Growth Strategy',
        lastUpdated: '2026-06-01',
        content: [
          { type: 'intro', content: 'Most PMHNPs think of credentialing as paperwork. It\'s not. Being in-network is the single most powerful marketing move you can make. The majority of patients filter by insurance acceptance BEFORE any other criteria when choosing a provider.', cardImage: '/images/cards/card-insurance-intro.png', cardImageAlt: 'Insurance credentialing as a marketing strategy' },
          { type: 'stat_callout', content: 'of consumers say insurance acceptance is the most important factor when choosing a healthcare provider', stat: '3 in 4', source: 'KFF Health Tracking Poll / MGMA Consumer Data, 2024' },
          { type: 'heading', content: 'The Math: In-Network vs Cash-Pay' },
          { type: 'text', content: 'Cash-pay practices: extensive marketing needed, higher no-show rates, price sensitivity. In-network practices: patients find YOU through insurance directories. Every major insurer has a "Find a Provider" tool that sends you pre-qualified patients for free.' },
          { type: 'heading', content: 'The Credentialing Timeline' },
          { type: 'text', content: 'Average credentialing takes 60-120 days per payer. Start NOW — every month you wait is a month of patients going to your in-network competitors instead.' },
          { type: 'warning', content: 'The #1 credentialing delay: incomplete applications. Missing documents restart the clock. Our checklist ensures you submit everything the first time.' },
          { type: 'key_point', content: 'Being in-network means insurance directories do your marketing for you. It\'s the closest thing to free patient acquisition that exists.' },
          { type: 'reference', content: '', references: ['MGMA. "Consumer Healthcare Search Behavior." 2025.', 'CAQH. "Provider Credentialing Standards." 2025.'] },
        ],
        toolSpotlight: '/growth-guide',
        toolName: 'Growth Guide',
        keyTakeaway: 'In-network status is automatic marketing. 3 in 4 patients search by insurance first. Every month without credentialing is lost patient volume.',
        quizQuestions: [
          { question: 'How important is insurance acceptance when patients choose a mental health provider?', options: ['Barely matters', 'Somewhat important', '3 in 4 patients say it\'s the #1 factor', 'Only matters for medication'], correctIndex: 2, explanation: 'Approximately 3 in 4 consumers say insurance acceptance is the most important factor when choosing a healthcare provider, making credentialing a top growth strategy.' },
          { question: 'How long does typical insurance credentialing take?', options: ['1-2 weeks', '30 days', '60-120 days', '6+ months'], correctIndex: 2, explanation: 'Average credentialing takes 60-120 days. The most common delay is incomplete applications.' },
        ],
      },
      {
        slug: 'caqh-proview-setup',
        title: 'CAQH ProView: Your Credentialing Foundation',
        lastUpdated: '2026-06-01',
        content: [
          { type: 'intro', content: 'CAQH ProView is the centralized credentialing system used by 1.4 million+ healthcare providers. Every major insurer pulls from it. Set it up once, and it streamlines every future application.' },
          { type: 'heading', content: 'Setting Up CAQH ProView' },
          { type: 'steps', content: 'Step-by-step CAQH setup:', stepItems: [{ step: 'Register at proview.caqh.org', detail: 'You\'ll need your NPI number, state license number, and DEA registration.' }, { step: 'Complete all 15 sections', detail: 'Personal info, education, training, work history, licenses, malpractice insurance, references.' }, { step: 'Upload documents', detail: 'State license, DEA certificate, malpractice insurance certificate, board certification, diplomas.' }, { step: 'Attest quarterly', detail: 'CAQH requires re-attestation every 120 days. Set a calendar reminder.' }] },
          { type: 'warning', content: 'CRITICAL: Missing or expired documents are the #1 cause of credentialing delays. Check every upload before submitting.' },
          { type: 'heading', content: 'Documents Checklist' },
          { type: 'list', content: 'Have these ready before starting:', items: ['NPI Number (Type 1 for individual)', 'State nursing license (each state you practice in)', 'DEA registration', 'Board certification (ANCC)', 'Professional liability/malpractice insurance certificate', 'Curriculum vitae (complete work history)', 'W-9 form', 'Voided check or direct deposit form', 'Two professional references'] },
          { type: 'key_point', content: 'CAQH is the foundation. Complete it thoroughly ONCE, and every future payer application pulls from it automatically.' },
          { type: 'reference', content: '', references: ['CAQH. "ProView User Guide." 2025.', 'AMA. "Credentialing Best Practices for New Practitioners." 2025.'] },
        ],
        toolSpotlight: '/growth-guide',
        toolName: 'Growth Guide',
        keyTakeaway: 'CAQH ProView is your credentialing command center. Complete it thoroughly once, re-attest quarterly, and every payer application becomes easier.',
        quizQuestions: [
          { question: 'How often does CAQH require re-attestation?', options: ['Monthly', 'Every 120 days', 'Annually', 'Never'], correctIndex: 1, explanation: 'CAQH requires re-attestation every 120 days (quarterly). Set a calendar reminder so your profile doesn\'t lapse.' },
          { question: 'What\'s the #1 cause of credentialing delays?', options: ['Too many applications', 'Missing or expired documents', 'Background checks', 'Slow insurance companies'], correctIndex: 1, explanation: 'Incomplete applications with missing documents are the most common cause of delays. Complete your CAQH profile fully before applying to payers.' },
        ],
      },
      {
        slug: 'payer-applications',
        title: 'Applying to Insurance Panels',
        lastUpdated: '2026-06-01',
        content: [
          { type: 'intro', content: 'Once CAQH is set up, you\'ll apply to individual insurance panels. Not all payers are equal — prioritize by local market coverage and reimbursement rates.' },
          { type: 'heading', content: 'Which Payers to Apply To First' },
          { type: 'list', content: 'Priority order for most markets:', items: ['1. Blue Cross Blue Shield (largest national network)', '2. Aetna', '3. Cigna', '4. UnitedHealthcare / Optum', '5. Your state\'s Medicaid managed care plans', '6. Medicare (if your patient population skews older)', '7. Regional/local plans specific to your state'] },
          { type: 'heading', content: 'The Application Process' },
          { type: 'text', content: 'Each payer has its own portal and process, but most pull from your CAQH profile. Typical steps: (1) Apply online through the payer\'s provider portal. (2) They verify your CAQH data. (3) Primary source verification (60-90 days). (4) Contract negotiation. (5) Effective date — you\'re in-network.' },
          { type: 'tip', content: 'Apply to 3-4 payers simultaneously. Don\'t wait for one to complete before starting the next — they process in parallel.' },
          { type: 'key_point', content: 'Apply to your top 4 payers simultaneously. Each one that approves is like hiring a free marketing agency that sends you pre-qualified patients.' },
          { type: 'reference', content: '', references: ['American Medical Association. "Insurance Panel Enrollment Guide." 2025.', 'MGMA. "Payer Contracting Best Practices." 2025.'] },
        ],
        toolSpotlight: '/growth-guide',
        toolName: 'Growth Guide',
        keyTakeaway: 'Apply to 3-4 payers at once, prioritizing by local market coverage. Each approved panel is a free patient acquisition channel.',
        quizQuestions: [
          { question: 'Should you apply to one payer at a time?', options: ['Yes — it\'s less confusing', 'No — apply to 3-4 simultaneously since they process in parallel', 'Only if you have multiple state licenses', 'It depends on the payer'], correctIndex: 1, explanation: 'Payer applications are processed independently. Apply to 3-4 at once to get in-network faster across more plans.' },
        ],
      },
    ],
  },

  // ====== COURSE 10: PATIENT EXPERIENCE ======
  {
    slug: 'patient-experience',
    title: 'Patient Experience Optimization',
    description: 'Reduce no-shows, optimize your intake flow, and turn satisfied patients into Google reviewers and referral sources. Every 0.1 star improvement increases patient volume 5-9%.',
    category: 'Growth',
    icon: 'Star',
    order: 10,
    estimatedMinutes: 25,
    certificateTitle: 'Certified in Patient Experience Optimization',
    learningObjectives: {
      targetAudience: 'PMHNPs focused on patient retention, satisfaction, and word-of-mouth growth',
      objectives: [
        'Calculate the ROI of patient experience improvements for a psychiatric practice',
        'Implement evidence-based strategies to reduce no-shows and last-minute cancellations',
        'Transform satisfied patients into active referral sources and brand advocates',
      ],
    },
    lessons: [
      {
        slug: 'patient-experience-roi',
        title: 'The ROI of Patient Experience',
        lastUpdated: '2026-06-01',
        content: [
          { type: 'intro', content: 'Patient experience isn\'t just about being nice. It\'s a measurable marketing metric. Higher Google ratings directly correlate with increased patient volume — and 84% of patients won\'t consider a provider rated below 4 stars. Happy patients leave reviews, refer friends, and stay longer.', cardImage: '/images/cards/card-patient-intro.png', cardImageAlt: 'Patient experience as a marketing metric' },
          { type: 'stat_callout', content: 'of patients won\'t book with a healthcare provider rated below 4 stars on Google', stat: '84%', source: 'Software Advice / PatientPop Healthcare Consumer Survey, 2023' },
          { type: 'heading', content: 'The Patient Experience Flywheel' },
          { type: 'text', content: 'Great experience → Google review → higher ranking → more patients → more reviews → even higher ranking. This is a compounding growth loop that costs nothing to maintain once established.' },
          { type: 'heading', content: 'Where PMHNPs Lose Patients' },
          { type: 'list', content: 'The biggest drop-off points:', items: ['Intake forms (20-30% abandon lengthy paperwork)', 'No-shows (average 18% in mental health)', 'First appointment experience (30% don\'t return after first visit)', 'Follow-up gaps (no system for re-engagement)'] },
          { type: 'key_point', content: 'Patient experience is your most powerful — and most overlooked — marketing channel. Fix the drop-off points and growth compounds automatically.' },
          { type: 'reference', content: '', references: ['Press Ganey. "The Patient Experience Imperative." 2025.', 'MGMA. "No-Show Rates in Mental Health Practices." 2025.'] },
        ],
        toolSpotlight: REVIEW_CHAT_HREF,
        toolName: 'Sprout',
        keyTakeaway: 'Patient experience drives a flywheel: better experience → more reviews → higher ranking → more patients. Fix the drop-off points and growth compounds.',
        quizQuestions: [
          { question: 'What percentage of patients won\'t book with a provider rated below 4 stars on Google?', options: ['25%', '50%', '84%', '95%'], correctIndex: 2, explanation: 'Research shows 84% of patients won\'t consider a healthcare provider rated below 4 stars, making your Google rating one of the most important marketing metrics.' },
          { question: 'What percentage of patients abandon lengthy intake forms?', options: ['5%', '10-15%', '20-30%', '50%+'], correctIndex: 2, explanation: '20-30% of patients abandon mental health intake when paperwork is too long. Multi-step forms with progress bars reduce this significantly.' },
        ],
      },
      {
        slug: 'reducing-no-shows',
        title: 'Reducing No-Shows by 50%',
        lastUpdated: '2026-06-01',
        content: [
          { type: 'intro', content: 'The average mental health no-show rate is 18%. Each no-show costs you $150-300 in lost revenue. But evidence-based strategies can cut your no-show rate in half.' },
          { type: 'heading', content: 'The 3-Touch Reminder System' },
          { type: 'steps', content: 'Evidence-based reminder sequence:', stepItems: [{ step: '7 days before', detail: 'Email confirmation with appointment details, provider bio, and what to expect.' }, { step: '24 hours before', detail: 'Text message: "Looking forward to seeing you tomorrow at [time]. Reply C to confirm or R to reschedule."' }, { step: '2 hours before', detail: 'Final text: "Your appointment with [Provider] is in 2 hours. [Telehealth link / Office address]."' }] },
          { type: 'heading', content: 'Cancellation Policy That Works' },
          { type: 'text', content: 'The best cancellation policy is one that prevents no-shows without punishing patients. Require 24-hour notice, but make rescheduling easy. The goal is to fill the slot, not to penalize.' },
          { type: 'tip', content: 'For telehealth: include the video link in every reminder. Reducing friction to join = reducing no-shows.' },
          { type: 'key_point', content: 'A 3-touch reminder system (7 days, 24 hours, 2 hours) cuts no-shows by 50%. Each saved appointment is $150-300 in recovered revenue.' },
          { type: 'reference', content: '', references: ['Journal of Medical Internet Research. "Appointment Reminder Effectiveness." 2025.', 'MGMA. "No-Show Reduction Strategies." 2025.'] },
        ],
        toolSpotlight: '/dashboard',
        toolName: 'Daily Moves',
        keyTakeaway: 'A 3-touch reminder system (email at 7 days, text at 24 hours, text at 2 hours) can cut no-shows by 50%.',
        quizQuestions: [
          { question: 'What\'s the average mental health no-show rate?', options: ['5%', '12%', '18%', '30%'], correctIndex: 2, explanation: 'The average mental health no-show rate is 18%, costing practices $150-300 per missed appointment.' },
          { question: 'How many reminder touches are optimal before an appointment?', options: ['1 (day before)', '2 (week + day before)', '3 (week, day, 2 hours)', '5 (daily for a week)'], correctIndex: 2, explanation: 'Research shows 3 touches (7 days, 24 hours, 2 hours before) is optimal — enough to remind without annoying.' },
        ],
      },
      {
        slug: 'patients-as-marketers',
        title: 'Turning Patients into Your Marketing Team',
        lastUpdated: '2026-06-01',
        content: [
          { type: 'intro', content: 'Your best marketing team is your existing patient base. Satisfied patients who leave reviews, tell friends, and refer family members generate more growth than any ad campaign.' },
          { type: 'heading', content: 'The Post-Session Review Window' },
          { type: 'text', content: 'There\'s a 2-hour window after a positive session where patients are most likely to leave a review. Our Review Booster tool helps you capture this moment with a warm, HIPAA-compliant text message.' },
          { type: 'heading', content: 'The NPS Feedback Loop' },
          { type: 'text', content: 'Use the NPS survey to systematically collect feedback. All respondents — regardless of score — see the Google review option. Low scores trigger private feedback so you can improve. High scores become public social proof.' },
          { type: 'heading', content: 'Word-of-Mouth Amplification' },
          { type: 'list', content: 'How to encourage organic referrals:', items: ['Provide exceptional first-visit experience (sets the tone)', 'Follow up between appointments (shows you care beyond the visit)', 'Make it easy to refer: "If you know someone struggling, I have openings"', 'Send the NPS survey link after positive interactions', 'Thank patients who refer others (a simple thank-you text goes far)'] },
          { type: 'key_point', content: 'Happy patients are your best marketers. Make it easy for them to leave reviews and refer others — they want to, they just need a nudge.' },
          { type: 'reference', content: '', references: ['BrightLocal. "Consumer Review Survey." 2025.', 'Journal of Healthcare Management. "Patient Referral Behaviors." 2025.'] },
        ],
        toolSpotlight: REVIEW_CHAT_HREF,
        toolName: 'Sprout',
        keyTakeaway: 'Your best marketing team is your existing patients. Make it easy for them to leave reviews (2-hour window post-session) and refer friends.',
        quizQuestions: [
          { question: 'When is the best time to request a Google review?', options: ['At checkout', '1-2 hours after a positive session', 'A week later', 'At the next appointment'], correctIndex: 1, explanation: 'The 2-hour window after a positive session is when patients are most motivated to share their experience.' },
          { question: 'What should happen when a patient gives a low NPS score?', options: ['Ignore it', 'They still see the Google review option + you get a private alert', 'Only show them a private feedback form', 'Send them an apology email'], correctIndex: 1, explanation: 'Per FTC/Google compliance, ALL respondents see the review link. Low scores also trigger private feedback for your improvement.' },
        ],
      },
    ],
  },
];

// ============================================
// COURSE THEMES (visual identity per course)
// ============================================

export const COURSE_THEMES: Record<string, { gradient: string; iconBg: string; emoji: string }> = {
  'referral-relationships': { gradient: 'from-blue-500 to-cyan-400', iconBg: 'bg-blue-500', emoji: '🤝' },
  'getting-reviews': { gradient: 'from-amber-500 to-orange-400', iconBg: 'bg-amber-500', emoji: '⭐' },
  'psychology-today': { gradient: 'from-emerald-500 to-teal-400', iconBg: 'bg-emerald-500', emoji: '🔍' },
  'community-groups': { gradient: 'from-purple-500 to-pink-400', iconBg: 'bg-purple-500', emoji: '👥' },
  'building-your-brand': { gradient: 'from-rose-500 to-red-400', iconBg: 'bg-rose-500', emoji: '🎨' },
  'practice-website': { gradient: 'from-indigo-500 to-violet-400', iconBg: 'bg-indigo-500', emoji: '🌐' },
  'analytics-for-clinicians': { gradient: 'from-slate-700 to-slate-500', iconBg: 'bg-slate-600', emoji: '📊' },
  'telehealth-marketing': { gradient: 'from-sky-500 to-blue-400', iconBg: 'bg-sky-500', emoji: '💻' },
  'insurance-credentialing': { gradient: 'from-green-600 to-emerald-400', iconBg: 'bg-green-600', emoji: '🛡️' },
  'patient-experience': { gradient: 'from-pink-500 to-fuchsia-400', iconBg: 'bg-pink-500', emoji: '❤️' },
};

// ============================================
// READING TIME CALCULATOR
// ============================================

export function calculateReadingTime(lesson: LessonData): number {
  const WORDS_PER_MINUTE = 200;
  let wordCount = 0;
  for (const section of lesson.content) {
    if (section.content) wordCount += section.content.split(/\s+/).length;
    if (section.items) section.items.forEach(item => { wordCount += item.split(/\s+/).length; });
    if (section.stepItems) section.stepItems.forEach(s => { wordCount += s.step.split(/\s+/).length + s.detail.split(/\s+/).length; });
    if (section.options) section.options.forEach(o => { wordCount += o.label.split(/\s+/).length + o.feedback.split(/\s+/).length; });
    if (section.references) section.references.forEach(r => { wordCount += r.split(/\s+/).length; });
    if (section.takeawayItems) section.takeawayItems.forEach(t => { wordCount += t.split(/\s+/).length; });
  }
  // Add time for quiz questions
  wordCount += lesson.quizQuestions.reduce((acc, q) => acc + q.question.split(/\s+/).length + q.options.join(' ').split(/\s+/).length, 0);
  return Math.max(2, Math.ceil(wordCount / WORDS_PER_MINUTE));
}

// ============================================
// COURSE RECOMMENDATION GRAPH
// ============================================

export const COURSE_RECOMMENDATIONS: Record<string, { next: string; reason: string }[]> = {
  'referral-relationships': [
    { next: 'getting-reviews', reason: 'Quick win — build social proof to complement your referral network' },
    { next: 'community-groups', reason: 'Expand your reach into online communities where referral partners hang out' },
  ],
  'getting-reviews': [
    { next: 'psychology-today', reason: 'Maximize your online profile where patients actually search' },
    { next: 'building-your-brand', reason: 'Build a consistent brand voice that makes reviews more impactful' },
  ],
  'psychology-today': [
    { next: 'practice-website', reason: 'Your website is the next step — where PT visitors land after clicking your profile' },
    { next: 'building-your-brand', reason: 'Strengthen your brand positioning to stand out on PT' },
  ],
  'community-groups': [
    { next: 'building-your-brand', reason: 'Craft a consistent voice that resonates across all your community posts' },
    { next: 'referral-relationships', reason: 'Turn your best group connections into referral partnerships' },
  ],
  'building-your-brand': [
    { next: 'practice-website', reason: 'Apply your brand to your digital home — your practice website' },
    { next: 'analytics-for-clinicians', reason: 'Learn to measure whether your brand is actually converting' },
  ],
  'practice-website': [
    { next: 'analytics-for-clinicians', reason: 'Track what\'s working on your site and optimize for conversions' },
    { next: 'getting-reviews', reason: 'Add social proof to your website to boost conversions' },
  ],
  'analytics-for-clinicians': [
    { next: 'referral-relationships', reason: 'Use your data insights to build smarter referral strategies' },
    { next: 'psychology-today', reason: 'Apply analytics thinking to optimize your PT profile performance' },
  ],
  'telehealth-marketing': [
    { next: 'practice-website', reason: 'Build telehealth-optimized landing pages on your website' },
    { next: 'analytics-for-clinicians', reason: 'Track which states and keywords drive your virtual patients' },
  ],
  'insurance-credentialing': [
    { next: 'telehealth-marketing', reason: 'Market your newly credentialed services to a wider audience' },
    { next: 'referral-relationships', reason: 'Referring providers want to know which insurances you accept' },
  ],
  'patient-experience': [
    { next: 'getting-reviews', reason: 'Happy patients leave reviews — systematize the ask' },
    { next: 'community-groups', reason: 'Turn satisfied patients into word-of-mouth advocates in community groups' },
  ],
};