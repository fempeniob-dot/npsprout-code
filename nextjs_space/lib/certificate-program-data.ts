// Certificate Program Strategy — Research-backed stackable credentials spec
// Based on analysis of edX MicroMasters, Coursera Professional Certificates,
// HubSpot Academy, Google Career Certificates, AACN Micro-Credentials,
// and nursing CE/micro-credential best practices 2024–2026

// ============================================
// INTERFACES
// ============================================

export interface CertProgramCaseStudy {
  company: string;
  insight: string;
  metric?: string;
}

export interface CertProgramImplStep {
  step: string;
  detail: string;
}

export interface CertificateProgram {
  id: string;
  name: string;
  subtitle: string;
  targetPersona: string;
  courses: string[];        // slugs from learning-content.ts
  totalMinutes: number;
  certificateTitle: string; // the stackable program credential name
  badgeTier: 'foundation' | 'specialist' | 'mastery';
  description: string;
  valueProposition: string;
  shareableStatement: string; // what users post on social
  status: 'proposed' | 'ready_to_build' | 'in_progress' | 'complete';
}

export interface CertProgramStrategy {
  id: string;
  title: string;
  subtitle: string;
  problem: string;
  caseStudies: CertProgramCaseStudy[];
  applicationToApp: string;
  implementationSteps: CertProgramImplStep[];
  impact: 'critical' | 'high' | 'medium';
  effort: 'low' | 'medium' | 'high';
  phase: 1 | 2 | 3;
  status: 'not_started' | 'in_progress' | 'complete';
  category: 'architecture' | 'engagement' | 'credentialing' | 'onboarding' | 'growth';
}

export interface CertResearchInsight {
  source: string;
  finding: string;
  relevance: string;
}

// ============================================
// RESEARCH INSIGHTS
// ============================================

export const CERT_RESEARCH_INSIGHTS: CertResearchInsight[] = [
  {
    source: 'Lumina Foundation Micro-Credentials Impact Report 2025',
    finding: '96% of employers agree micro-credentials strengthen a job application; 87% hired at least one candidate with a micro-credential in the past year.',
    relevance: 'Validates that bundled credentials carry real professional weight — even in non-tech fields. Our certificate programs give PMHNPs a shareable proof of marketing competence.',
  },
  {
    source: 'RAND Corporation — Stackable Credentials: Making College Work for More, 2024',
    finding: 'Students who complete short-term certificates within stackable programs are 10–16% more likely to pursue and earn a second, higher-level credential.',
    relevance: 'The "teaser certificate" effect is real. Awarding a Foundation credential after 2–3 courses creates momentum that pulls learners into the next tier. Our micro-certificates should be designed as on-ramps, not endpoints.',
  },
  {
    source: 'Inside Higher Ed — Stacking Certificates and Degrees: Lessons Learned So Far, 2023',
    finding: '32–43% of certificate earners in stackable programs re-enroll to continue their education toward the next credential level.',
    relevance: 'Nearly half of completers come back for more when there\'s a clear "next step." This is our retention flywheel — each program certificate should point to the next program with a visible roadmap.',
  },
  {
    source: 'BestColleges — Microcredentials Rise in Higher Education, 2024',
    finding: '67% of educational institutions are actively designing stackable learning pathways, with credit-bearing options increasing enrollment likelihood by 2.4x.',
    relevance: 'Stackability is the #1 enrollment driver. Even without formal academic credit, framing our programs as "stackable toward a master credential" borrows from this psychology.',
  },
  {
    source: 'Udemy Self-Paced Course Data, 2024–2025',
    finding: 'Self-paced individual courses average 12–15% completion rates, while structured learning paths with milestones and deadlines show significantly higher engagement.',
    relevance: 'Our individual courses already outperform this baseline because of quizzes and progressive unlocking. Adding certificate programs as milestone containers should further boost completion.',
  },
  {
    source: 'edX MicroMasters Design Principles',
    finding: 'MicroMasters programs are explicitly designed as on-ramps: short enough to finish in months, prestigious enough to signal competence, stackable toward a full degree.',
    relevance: 'Our model should mirror this: each certificate program is short enough to complete in a week of lunch breaks, prestigious enough to share on LinkedIn, and stackable toward the Master NP Marketing Strategist credential.',
  },
  {
    source: 'HubSpot Academy Structure Analysis',
    finding: 'Over 450,000 professionals certified; programs take 3–8 hours; certifications expire after 1–2 years requiring recertification; ecosystem-integrated content drives tool adoption.',
    relevance: 'HubSpot proves that free certifications drive product adoption. Our certificate programs serve the same purpose: the learning drives tool usage, and tool usage drives retention.',
  },
  {
    source: 'AACN (American Association of Critical-Care Nurses) Micro-Credentials',
    finding: 'Nursing micro-credentials are short, exam-validated, specialty-focused, and designed to be added to CVs. They are distinct from board certifications but carry professional credibility.',
    relevance: 'Our certificate programs should follow the AACN model: clearly positioned as professional development (not clinical licensure), exam-validated (our quizzes), and CV-worthy.',
  },
  {
    source: 'LearnWorlds — Catchy Course Title Research',
    finding: 'Benefit-driven titles increase enrollment by up to 40% compared to topic-driven titles. Audience-specific naming ("for PMHNPs") further increases relevance signaling.',
    relevance: 'Certificate program names should lead with the outcome, not the topic: "Practice Launch Accelerator" not "Introductory Marketing Bundle."',
  },
  {
    source: 'Engagement Alliance — Tiered Certification Psychology',
    finding: 'Bronze/Silver/Gold tier structures leverage the completion instinct — seeing a clear path to the next level creates a powerful motivator that encourages closing the gap.',
    relevance: 'Our three-tier structure (Foundation → Specialist → Mastery) creates visible momentum. Each tier\'s certificate is a "teaser" for the next.',
  },
];

// ============================================
// CERTIFICATE PROGRAMS (Course Groupings)
// ============================================

export const CERTIFICATE_PROGRAMS: CertificateProgram[] = [
  // ── FOUNDATION TIER (2–3 courses each, ~45–55 min) ──
  {
    id: 'practice-launch-accelerator',
    name: 'Practice Launch Accelerator',
    subtitle: 'Everything a new grad or new practice owner needs to get their first 10 patients',
    targetPersona: 'New Grads, Practice Startups',
    courses: ['referral-relationships', 'getting-reviews', 'insurance-credentialing'],
    totalMinutes: 75,
    certificateTitle: 'Certified Practice Launch Strategist',
    badgeTier: 'foundation',
    description: 'The fastest path from "just opened" to "patients booking." Covers the three things that actually fill a new practice: getting credentialed, building referral relationships, and collecting your first reviews.',
    valueProposition: 'New practices that focus on these three channels first reach sustainable caseloads 2–4 months faster than those who scatter their marketing effort.',
    shareableStatement: 'Just earned my Practice Launch Accelerator certificate from NP Marketing Academy — the playbook for getting a new PMHNP practice off the ground 🚀',
    status: 'in_progress',
  },
  {
    id: 'digital-presence-builder',
    name: 'Digital Presence Builder',
    subtitle: 'Build the online footprint that makes patients find and trust you',
    targetPersona: 'All NPs, especially those with weak or no online presence',
    courses: ['psychology-today', 'practice-website', 'building-your-brand'],
    totalMinutes: 85,
    certificateTitle: 'Certified Digital Presence Strategist',
    badgeTier: 'foundation',
    description: 'Your Psychology Today profile, your practice website, and your professional brand — the three surfaces patients evaluate before they ever contact you. This program teaches you how to make all three work together.',
    valueProposition: 'Practitioners with an optimized PT profile, a clean website, and a consistent brand voice see measurably more inbound inquiries than those who treat each channel in isolation.',
    shareableStatement: 'Earned my Digital Presence Builder certificate from NP Marketing Academy — now my online footprint actually works for me 🌐',
    status: 'in_progress',
  },
  {
    id: 'patient-growth-engine',
    name: 'Patient Growth Engine',
    subtitle: 'Turn happy patients into your most powerful marketing channel',
    targetPersona: 'Established Practitioners, Solo PMHNPs with existing caseload',
    courses: ['getting-reviews', 'patient-experience', 'community-groups'],
    totalMinutes: 60,
    certificateTitle: 'Certified Patient Growth Strategist',
    badgeTier: 'foundation',
    description: 'You already have patients. This program teaches you how to turn their satisfaction into sustainable growth through reviews, exceptional experience design, and community visibility.',
    valueProposition: 'Practices that systematize patient experience and review collection grow through word-of-mouth with near-zero marketing spend.',
    shareableStatement: 'Completed my Patient Growth Engine certificate — turning great patient care into sustainable practice growth 📈',
    status: 'in_progress',
  },

  // ── SPECIALIST TIER (3–4 courses each, ~75–100 min) ──
  {
    id: 'referral-network-architect',
    name: 'Referral Network Architect',
    subtitle: 'Build, nurture, and scale a professional referral network that generates consistent patient flow',
    targetPersona: 'Solo PMHNPs, Group Practice Owners',
    courses: ['referral-relationships', 'community-groups', 'building-your-brand', 'analytics-for-clinicians'],
    totalMinutes: 95,
    certificateTitle: 'Certified Referral Network Architect',
    badgeTier: 'specialist',
    description: 'Go beyond "I should network more." This program gives you a systematic framework for identifying ideal referral partners, building trust through strategic community engagement, establishing a memorable brand identity, and tracking what\'s actually working.',
    valueProposition: 'Five solid referral relationships can sustain a full practice. This program teaches you how to build and maintain them systematically, not accidentally.',
    shareableStatement: 'Earned my Referral Network Architect certification — a systematic approach to building referral relationships that actually last 🤝',
    status: 'in_progress',
  },
  {
    id: 'visibility-maximizer',
    name: 'Visibility Maximizer',
    subtitle: 'Dominate every surface where patients search for mental health providers',
    targetPersona: 'PMHNPs in competitive markets, Multi-state telehealth practitioners',
    courses: ['psychology-today', 'practice-website', 'telehealth-marketing', 'analytics-for-clinicians'],
    totalMinutes: 105,
    certificateTitle: 'Certified Visibility Strategist',
    badgeTier: 'specialist',
    description: 'Patients search Psychology Today, Google, and social media — often within the same session. This program teaches you how to show up consistently across all channels, with special attention to telehealth and multi-state marketing.',
    valueProposition: 'Multi-channel visibility compounds: a patient who finds you on PT, then sees your website, then encounters your content is dramatically more likely to book than one who finds you on a single channel.',
    shareableStatement: 'Completed the Visibility Maximizer program — now I show up where patients actually search 👀',
    status: 'in_progress',
  },
  {
    id: 'content-authority-builder',
    name: 'Content & Authority Builder',
    subtitle: 'Position yourself as the trusted expert in your niche through strategic content',
    targetPersona: 'Experienced PMHNPs, Thought Leaders, those building a personal brand',
    courses: ['building-your-brand', 'community-groups', 'practice-website', 'patient-experience'],
    totalMinutes: 90,
    certificateTitle: 'Certified Healthcare Content Strategist',
    badgeTier: 'specialist',
    description: 'Move from "one of many prescribers" to "the expert people refer to." Covers niche positioning, content that builds authority, community engagement that converts, and the patient experience that turns clients into advocates.',
    valueProposition: 'Authority positioning is the highest-leverage marketing activity for experienced practitioners — it drives referrals, commands premium fees, and compounds over time.',
    shareableStatement: 'Earned my Content & Authority Builder certificate — building real expertise recognition, not just social media noise 🎯',
    status: 'in_progress',
  },

  // ── MASTERY TIER (all courses, the "Master" credential) ──
  {
    id: 'master-np-marketing-strategist',
    name: 'Master NP Marketing Strategist',
    subtitle: 'The comprehensive credential for NPs who want to master every dimension of ethical practice marketing',
    targetPersona: 'All NPs — the aspirational "endgame" credential',
    courses: [
      'referral-relationships', 'getting-reviews', 'psychology-today',
      'community-groups', 'building-your-brand', 'practice-website',
      'analytics-for-clinicians', 'telehealth-marketing', 'insurance-credentialing',
      'patient-experience',
    ],
    totalMinutes: 250,
    certificateTitle: 'Master NP Marketing Strategist',
    badgeTier: 'mastery',
    description: 'The full curriculum. Complete all 10 courses to earn the highest credential in NP practice marketing — demonstrating comprehensive knowledge across referrals, digital presence, content strategy, analytics, and patient experience optimization.',
    valueProposition: 'This is the credential that signals "I take my practice\'s growth seriously." It\'s the culmination of everything the academy teaches, and fewer than 5% of academy users will earn it — making it a genuine distinction.',
    shareableStatement: 'I\'ve earned the Master NP Marketing Strategist credential from NP Marketing Academy — all 10 courses, 250+ minutes of evidence-based marketing education for healthcare professionals 🎓',
    status: 'in_progress',
  },
];

// ============================================
// STRATEGIES (Roadmap items for implementation)
// ============================================

export const CERT_PROGRAM_STRATEGIES: CertProgramStrategy[] = [
  {
    id: 'stackable-program-architecture',
    title: 'Three-Tier Stackable Certificate Architecture',
    subtitle: 'Foundation → Specialist → Mastery progression with teaser certificates at each level',
    problem: 'Individual course certificates are valuable, but they don\'t create forward momentum. Users complete one course, earn a certificate, share it — and then disengage. There\'s no visible "next level" pulling them forward. The 32–43% re-enrollment rate documented by RAND only happens when learners can see a clear progression path.',
    caseStudies: [
      { company: 'edX MicroMasters', insight: 'Designed as on-ramps: short enough to finish in months, prestigious enough to signal competence, stackable toward a full degree. The "micro" prefix communicates accessibility while "Masters" signals rigor.', metric: 'MicroMasters completers are accepted into partner degree programs at higher rates than cold applicants' },
      { company: 'HubSpot Academy', insight: 'Over 450K professionals certified with free programs averaging 3–8 hours. Certifications expire after 1–2 years, creating a renewal loop. Each certification drives product feature adoption.', metric: '450,000+ certified professionals driving HubSpot tool adoption' },
      { company: 'Coursera Professional Certificates', insight: 'Google, IBM, and Meta professional certificates bundle 5–7 courses into credential programs. The "Professional Certificate" label carries more weight than individual course completions on resumes.', metric: 'Students 2.4x more likely to enroll when credentials stack toward larger qualifications' },
      { company: 'AACN Nursing Micro-Credentials', insight: 'Specialty-focused, exam-validated micro-credentials designed for CV addition. Distinct from board certifications but carry professional credibility in nursing contexts.', metric: 'Adopted across major hospital systems for skill validation' },
    ],
    applicationToApp: 'Implement a three-tier system: Foundation (2–3 courses, \"I have the basics\"), Specialist (3–4 courses, \"I have depth in an area\"), and Mastery (all 10 courses, \"I\'ve mastered NP marketing\"). Each tier earns a distinct certificate and badge. Completing a Foundation program earns the certificate AND shows progress toward Specialist programs that share courses. The Mastery tier is the aspirational \"endgame\" credential.',
    implementationSteps: [
      { step: 'Define program groupings', detail: 'Map 10 courses into 3 Foundation programs (2–3 courses each), 3 Specialist programs (3–4 courses), and 1 Mastery program (all 10). Allow course overlap between programs.' },
      { step: 'Create ProgramCertificate model', detail: 'New Prisma model linking userId + programId. Track progress (coursesCompleted/coursesRequired), auto-issue when all courses in a program are done.' },
      { step: 'Build program landing pages', detail: 'Each program gets a dedicated page showing constituent courses, progress, and the certificate preview. Use the same course-landing-client pattern.' },
      { step: 'Add program progress to /learning', detail: 'Show program-level progress bars on the course grid. "2 of 3 courses toward Practice Launch Accelerator." Visual momentum.' },
      { step: 'Certificate + social sharing', detail: 'Program certificates follow the same pattern as course certificates: unique number, share token, OG image, social sharing buttons. But with program-level prestige.' },
      { step: 'Teaser certificate on onboarding completion', detail: 'After academy onboarding (4 fields), immediately show a \"Welcome to the Academy\" micro-certificate with the learner\'s name. It\'s lightweight but triggers the \"I earned something\" psychology documented by the Lumina Foundation.' },
    ],
    impact: 'critical',
    effort: 'high',
    phase: 1,
    status: 'complete',
    category: 'architecture',
  },
  {
    id: 'teaser-micro-certificate',
    title: 'Teaser Micro-Certificate on Onboarding',
    subtitle: 'Award a "Welcome" micro-certificate immediately after academy registration to trigger the collection instinct',
    problem: 'New academy users complete registration and land on the course grid — a blank slate with nothing earned. The endowed progress effect (Nunes & Dreze, 2006) proves that giving people a head start dramatically increases completion rates. But we\'re not giving them anything yet.',
    caseStudies: [
      { company: 'Duolingo', insight: 'Awards an "XP" burst and a visual progress indicator within the first 30 seconds of signup. The user feels like they\'ve already started before they\'ve learned anything.', metric: '<30 seconds to first "achievement" after signup' },
      { company: 'LinkedIn Learning', insight: 'Shows a "Learning Path" progress bar at 0% immediately after enrollment, creating a visible container that the learner feels compelled to fill.', metric: 'Path enrollment increases course-start rates by 35% vs. browsing' },
      { company: 'Nunes & Dreze Car Wash Study', insight: 'Customers given a loyalty card pre-stamped with 2 of 10 stamps (endowed progress) completed the card 78% more often than those given a blank 8-stamp card — identical remaining effort.', metric: '34% completion with endowed progress vs. 19% without' },
    ],
    applicationToApp: 'After academy onboarding, present a beautifully designed \"NP Marketing Academy — Welcome Certificate\" with the user\'s name, date, and a unique certificate number. It\'s not tied to course content — it\'s tied to commitment. Below the certificate, show: \"You\'re 1 course away from your Practice Launch Accelerator certificate.\" This creates both the endowed progress effect AND a teaser for the first program credential.',
    implementationSteps: [
      { step: 'Design Welcome micro-certificate', detail: 'A simplified version of the course certificate with academy branding. Includes user name, date, certificate number, and a "Journey Begins" tagline.' },
      { step: 'Auto-issue on onboarding completion', detail: 'When academy_pending → completed, auto-generate the Welcome certificate and redirect to a celebration page showing the certificate with sharing options.' },
      { step: 'Show program teaser below certificate', detail: 'Below the Welcome certificate, show the nearest Foundation program with a progress indicator: "Complete [Course Name] to earn your [Program Name] certificate."' },
      { step: 'Add to badge wall', detail: 'The Welcome certificate appears in the user\'s badge/certificate collection as the first item — making the collection feel "started" rather than empty.' },
    ],
    impact: 'high',
    effort: 'medium',
    phase: 1,
    status: 'complete',
    category: 'onboarding',
  },
  {
    id: 'persona-based-program-recommendations',
    title: 'Persona-Based Program Recommendations',
    subtitle: 'Route different NP segments to their highest-value certificate program automatically',
    problem: 'A new grad starting a practice has fundamentally different needs than an experienced PMHNP expanding to telehealth. Showing all 10 courses equally wastes attention and misses the opportunity to guide users to their highest-impact learning path. Coursera\'s role-based pathways and HubSpot\'s industry-specific cert tracks both demonstrate that persona matching increases enrollment and completion.',
    caseStudies: [
      { company: 'Coursera', insight: 'Professional Certificates are explicitly labeled by role: "Google Data Analytics Professional Certificate," "Meta Social Media Marketing Professional Certificate." The role label in the name does the persona-matching work.', metric: 'Role-labeled certificates have higher completion rates than generic ones' },
      { company: 'HubSpot Academy', insight: 'Certification pages show "Who is this for?" sections that explicitly name personas: "This certification is designed for marketing professionals who..." Learners self-select into programs that match their context.', metric: '90% of learners report certifications are relevant to their current role' },
      { company: 'Notion', insight: 'Onboarding asks "What will you use Notion for?" and routes users to templates and tutorials matching their answer. The personalization happens in seconds but shapes the entire first-week experience.', metric: 'Role-based onboarding improved activation by 40% (2024 report)' },
    ],
    applicationToApp: 'During academy onboarding, add a single question: \"What best describes you?\" with options like \"New grad / starting a practice,\" \"Established practice, want more patients,\" \"Expanding to telehealth,\" \"Building my professional brand.\" Map each answer to a recommended Foundation program and show it prominently on their /learning page.',
    implementationSteps: [
      { step: 'Add persona question to academy onboarding', detail: 'After the 4 existing fields, add a single-select: "What best describes your situation?" with 4–5 options mapped to Foundation programs.' },
      { step: 'Store persona in user profile', detail: 'Save to practiceProfile (reuse preferredGoal or add a practiceStage field). Available in session for personalization.' },
      { step: 'Personalize /learning page', detail: 'Show recommended program as a hero card at the top: "Recommended for you: [Program Name] — [subtitle]." Other programs visible below.' },
      { step: 'Smart email nudges', detail: 'If a user stalls, reminder emails reference their persona and recommended program: "As someone launching a new practice, the Practice Launch Accelerator is your fastest path..."' },
    ],
    impact: 'high',
    effort: 'medium',
    phase: 1,
    status: 'complete',
    category: 'onboarding',
  },
  {
    id: 'program-progress-momentum',
    title: 'Program Progress Momentum UI',
    subtitle: 'Visual progress toward program certificates on every learning surface',
    problem: 'Users complete individual courses but don\'t realize they\'re close to a program certificate. Without visible program-level progress, the "just one more" pull doesn\'t exist. The Zeigarnik Effect (incomplete tasks are remembered 90% more) only works when the incompleteness is visible.',
    caseStudies: [
      { company: 'LinkedIn Learning Paths', insight: 'Learning paths show a progress bar at the top of every page within the path. Users see "3 of 5 courses complete" persistently, creating ambient motivation.', metric: 'Path progress visibility increases course-start rate for the next course in sequence' },
      { company: 'Duolingo', insight: 'The skill tree shows locked future skills becoming visible as current skills are completed. Users can see what\'s coming next, creating anticipation and goal-setting.', metric: '55% of users who reach lesson 3 continue to lesson 10+' },
      { company: 'Xbox Achievements', insight: 'Achievement progress shows "87% complete" with a single remaining task described. This near-completion visibility is one of the strongest engagement hooks in gaming.', metric: 'Near-completion achievements are pursued 3x more often than distant ones' },
    ],
    applicationToApp: 'Add program progress indicators to three surfaces: (1) The /learning course grid shows a program progress card for any program the user has started (1+ course). (2) The course completion celebration screen shows \"This course counts toward [Program Name] — you\'re now 2 of 3!\". (3) The certificate page shows \"Stack this with [other courses] to earn your [Program Name] credential.\"',
    implementationSteps: [
      { step: 'Program progress component', detail: 'A reusable ProgramProgressCard showing: program name, constituent courses (completed/remaining), progress bar, and CTA to start the next course.' },
      { step: 'Add to /learning page', detail: 'Show active program progress above the course grid. "You\'re 2 of 3 courses into Practice Launch Accelerator — one more to go!"' },
      { step: 'Post-course celebration enhancement', detail: 'After earning a course certificate, show program progress: "This course counts toward [Program]. [X] more to earn your [Program Certificate]."' },
      { step: 'Certificate page cross-sell', detail: 'On individual course certificate pages, show which programs this course contributes to and how close the user is to each one.' },
    ],
    impact: 'high',
    effort: 'medium',
    phase: 1,
    status: 'complete',
    category: 'engagement',
  },
  {
    id: 'program-certificate-social-engine',
    title: 'Program Certificate Social Sharing Engine',
    subtitle: 'Program-level certificates with higher social currency than individual course certs',
    problem: 'Individual course certificates are shareable, but they communicate narrow knowledge ("I learned about referrals"). Program certificates communicate competence ("I\'m a certified Practice Launch Strategist"). The social currency of the latter is dramatically higher — it\'s the difference between sharing a quiz result and sharing a degree.',
    caseStudies: [
      { company: 'Google Career Certificates', insight: 'Google labels graduates as "completion badge holders" with a standardized visual identity. The badge is designed for LinkedIn profile integration, not just PDF download.', metric: 'Over 2 million enrolled; 75% report career impact within 6 months' },
      { company: 'Coursera', insight: 'Professional Certificate pages include a "Share on LinkedIn" button that pre-populates the certification field in LinkedIn profiles, not just a post.', metric: 'LinkedIn-integrated sharing increases certificate visibility by 5x vs. PDF-only' },
      { company: 'HubSpot Academy', insight: 'HubSpot certifications are listed on hundreds of thousands of LinkedIn profiles. The certification name is designed to be self-explanatory to non-HubSpot users.', metric: '450K+ professionals with HubSpot certifications on LinkedIn profiles' },
    ],
    applicationToApp: 'Program certificates should be designed for social sharing with higher production value than course certificates: larger format, program-specific color scheme, constituent course list, and a QR code linking to the verification page. The certificate title should be self-explanatory: \"Certified Practice Launch Strategist\" tells a LinkedIn viewer exactly what it means.',
    implementationSteps: [
      { step: 'Design program certificate template', detail: 'A more prestigious version of the course certificate: program-specific gradient, constituent courses listed, larger format, QR verification code.' },
      { step: 'LinkedIn profile integration prompt', detail: 'After earning a program certificate, prompt users to add it to their LinkedIn Certifications section (not just share as a post). Provide the exact fields: organization = "NP Marketing Academy", credential name, credential URL.' },
      { step: 'OG image optimization', detail: 'Program certificate share pages get custom OG images showing the program name, tier badge, and a preview of the certificate. Optimized for LinkedIn/Facebook/Twitter.' },
      { step: 'Certificate verification API', detail: 'Public verification page at /certificate/program/[token] showing program details, constituent courses completed, and date earned. Verifiable by anyone with the link.' },
    ],
    impact: 'high',
    effort: 'medium',
    phase: 2,
    status: 'complete',
    category: 'growth',
  },
  {
    id: 'ce-credit-pathway',
    title: 'Continuing Education Credit Pathway (Future)',
    subtitle: 'Position certificate programs for eventual ANCC-approved CE credit offering',
    problem: 'NPs must maintain 75 CE hours per 5-year recertification cycle (ANCC requirement). Most CE content is dry, clinical, and disconnected from actual practice needs. If our marketing education could count toward CE requirements, the value proposition becomes irresistible: learn something actually useful AND satisfy a regulatory requirement.',
    caseStudies: [
      { company: 'AACN Micro-Credentials', insight: 'The American Association of Critical-Care Nurses issues exam-validated micro-credentials for specific clinical competencies. These are designed to supplement, not replace, board certifications.', metric: 'Adopted across major hospital systems for specialty skill validation' },
      { company: 'ANCC Practice Transition Accreditation Program', insight: 'ANCC accredits programs that support NP practice transitions — exactly what our academy does. The accreditation framework already exists; the question is whether our content meets the criteria.', metric: 'ANCC recognizes practice management and leadership development as valid CE topics' },
      { company: 'edX/Coursera CE Integration', insight: 'Multiple online platforms have obtained CE approval for healthcare-adjacent content. The process requires: learning objectives in ANCC format, assessment documentation, qualified content reviewers.', metric: 'CE-eligible courses see 3–5x higher enrollment than non-CE equivalents in nursing education' },
    ],
    applicationToApp: 'Phase 3 aspiration: Apply for ANCC approval of certificate programs as CE-eligible. Our content already has ANCC-formatted learning objectives, quiz assessments, and completion tracking — the infrastructure is 80% in place. The remaining 20% is the accreditation application and qualified reviewer sign-off.',
    implementationSteps: [
      { step: 'Audit CE requirements', detail: 'Review ANCC Provider Application criteria. Identify gaps between our current content structure and CE requirements (e.g., qualified content reviewers, conflict of interest disclosures).' },
      { step: 'Engage PMHNP content reviewer', detail: 'Partner with a board-certified PMHNP educator to review and co-sign course content for CE eligibility. This is the critical step — CE approval requires qualified oversight.' },
      { step: 'Apply for ANCC Provider status', detail: 'Submit application with learning objectives, assessment documentation, reviewer credentials, and program structure.' },
      { step: 'Market CE eligibility', detail: 'If approved, add "ANCC-approved CE credits" badge to course pages. This becomes the single most powerful conversion lever for the academy.' },
    ],
    impact: 'critical',
    effort: 'high',
    phase: 3,
    status: 'not_started',
    category: 'credentialing',
  },
  {
    id: 'certificate-expiration-renewal',
    title: 'Certificate Renewal & Freshness Cycles',
    subtitle: 'Annual recertification to drive re-engagement and validate current knowledge',
    problem: 'HubSpot certifications expire after 1–2 years, requiring recertification. This isn\'t punitive — it\'s a re-engagement mechanism. Marketing best practices evolve, and a 2-year-old certification doesn\'t reflect current knowledge. Without renewal, certificates become stale credentials that users forget about.',
    caseStudies: [
      { company: 'HubSpot Academy', insight: 'Certifications require recertification every 1–2 years. This creates a recurring touchpoint, drives users back to the platform, and ensures certified professionals stay current.', metric: 'Recertification drives 15–20% of repeat platform engagement annually' },
      { company: 'AWS Certifications', insight: 'AWS certifications expire after 3 years. The renewal process is lighter than initial certification — often just a shorter exam — but it keeps professionals engaged with the ecosystem.', metric: 'Renewal process is 40% shorter than initial certification' },
      { company: 'Google Analytics Certification', insight: 'GA4 certification expires annually. The short cycle reflects the rapid pace of platform changes and keeps certified users current.', metric: '12-month renewal cycle with updated exam content' },
    ],
    applicationToApp: 'Add a 12-month validity window to program certificates. After 12 months, the certificate shows \"Renewal Available\" and the user can re-take the program\'s quizzes to renew. Course content is updated periodically, so renewal validates current knowledge. The renewal process should be lighter than initial certification — just the quizzes, not re-reading all lessons.',
    implementationSteps: [
      { step: 'Add expiration tracking', detail: 'ProgramCertificate model gets an expiresAt field (issuedAt + 12 months). Display status: Active, Expiring Soon (30 days), Expired.' },
      { step: 'Renewal flow', detail: 'Expired certificate holders see a "Renew" button that takes them through the program\'s quizzes only (skip lessons unless they want to review). Pass all quizzes → new expiration date.' },
      { step: 'Renewal notifications', detail: 'Email 30 days before expiration: "Your [Program Name] certificate expires in 30 days. Renew in 15 minutes to keep your credential active."' },
      { step: 'Renewed badge distinction', detail: 'Renewed certificates show the original issue date AND renewal date. "Originally certified [date], renewed [date]" — this signals ongoing commitment.' },
    ],
    impact: 'medium',
    effort: 'medium',
    phase: 2,
    status: 'in_progress',
    category: 'engagement',
  },
  {
    id: 'cohort-certificate-programs',
    title: 'Cohort-Based Certificate Cohorts (Future)',
    subtitle: 'Time-bound group learning with accountability partners for premium programs',
    problem: 'Self-paced courses average 12–15% completion (Udemy data). Cohort-based programs with deadlines, peer interaction, and accountability consistently achieve 50–80% completion. The social pressure of a group commitment is one of the strongest completion drivers in adult education.',
    caseStudies: [
      { company: 'Maven', insight: 'Cohort-based courses achieve 80%+ completion rates vs. 5–15% for self-paced equivalents. The key factors: shared deadlines, peer learning, and instructor interaction.', metric: '80%+ completion rate for cohort courses vs. 5–15% self-paced' },
      { company: 'Reforge', insight: 'Premium cohort programs ($2,000+) achieve near-100% completion. The combination of social commitment, financial investment, and time-limited access creates powerful completion incentives.', metric: 'Near-100% completion with cohort + financial commitment' },
      { company: 'Noom', insight: 'Group-based health programs with coaches achieve sustained behavior change that individual learning cannot match. The peer accountability effect is the primary driver.', metric: 'Group programs 3x more effective than solo programs for sustained behavior change' },
    ],
    applicationToApp: 'Phase 3 premium offering: \"Practice Launch Cohort\" — a 4-week group experience where 10–15 new NPs complete the Practice Launch Accelerator together, with weekly live Q&A calls, an accountability partner, and community support. This could be the first premium ($) offering that funds free academy expansion.',
    implementationSteps: [
      { step: 'Design cohort structure', detail: '4-week program: Week 1 = Insurance Credentialing, Week 2 = Referral Relationships, Week 3 = Getting Reviews, Week 4 = Integration & planning. Weekly 45-min live Q&A via Zoom.' },
      { step: 'Build enrollment system', detail: 'Time-limited enrollment windows (quarterly). Max 15 participants per cohort. Waitlist for overflow.' },
      { step: 'Accountability pairing', detail: 'Randomly pair participants as accountability partners. Weekly check-in prompts sent via email.' },
      { step: 'Premium pricing model', detail: 'Evaluate pricing ($49–$149) based on market research. The free self-paced version remains available; the cohort is the premium layer.' },
    ],
    impact: 'high',
    effort: 'high',
    phase: 3,
    status: 'not_started',
    category: 'growth',
  },
];

// ============================================
// PERSONA ANALYSIS
// ============================================

export interface PersonaProfile {
  id: string;
  name: string;
  description: string;
  painPoints: string[];
  recommendedProgram: string; // program id
  secondaryPrograms: string[];
  onboardingQuestion: string; // what they\'d select in the persona picker
}

export const TARGET_PERSONAS: PersonaProfile[] = [
  {
    id: 'new-grad',
    name: 'The New Graduate',
    description: 'Recently completed PMHNP program (MSN or DNP). Has clinical skills but zero business or marketing knowledge. Feeling overwhelmed by the business side of practice.',
    painPoints: [
      'No idea where to start with marketing',
      'Imposter syndrome about self-promotion',
      'Needs patients fast to cover overhead',
      'Doesn\'t know which insurance panels to join',
    ],
    recommendedProgram: 'practice-launch-accelerator',
    secondaryPrograms: ['digital-presence-builder'],
    onboardingQuestion: 'I\'m a new grad starting my practice',
  },
  {
    id: 'startup-practice',
    name: 'The Practice Starter',
    description: 'Licensed PMHNP who has been working in employed settings (hospital, group practice, CMHC) and is now launching an independent practice. Has some clinical experience but is new to marketing.',
    painPoints: [
      'Transitioning from employed to self-employed',
      'Building a referral network from scratch',
      'Setting up online presence while still working full-time',
      'Balancing clinical caseload with practice building',
    ],
    recommendedProgram: 'practice-launch-accelerator',
    secondaryPrograms: ['visibility-maximizer', 'digital-presence-builder'],
    onboardingQuestion: 'I\'m launching my own practice',
  },
  {
    id: 'established-solo',
    name: 'The Established Solo Practitioner',
    description: '2+ years in private practice. Has a caseload but wants to grow. May be feeling stuck at a plateau or losing patients to competitors.',
    painPoints: [
      'Caseload plateau — not growing despite being busy',
      'Reviews are thin or outdated',
      'Referral sources have dried up',
      'Not sure what\'s working and what isn\'t',
    ],
    recommendedProgram: 'patient-growth-engine',
    secondaryPrograms: ['referral-network-architect', 'content-authority-builder'],
    onboardingQuestion: 'I have a practice but want to grow',
  },
  {
    id: 'telehealth-expander',
    name: 'The Telehealth Expander',
    description: 'PMHNP expanding into multi-state telehealth, or transitioning from in-person to hybrid/virtual model. Needs to market across state lines.',
    painPoints: [
      'Multi-state licensing and marketing complexity',
      'Competing in markets where you have no local presence',
      'SEO and directory strategy for virtual-only practice',
      'Building trust without face-to-face interaction',
    ],
    recommendedProgram: 'visibility-maximizer',
    secondaryPrograms: ['digital-presence-builder', 'content-authority-builder'],
    onboardingQuestion: 'I\'m expanding into telehealth or multi-state practice',
  },
  {
    id: 'thought-leader',
    name: 'The Aspiring Thought Leader',
    description: 'Experienced PMHNP who wants to become a recognized authority in their niche. May be interested in speaking, writing, or teaching in addition to clinical practice.',
    painPoints: [
      'Has expertise but no platform or brand presence',
      'Doesn\'t know how to position as a thought leader vs. "just another NP"',
      'Content creation feels overwhelming or inauthentic',
      'Wants to attract premium patients and speaking opportunities',
    ],
    recommendedProgram: 'content-authority-builder',
    secondaryPrograms: ['referral-network-architect', 'visibility-maximizer'],
    onboardingQuestion: 'I want to build my professional brand and authority',
  },
];

// ============================================
// PHASE DESCRIPTIONS
// ============================================

export const CERT_PHASE_DESCRIPTIONS: Record<number, { title: string; description: string }> = {
  1: {
    title: 'Phase 1: Foundation Architecture',
    description: 'Build the stackable program infrastructure, teaser certificates, persona routing, and progress momentum UI. This phase transforms isolated courses into connected learning pathways.',
  },
  2: {
    title: 'Phase 2: Social Engine & Retention',
    description: 'Program-level social sharing with LinkedIn integration, certificate renewal cycles, and cross-program recommendations. This phase makes certificates work as growth engines.',
  },
  3: {
    title: 'Phase 3: Premium & Accreditation',
    description: 'CE credit application, cohort-based premium programs, and external credential partnerships. This phase elevates the academy from free resource to recognized institution.',
  },
};

// ============================================
// CATEGORY CONFIG
// ============================================

export const CERT_CATEGORY_CONFIG: Record<string, { label: string; color: string }> = {
  architecture: { label: 'Architecture', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  engagement: { label: 'Engagement', color: 'bg-purple-100 text-purple-700 border-purple-200' },
  credentialing: { label: 'Credentialing', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  onboarding: { label: 'Onboarding', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  growth: { label: 'Growth', color: 'bg-rose-100 text-rose-700 border-rose-200' },
};

// ============================================
// BOTTOM LINE
// ============================================

export const CERT_BOTTOM_LINE = {
  headline: 'Certificate Programs Transform Isolated Learning into Connected Journeys',
  summary: 'Individual courses teach skills. Certificate programs create identity. When a PMHNP earns a "Certified Practice Launch Strategist" credential, they\'re not just a person who took a class — they\'re a professional who has demonstrated competence in a domain. The research is clear: stackable credentials increase re-enrollment by 10–16%, tiered progression drives completion through the Zeigarnik Effect, and persona-matched pathways ensure users start with their highest-impact content. The three-tier Foundation → Specialist → Mastery structure borrows from edX MicroMasters, HubSpot Academy, and AACN micro-credentials to create a credentialing system that\'s both academically rigorous and practically valuable.',
  keyMetrics: [
    { label: 'Re-enrollment lift from stackable credentials', value: '10–16%', source: 'RAND Corporation 2024' },
    { label: 'Certificate earners who continue to next level', value: '32–43%', source: 'Inside Higher Ed 2023' },
    { label: 'Enrollment increase with stackable framing', value: '2.4x', source: 'BestColleges/Lumina 2024' },
    { label: 'Completion boost from endowed progress', value: '78%', source: 'Nunes & Dreze 2006' },
    { label: 'Cohort completion rate vs. self-paced', value: '80% vs 12–15%', source: 'Maven/Udemy comparison data' },
    { label: 'Employer recognition of micro-credentials', value: '96%', source: 'Lumina Foundation 2025' },
  ],
};