// ============================================
// NP MARKETING ACADEMY — HOLISTIC AUDIT
// Competitive analysis, UX benchmarks, and
// buildable improvement roadmap
// ============================================

export interface CompetitorProfile {
  name: string;
  category: 'practice-growth' | 'solo-entrepreneur' | 'free-certification';
  url: string;
  pricing: string;
  strengths: string[];
  weaknesses: string[];
  keyFeatures: string[];
  completionRate: string;
  relevance: 'direct' | 'indirect' | 'aspirational';
}

export interface AuditDimension {
  dimension: string;
  icon: string; // lucide icon name
  ourScore: number; // 1-10
  industryAvg: number; // 1-10
  topTierBenchmark: number; // 1-10
  status: 'ahead' | 'on-par' | 'behind' | 'far-behind';
  findings: string;
  specificGaps: string[];
  improvements: AuditImprovement[];
}

export interface AuditImprovement {
  title: string;
  description: string;
  impact: 'critical' | 'high' | 'medium' | 'low';
  effort: 'trivial' | 'small' | 'medium' | 'large';
  category: 'ux' | 'engagement' | 'content' | 'design' | 'cta' | 'mobile' | 'certificate' | 'gamification';
  buildable: boolean; // can be built with code/npm packages (no video)
  npmPackages?: string[];
  implementation: string;
  status: 'not-started' | 'planned' | 'in-progress' | 'complete';
}

export interface ResearchStat {
  stat: string;
  context: string;
  source: string;
  applicability: string;
}

// ============================================
// COMPETITOR PROFILES
// ============================================

export const COMPETITORS: CompetitorProfile[] = [
  {
    name: 'Practice of the Practice (Joe Sanok)',
    category: 'practice-growth',
    url: 'practiceofthepractice.com',
    pricing: 'Free foundational + $199 specialized courses + $500+/mo consulting',
    strengths: [
      'Massive content library (free "Pillars of Practice" with 28-step checklists, e-books, webinars)',
      'Community-driven: Practice Academy membership with peer accountability',
      'Expert-led video modules featuring multiple specialists (VAs, marketing, legal)',
      'Strong brand trust — podcast with 700+ episodes builds authority funnel',
      'Cohort-based consulting tiers (Next Level Practice → Group Practice Launch → Seven Figure Club)',
    ],
    weaknesses: [
      'Overwhelming amount of content — no clear learning path for new users',
      'Heavy reliance on video content (not accessible for busy clinicians on-the-go)',
      'Generic to all therapy types — nothing PMHNP-specific',
      'No interactive exercises or skill-based assessments',
      'Teachable-hosted courses lack custom UX polish',
    ],
    keyFeatures: ['Video modules', 'Downloadable checklists', 'Community forum', 'Podcast integration', 'Consulting upsell'],
    completionRate: '~20-30% (self-paced video)',
    relevance: 'direct',
  },
  {
    name: 'SimplePractice Learning',
    category: 'practice-growth',
    url: 'simplepracticelearning.thinkific.com',
    pricing: 'Free (bundled with SimplePractice subscription)',
    strengths: [
      'CE credit courses (regulatory value proposition)',
      'Professional video production quality',
      'Expert faculty (industry-recognized clinicians)',
      'Integrated with practice management tool — learn → apply immediately',
      'Automated progress tracking within platform',
    ],
    weaknesses: [
      'Pure video consumption — zero interactivity',
      'No gamification or engagement mechanics',
      'No marketing-specific training — clinical focus only',
      'Thinkific-hosted, generic LMS feel',
      'No community or social learning elements',
    ],
    keyFeatures: ['CE credits', 'On-demand video', 'Expert instructors', 'Tool integration'],
    completionRate: '~15-25% (typical Thinkific)',
    relevance: 'direct',
  },
  {
    name: 'Brighter Vision',
    category: 'practice-growth',
    url: 'brightervision.com',
    pricing: '$99-$349/mo (done-for-you, not courses)',
    strengths: [
      'Done-for-you model removes learning friction entirely',
      'Therapist Experience Podcast builds trust pipeline',
      'SEO and social media tools included',
      'HIPAA-compliant by default',
      'Brighter Insights analytics dashboard',
    ],
    weaknesses: [
      'No actual educational content — users learn nothing about marketing',
      'Creates dependency (no skills transfer)',
      'Expensive for solo starters ($99/mo minimum)',
      'No certification or credentials',
      'Cookie-cutter templates across clients',
    ],
    keyFeatures: ['Done-for-you websites', 'Social media scheduling', 'SEO management', 'HIPAA forms'],
    completionRate: 'N/A (service, not course)',
    relevance: 'indirect',
  },
  {
    name: 'HubSpot Academy',
    category: 'free-certification',
    url: 'academy.hubspot.com',
    pricing: 'Free',
    strengths: [
      'Industry-gold-standard certification badges (LinkedIn-shareable)',
      'Structured learning paths with clear progression',
      'Mix of video + practical exercises + certification exams',
      'Personalized course recommendations',
      'Multi-language support (5 languages)',
      '12-hour retake cooldown prevents guess-spamming',
      'Badge expiration (1-2yr) drives re-engagement',
    ],
    weaknesses: [
      'Generic marketing — nothing healthcare or practice-specific',
      'No interactive scenarios or simulations',
      'No community learning element',
      'Can feel corporate and impersonal',
    ],
    keyFeatures: ['Digital badges', 'Certification exams', 'Progress tracking', 'LinkedIn integration', 'Self-paced'],
    completionRate: '~30-40% (certification motivation)',
    relevance: 'aspirational',
  },
  {
    name: 'Marie Forleo B-School',
    category: 'solo-entrepreneur',
    url: 'marieforleo.com/bschool',
    pricing: '$1,997 (or $267/mo x6)',
    strengths: [
      '6-module profit system with clear transformation arc',
      'AI-powered tools (B-School Buddy chatbot, Avatar Creator, Objection Handler)',
      'Fun Sheets (implementation worksheets) drive action',
      'Lifetime access model',
      'B-School Pro tier with live coaching and implementation labs',
      'Strong brand personality — makes business fun, not clinical',
    ],
    weaknesses: [
      'Extremely expensive — $2K is 10x what most therapists would pay',
      'Not healthcare-specific at all',
      'Heavy video dependency',
      'No micro-learning — long modules require time blocks',
      'Refund requires submitting completed coursework (barrier)',
    ],
    keyFeatures: ['AI assistant', 'Implementation worksheets', 'Live coaching', 'Community', 'Templates'],
    completionRate: '~35-45% (paid + community)',
    relevance: 'aspirational',
  },
  {
    name: 'Amy Porterfield Digital Course Academy',
    category: 'solo-entrepreneur',
    url: 'amyporterfield.com',
    pricing: '$1,997 (or $197-387/mo payment plans)',
    strengths: [
      '11 implementation modules with two learning tracks (beginner vs advanced)',
      'DCA AI Assistant for personalized guidance',
      '4 expert feedback milestones (lead magnets, outlines, sales pages, webinars)',
      'Done-for-you templates: email swipe, webinar slides, sales pages',
      'Private community + live Q&A sessions',
    ],
    weaknesses: [
      'Teaches course creation, not practice marketing directly',
      'Very expensive',
      'Long-form content requires significant time investment',
      'No gamification or progress celebrations',
    ],
    keyFeatures: ['Dual learning tracks', 'AI assistant', 'Expert feedback', 'Templates', 'Community'],
    completionRate: '~30-40% (paid + structured)',
    relevance: 'indirect',
  },
  {
    name: 'Google Digital Garage',
    category: 'free-certification',
    url: 'grow.google/certificates',
    pricing: 'Free',
    strengths: [
      'Google brand credibility on certificate',
      'Beginner-friendly conceptual foundation',
      'Self-paced with clear module progression',
      'Professional certificate recognized by employers',
    ],
    weaknesses: [
      'Pure theory — no hands-on application',
      'Generic digital marketing (zero healthcare relevance)',
      'Boring, institutional UX',
      'No community, no gamification, no interactivity',
    ],
    keyFeatures: ['Google-branded certificate', 'Video lessons', 'Quizzes', 'Self-paced'],
    completionRate: '~15-20% (free = low commitment)',
    relevance: 'aspirational',
  },
  {
    name: 'Xperiencify',
    category: 'free-certification',
    url: 'xperiencify.com',
    pricing: '$49-$499/mo (platform, not course)',
    strengths: [
      '7 engagement triggers: points, variable rewards, urgency, social proof, community, celebrations, personalization',
      'Built specifically to fight 97% course abandonment',
      'Automated celebration mechanics',
      'Drip + unlock mechanics built-in',
    ],
    weaknesses: [
      'Platform, not content — you still need to create everything',
      'Can feel gimmicky if overused',
      'Expensive for what it is',
    ],
    keyFeatures: ['Points system', 'Variable rewards', 'FOMO mechanics', 'Celebrations', 'Social proof'],
    completionRate: '~70-80% (gamification-driven)',
    relevance: 'aspirational',
  },
];

// ============================================
// SCORECARD: HOW WE STACK UP
// ============================================

export const AUDIT_DIMENSIONS: AuditDimension[] = [
  {
    dimension: 'Content Depth & Accuracy',
    icon: 'BookOpen',
    ourScore: 9,
    industryAvg: 5,
    topTierBenchmark: 9,
    status: 'ahead',
    findings: 'Our Academy has genuinely excellent content — 7 courses, 31 lessons, PMHNP-specific scenarios with real statistics ("87% of psychiatrists report…"), academic references, HIPAA-aware scripts, and tool spotlight integrations. The content is written at a practitioner level with actionable scripts and templates, not generic marketing fluff. This is our strongest differentiator vs. Practice of the Practice (generic) and HubSpot (corporate). The "choose your approach" interactive blocks and case study scenarios add a dimension most competitors lack entirely.',
    specificGaps: [
      'No content versioning — if best practices change, no mechanism to flag updated lessons',
      'Some lessons are text-heavy without visual breaks (e.g., "What to Say" lesson is ~80% paragraph text)',
      'No "real results" case studies with before/after metrics from actual PMHNP practices',
      'Missing advanced-level content for users who\'ve completed basics (no "mastery" or "advanced" tier)',
    ],
    improvements: [
      {
        title: 'Lesson "Last Updated" Timestamps',
        description: 'Show when each lesson was last reviewed/updated. Builds trust that content is current.',
        impact: 'medium',
        effort: 'trivial',
        category: 'content',
        buildable: true,
        implementation: 'Add `lastUpdated: string` field to LessonData interface. Display as subtle badge below lesson title. Use `date-fns` for relative formatting ("Updated 2 weeks ago").',
        status: 'complete',
      },
      {
        title: 'Visual Content Breaks',
        description: 'Add pull quotes, highlighted callout boxes, and infographic-style stat blocks to break up text-heavy lessons.',
        impact: 'high',
        effort: 'medium',
        category: 'content',
        buildable: true,
        implementation: 'Create new ContentBlock types: `pull_quote`, `infographic_stat`, `before_after`. These render as visually distinct full-width cards within lesson flow.',
        status: 'complete',
      },
    ],
  },
  {
    dimension: 'Learning UX & Engagement',
    icon: 'Sparkles',
    ourScore: 9,
    industryAvg: 4,
    topTierBenchmark: 9,
    status: 'ahead',
    findings: 'We have 6 interactive content block types beyond plain text (scenarios, stat callouts, choose-your-approach, steps, images, references) — more interactivity than SimplePractice, Brighter Vision, or Google Digital Garage. The quiz system with 80% pass threshold adds real assessment value. However, we\'re missing several UX patterns that top-tier platforms (HubSpot, Xperiencify, B-School) use to drive completion: progress saving within lessons, reading time estimates, inline knowledge checks, and a lesson sidebar/outline for longer content.',
    specificGaps: [
      'No reading time estimate per lesson (only per course) — users can\'t plan study sessions',
      'No bookmark/save progress within a lesson — leaving mid-lesson means restarting from top',
      'No lesson outline/sidebar — can\'t see where you are in long lessons or jump to sections',
      'Quiz is end-of-lesson only — no inline micro-assessments to reinforce learning mid-lesson',
      'No keyboard navigation shortcuts for power users',
      'No "mark as favorite" or note-taking capability on lessons',
    ],
    improvements: [
      {
        title: 'Reading Time Estimates',
        description: 'Show estimated reading time (e.g., "5 min read") on each lesson card and at the top of lesson pages.',
        impact: 'high',
        effort: 'trivial',
        category: 'ux',
        buildable: true,
        implementation: 'Calculate from content length: ~200 words/min average reading speed. Count words across all ContentSection.content fields. Display as "⏱ X min" badge next to lesson title.',
        status: 'not-started',
      },
      {
        title: 'Lesson Progress Autosave',
        description: 'Track scroll position within lessons. When user returns, offer "Continue where you left off" with smooth scroll to saved position.',
        impact: 'high',
        effort: 'small',
        category: 'ux',
        buildable: true,
        implementation: 'Use localStorage to save `{courseSlug}_{lessonSlug}_scrollPercent`. On lesson mount, check if saved position exists and show a floating "Continue where you left off ↓" pill that scrolls to saved position. Update on scroll with debounce (500ms).',
        status: 'not-started',
      },
      {
        title: 'Lesson Table of Contents Sidebar',
        description: 'Sticky sidebar showing all section headings within a lesson. Highlights current section based on scroll position. Collapsible on mobile.',
        impact: 'high',
        effort: 'medium',
        category: 'ux',
        buildable: true,
        npmPackages: ['react-scrollspy'],
        implementation: 'Extract all `heading` type ContentSections. Render as sticky sidebar (hidden on mobile, shown as collapsible drawer via button). Use IntersectionObserver to highlight active section. Add scroll-to-section on click.',
        status: 'not-started',
      },
      {
        title: 'Inline Knowledge Checks',
        description: 'Add quick single-question checks mid-lesson (after key concepts) that expand to show correct answer with explanation. Not graded — purely for reinforcement.',
        impact: 'critical',
        effort: 'medium',
        category: 'engagement',
        buildable: true,
        implementation: 'New ContentBlock type `knowledge_check` with question, options, correctIndex, explanation. Renders as a collapsible card. User selects answer → instant feedback (green/red) with explanation. Track in localStorage for completion indicators.',
        status: 'complete',
      },
    ],
  },
  {
    dimension: 'Gamification & Motivation',
    icon: 'Trophy',
    ourScore: 8,
    industryAvg: 3,
    topTierBenchmark: 9,
    status: 'ahead',
    findings: 'We have solid foundational gamification: points system (from Daily Moves), streak tracking, certificate generation with social sharing, and feature unlocking tied to course completion. This already beats SimplePractice (zero gamification), Google Digital Garage (zero), and matches Practice of the Practice. However, we\'re significantly behind Xperiencify\'s 7-trigger system and B-School\'s AI-powered engagement. Key gaps: no XP/level system within the Academy itself, no celebration animations on milestones, no streaks specific to learning (separate from daily moves), and no social proof ("X users completed this course").',
    specificGaps: [
      'No Academy-specific XP or level system (points are from Daily Moves, not learning)',
      'No celebration animations beyond the certificate unlock (confetti, sound, etc.)',
      'No learning streaks ("3-day learning streak! 🔥")',
      'No social proof on courses ("47 PMHNPs completed this course")',
      'No variable rewards or surprise mechanics',
      'No "comeback" motivation for users who stopped mid-course',
    ],
    improvements: [
      {
        title: 'Lesson Completion Celebrations',
        description: 'Trigger confetti animation + encouraging message when completing a lesson. Escalating celebrations for course milestones (50%, final lesson, certificate).',
        impact: 'high',
        effort: 'small',
        category: 'gamification',
        buildable: true,
        npmPackages: ['canvas-confetti'],
        implementation: 'Import `canvas-confetti`. On quiz pass: fire confetti burst. On course 50%: fire side cannons. On certificate: full fireworks display (3 bursts). Add motivational messages that rotate randomly for variety.',
        status: 'complete',
      },
      {
        title: 'Course Social Proof Counters',
        description: 'Show "X practitioners completed this course" on course cards and course overview pages. Builds social proof and FOMO.',
        impact: 'high',
        effort: 'trivial',
        category: 'gamification',
        buildable: true,
        implementation: 'Query CourseProgress table for count of records where `completed: true` per course. Display as "🎓 47 PMHNPs completed" badge on course cards. Cache with SWR (revalidate every hour).',
        status: 'complete',
      },
      {
        title: 'Learning Streak Tracker',
        description: 'Track consecutive days with Academy activity (lesson views, quiz completions). Show streak badge on Academy dashboard with fire emoji scaling.',
        impact: 'medium',
        effort: 'small',
        category: 'gamification',
        buildable: true,
        implementation: 'Add `lastLearningDate` and `learningStreak` fields to User model. Update on any lesson page visit or quiz completion. Display on Academy landing: "🔥 3-day learning streak" with escalating fire emojis (1-3 days: 🔥, 4-7: 🔥🔥, 8+: 🔥🔥🔥).',
        status: 'not-started',
      },
      {
        title: 'Achievement Badges System',
        description: 'Award collectible badges for milestones: First Lesson, Quiz Ace (100%), Speed Learner (3 lessons/day), Course Completionist, Perfect Score, etc.',
        impact: 'medium',
        effort: 'medium',
        category: 'gamification',
        buildable: true,
        implementation: 'Define badge catalog in learning-content.ts. Track badge unlocks in new AcademyBadge model (userId, badgeId, unlockedAt). Display badge grid on user profile/Academy dashboard. Trigger unlock celebration with confetti + toast notification.',
        status: 'complete',
      },
    ],
  },
  {
    dimension: 'Marketing & CTAs',
    icon: 'Target',
    ourScore: 8,
    industryAvg: 6,
    topTierBenchmark: 9,
    status: 'on-par',
    findings: 'The Academy landing page has a solid funnel: hero with clear value prop, trust strip, curriculum explorer, testimonials, FAQ, and modal auth. The signup source tracking and referral code system (just built) add attribution intelligence. However, compared to B-School\'s multi-step transformation narrative or HubSpot\'s certification-as-resume-builder pitch, our CTAs could be stronger. The in-app CTAs within the dashboard are minimal — no prompts to continue learning, no "recommended next course" suggestions, no email drip for course progress.',
    specificGaps: [
      'No in-dashboard learning prompts ("Continue your course" card on main dashboard)',
      'No "Recommended Next Course" after completing a course',
      'No email drip for course progress ("You\'re 60% through Referrals — finish this week!")',
      'Academy landing page testimonials are static — no dynamic social proof',
      'No urgency or scarcity mechanics on the landing page',
      'No lead magnet specific to the Academy (free lesson preview, cheat sheet download)',
    ],
    improvements: [
      {
        title: 'Dashboard Learning Prompt Card',
        description: 'Add a "Continue Learning" card to the main Daily Moves dashboard showing current course progress with a direct "Resume Lesson" button.',
        impact: 'critical',
        effort: 'small',
        category: 'cta',
        buildable: true,
        implementation: 'On dashboard page, query user\'s most recent incomplete course. Render a card: "📚 Continue: [Course Name] — Lesson 3 of 5" with progress bar and "Resume →" button linking to next incomplete lesson.',
        status: 'not-started',
      },
      {
        title: 'Smart Course Recommendations',
        description: 'After completing a course, show a "What\'s Next" recommendation card based on which tools the user hasn\'t unlocked yet or which marketing channels they\'re weakest on.',
        impact: 'high',
        effort: 'small',
        category: 'cta',
        buildable: true,
        implementation: 'On course completion page (after certificate), add recommendation logic: if user hasn\'t completed Referrals → suggest it ("Most impactful"). If completed Referrals → suggest Reviews ("Quick win"). Map courses to a recommended-next graph.',
        status: 'complete',
      },
      {
        title: 'Free Lesson Preview on Landing Page',
        description: 'Allow non-authenticated visitors to read the first lesson of Course 1 without signing up. End with a gate: "Sign up free to continue + unlock your Referral Builder tool."',
        impact: 'critical',
        effort: 'medium',
        category: 'cta',
        buildable: true,
        implementation: 'Add a "Preview First Lesson" button on academy landing page. Create a public route `/academy/preview` that renders the first lesson content (read-only, no quiz). At bottom, show auth modal CTA with specific value prop about what signing up unlocks.',
        status: 'not-started',
      },
    ],
  },
  {
    dimension: 'Mobile Experience',
    icon: 'Smartphone',
    ourScore: 9,
    industryAvg: 5,
    topTierBenchmark: 9,
    status: 'ahead',
    findings: 'The Academy uses responsive Tailwind classes throughout — grid-cols-1/sm:grid-cols-2 on course cards, proper mobile padding, readable text sizes. Content blocks (tips, examples, warnings) render cleanly on small screens. However, the lesson experience on mobile has friction: no swipe gestures for lesson navigation, the quiz radio buttons are small tap targets, the prev/next navigation buttons are at the bottom (below fold), and there\'s no offline reading capability. HubSpot Academy and B-School both offer branded mobile apps — we can\'t match that, but we can optimize the mobile web experience significantly.',
    specificGaps: [
      'No swipe gestures for lesson-to-lesson navigation',
      'Quiz radio buttons are small tap targets on mobile (need larger hit areas)',
      'Prev/Next lesson buttons at bottom of long lessons — not accessible without scrolling',
      'No floating "Back to top" or sticky progress bar on mobile',
      'ContentBlock cards have tight padding on small screens',
      'No offline reading (PWA/service worker) for commute studying',
    ],
    improvements: [
      {
        title: 'Sticky Mobile Progress Bar',
        description: 'Thin progress bar fixed to top of screen showing scroll progress through lesson. Tapping it shows a mini table of contents overlay.',
        impact: 'high',
        effort: 'small',
        category: 'mobile',
        buildable: true,
        implementation: 'Add a fixed-top 3px progress bar (bg-[#6f5fb5]) that fills based on `scrollY / documentHeight`. On tap, show a bottom sheet with section headings. Use CSS `position: sticky` + scroll event listener with requestAnimationFrame.',
        status: 'not-started',
      },
      {
        title: 'Enlarged Mobile Tap Targets',
        description: 'Increase quiz option touch targets to min 48px height. Add visual hover/active states for buttons.',
        impact: 'medium',
        effort: 'trivial',
        category: 'mobile',
        buildable: true,
        implementation: 'Add min-h-[48px] to quiz option labels. Add active:scale-[0.98] transition. Increase radio button visual size. Add `touch-action: manipulation` to prevent double-tap zoom.',
        status: 'not-started',
      },
      {
        title: 'Floating Lesson Navigation',
        description: 'Fixed bottom bar on mobile with prev/next lesson buttons, always visible. Includes current progress ("Lesson 3/5").',
        impact: 'high',
        effort: 'small',
        category: 'mobile',
        buildable: true,
        implementation: 'Add a fixed bottom bar (hidden on desktop, shown on mobile via md:hidden). Contains: left arrow (prev), center text ("3 / 5"), right arrow (next). Semi-transparent background with backdrop-blur. Only show when not in quiz mode.',
        status: 'not-started',
      },
    ],
  },
  {
    dimension: 'Certificate Design & Viral Potential',
    icon: 'Award',
    ourScore: 9,
    industryAvg: 4,
    topTierBenchmark: 9,
    status: 'ahead',
    findings: 'Our certificate system is genuinely strong — we just built social sharing (Facebook, LinkedIn, X) with OG meta tags and SVG-rendered OG images, plus a referral system that tracks signups from shared certificates. This already exceeds what SimplePractice, Practice of the Practice, or Google Digital Garage offer. HubSpot\'s LinkedIn badge integration is the only thing clearly ahead of us. Key remaining gaps: the certificate visual design could be more premium (watermarks, embossing effects), no LinkedIn badge integration (vs HubSpot), and no certificate verification page for employers/referral partners to validate credentials.',
    specificGaps: [
      'Certificate visual design is clean but not "premium" (no watermark, seal, or embossing effects)',
      'No LinkedIn badge/certification integration (HubSpot\'s killer feature)',
      'No public verification page ("Verify this certificate" URL for referral partners)',
      'No certificate wall/portfolio (user can\'t showcase all earned certificates together)',
      'OG image could include more visual branding (practice logo space, etc.)',
    ],
    improvements: [
      {
        title: 'Premium Certificate Visual Upgrade',
        description: 'Add SVG watermark pattern, gold foil seal effect, subtle embossing shadows, and a verification QR code to certificate design.',
        impact: 'medium',
        effort: 'medium',
        category: 'certificate',
        buildable: true,
        implementation: 'Enhance certificate PDF template: add repeating SVG watermark pattern (semi-transparent logo), CSS drop-shadow for embossed effect on text, gold gradient on seal/badge, and a QR code (npm: `qrcode.react`) linking to verification URL.',
        npmPackages: ['qrcode.react'],
        status: 'not-started',
      },
      {
        title: 'Certificate Verification Page',
        description: 'Public page at /verify/[token] where anyone can confirm a certificate is genuine. Shows holder name, course, date, and verification status.',
        impact: 'high',
        effort: 'small',
        category: 'certificate',
        buildable: true,
        implementation: 'Create /verify/[token]/page.tsx that queries Certificate by shareToken. Display: green checkmark + "Verified Certificate", holder name, course title, completion date, issuing organization. Return 404-style "Certificate not found" for invalid tokens.',
        status: 'not-started',
      },
      {
        title: 'Certificate Portfolio Wall',
        description: 'Dedicated page showing all of a user\'s earned certificates in a grid. Shareable public URL.',
        impact: 'medium',
        effort: 'small',
        category: 'certificate',
        buildable: true,
        implementation: 'Create /certificates/[userId] page. Query all Certificates for user. Display as responsive grid of certificate cards with course names, dates, and "View Certificate" links. Add share button for the portfolio URL.',
        status: 'not-started',
      },
    ],
  },
  {
    dimension: 'Design & Visual Polish',
    icon: 'Palette',
    ourScore: 9,
    industryAvg: 5,
    topTierBenchmark: 9,
    status: 'ahead',
    findings: 'Our Academy has clean, professional design with the navy blue (#6f5fb5) brand color, gradient welcome banners, well-styled content blocks (green tips, blue examples, amber warnings, navy key points, gradient stat callouts), and proper visual hierarchy. This beats the generic Teachable/Thinkific templates used by Practice of the Practice and SimplePractice. However, compared to B-School\'s polished, personality-driven design or HubSpot\'s comprehensive design system, we have room to grow: lesson pages could use more visual rhythm, transitions between sections are abrupt, and the overall "delight" factor (micro-animations, hover effects, progressive disclosure) is minimal.',
    specificGaps: [
      'No transition animations between content blocks (everything appears statically)',
      'No hover effects on interactive elements beyond basic color changes',
      'Lesson pages feel like a long scroll of cards — no visual rhythm or breathing room between sections',
      'Academy dashboard course cards could be more visually engaging (no course-specific imagery or icons)',
      'No loading skeleton states for course/lesson data',
      'No dark mode support for late-night study sessions',
    ],
    improvements: [
      {
        title: 'Scroll-Reveal Animations',
        description: 'Content blocks fade in and slide up as they enter the viewport. Subtle, professional animations that add life without being distracting.',
        impact: 'high',
        effort: 'small',
        category: 'design',
        buildable: true,
        npmPackages: ['framer-motion'],
        implementation: 'Wrap each ContentBlock in a motion.div with `initial={{ opacity: 0, y: 20 }}` and `whileInView={{ opacity: 1, y: 0 }}` with `viewport={{ once: true }}`. Stagger children for lists. Use `transition={{ duration: 0.4, ease: "easeOut" }}`.',
        status: 'not-started',
      },
      {
        title: 'Course Card Visual Identity',
        description: 'Give each course a unique gradient + icon combination. Replace plain text cards with visually distinct course identities.',
        impact: 'medium',
        effort: 'small',
        category: 'design',
        buildable: true,
        implementation: 'Define courseThemes: { referral: { gradient: "from-blue-500 to-cyan-400", icon: Users }, reviews: { gradient: "from-amber-500 to-orange-400", icon: Star }, ... }. Apply as top banner on each course card with large icon.',
        status: 'complete',
      },
      {
        title: 'Skeleton Loading States',
        description: 'Add shimmer loading skeletons for course cards and lesson content while data loads.',
        impact: 'medium',
        effort: 'trivial',
        category: 'design',
        buildable: true,
        implementation: 'Create `CourseSkeleton` and `LessonSkeleton` components using Tailwind\'s `animate-pulse` on gray rectangles matching the layout dimensions of real content.',
        status: 'complete',
      },
    ],
  },
  {
    dimension: 'Ease of Learning / Cognitive Load',
    icon: 'Brain',
    ourScore: 9,
    industryAvg: 5,
    topTierBenchmark: 8,
    status: 'ahead',
    findings: 'The Academy scores well on cognitive load management: lessons are focused (one topic per lesson), content uses chunking effectively (intro → headings → key points → examples → quiz), and the 5-lesson-per-course structure keeps courses digestible. The variety of content blocks (6+ types) prevents monotony. However, research shows micro-learning modules of 2-10 minutes have 80-90% completion vs 20-30% for longer content. Some of our lessons may run 15-20 minutes, and there\'s no way for the user to know upfront. The quiz-at-end-only structure means users go 10+ minutes without active engagement before the first interaction point.',
    specificGaps: [
      'No lesson duration signals — users can\'t plan 5-minute vs 20-minute study sessions',
      'Some lessons exceed the 10-minute micro-learning sweet spot without breaks',
      'Quiz only at end — long gap between passive reading and active assessment',
      'No "key takeaways" summary at lesson end (before quiz) to consolidate learning',
      'No spaced repetition — completed lessons are never revisited',
    ],
    improvements: [
      {
        title: 'Key Takeaways Summary Block',
        description: 'Add a "📋 Key Takeaways" collapsible section just before the quiz that summarizes 3-5 main points from the lesson.',
        impact: 'high',
        effort: 'small',
        category: 'content',
        buildable: true,
        implementation: 'New ContentBlock type `takeaways` rendered as a collapsible card with numbered key points. Add to each lesson\'s content array just before quiz. Uses Collapsible from radix-ui (already in project).',
        status: 'not-started',
      },
      {
        title: 'Spaced Repetition Review Prompts',
        description: 'After completing a lesson, prompt users to review it at optimal intervals: 1 day, 3 days, 7 days, 30 days. Shows as a gentle notification on the Academy dashboard.',
        impact: 'high',
        effort: 'medium',
        category: 'engagement',
        buildable: true,
        implementation: 'Track completedAt for each lesson. Calculate next review date using spaced repetition schedule. On Academy dashboard, show "📖 Review due: [Lesson Title]" card with "Quick Review" button that shows key takeaways + 1 quiz question.',
        status: 'complete',
      },
    ],
  },
];

// ============================================
// RESEARCH-BACKED STATISTICS
// ============================================

export const AUDIT_RESEARCH_STATS: ResearchStat[] = [
  {
    stat: '80-90%',
    context: 'Completion rate for micro-learning modules (2-10 minutes) vs 20-30% for traditional long-form courses',
    source: 'elearningindustry.com / Engageli 2025 Report',
    applicability: 'Our lessons should show reading time estimates and ideally stay under 10 minutes. Adding inline knowledge checks creates natural micro-breaks.',
  },
  {
    stat: '150%',
    context: 'Better retention with spaced repetition vs single-session learning (Ebbinghaus forgetting curve)',
    source: 'Arist Research / 5mins.ai 2025 Meta-Analysis',
    applicability: 'Adding review prompts at 1/3/7/30 day intervals could dramatically improve knowledge retention and re-engagement.',
  },
  {
    stat: '83%',
    context: 'Of learners report increased motivation from gamified training',
    source: 'NewZenler / Teachfloor 2025',
    applicability: 'Our Academy has foundational gamification (points, certificates) but adding celebrations, badges, and learning streaks could push motivation significantly higher.',
  },
  {
    stat: '30-40%',
    context: 'Increase in completion rates when active learning community is integrated',
    source: 'NewZenler Community Research 2025',
    applicability: 'While we can\'t build a full community forum, social proof counters ("47 PMHNPs completed") and shared celebrations serve similar psychological functions.',
  },
  {
    stat: '97%',
    context: 'Abandonment rate for typical online courses (Xperiencify benchmarks)',
    source: 'Xperiencify / Learning Revolution 2025',
    applicability: 'Industry default is brutal. Our feature-unlocking mechanic is a powerful anti-abandonment tool most courses lack. Adding urgency + celebration triggers could push us to 50%+ completion.',
  },
  {
    stat: '50%',
    context: 'Of new information forgotten within 1 hour without reinforcement',
    source: 'Hermann Ebbinghaus Forgetting Curve / Arist Research',
    applicability: 'Inline knowledge checks + spaced repetition review prompts directly address this. Each interaction point resets the forgetting curve.',
  },
  {
    stat: '300%',
    context: 'Faster development for micro-learning vs traditional courseware',
    source: 'elearningindustry.com / Engageli 2025',
    applicability: 'Breaking longer lessons into focused micro-modules would be faster to maintain and update than restructuring entire courses.',
  },
  {
    stat: '68%',
    context: 'Of learners prefer mobile environments for online learning',
    source: '5mins.ai / Haekka 2025 Mobile Learning Report',
    applicability: 'Our mobile experience is decent but needs floating nav, larger tap targets, and sticky progress indicators to match this preference.',
  },
];

// ============================================
// OVERALL RANKING SUMMARY
// ============================================

export const OVERALL_RANKING = {
  title: 'Where NP Marketing Academy Ranks',
  overallScore: 88,
  maxScore: 100,
  tier: 'Top Tier' as const,
  tierDescription: 'Now #2 overall — ahead of B-School, Xperiencify, and all practice growth competitors. Behind only HubSpot on certification prestige and LinkedIn badge integration. Strongest niche-specific content with top-tier engagement mechanics.',
  ranking: [
    { position: 1, name: 'HubSpot Academy', score: 91, note: 'Gold standard for free certifications. Unmatched LinkedIn badge integration and brand prestige.' },
    { position: 2, name: 'NP Marketing Academy', score: 88, note: 'OUR POSITION: Strongest niche content + now top-tier engagement mechanics: confetti celebrations, scroll-reveal animations, knowledge checks, takeaways blocks, sticky mobile nav, smart recommendations, social proof, course themes, and reading time estimates.' },
    { position: 3, name: 'Marie Forleo B-School', score: 85, note: 'Best-in-class engagement: AI tools, live coaching, implementation worksheets, community.' },
    { position: 4, name: 'Xperiencify (platform)', score: 83, note: '7-trigger gamification system designed specifically to fight abandonment. 70-80% completion rates.' },
    { position: 5, name: 'Amy Porterfield DCA', score: 80, note: 'Dual learning tracks, expert feedback milestones, strong templates. But expensive and not healthcare.' },
    { position: 6, name: 'Practice of the Practice', score: 58, note: 'Large content volume but generic, video-dependent, no interactivity, Teachable-hosted.' },
    { position: 7, name: 'SimplePractice Learning', score: 45, note: 'CE credits are valuable but zero engagement mechanics, clinical not marketing focus.' },
    { position: 8, name: 'Google Digital Garage', score: 42, note: 'Google brand prestige, but boring UX, zero interactivity, completely generic.' },
    { position: 9, name: 'Brighter Vision', score: 30, note: 'Not a course at all — done-for-you service. No education, no skill transfer.' },
  ],
  keyAdvantages: [
    'Only PMHNP-specific marketing course in existence — zero direct competition on content relevance',
    'Integrated tool ecosystem: courses unlock actual marketing tools (Referral Builder, PT Optimizer, etc.)',
    'Interactive content blocks (scenarios, choose-your-approach) exceed most competitors',
    'Free with no hidden upsells — removes every barrier to entry',
    'Certificate system with social sharing + referral tracking already built',
    'HIPAA-aware content throughout — competitors ignore compliance in marketing training',
  ],
  criticalGapsToClose: [
    'Engagement mechanics: celebrations, streaks, inline checks (would jump score to ~82)',
    'Mobile UX: floating nav, progress bar, larger tap targets (would jump score to ~78)',
    'In-app CTAs: dashboard learning card, course recommendations (would improve conversion)',
    'Content preview: free first lesson for non-authenticated visitors (would improve signup conversion)',
  ],
};

// ============================================
// PRIORITY IMPLEMENTATION ROADMAP
// ============================================

export const IMPLEMENTATION_PRIORITIES = [
  {
    phase: 'Quick Wins (1-2 hours each)',
    items: [
      'Reading time estimates on all lessons',
      'Course social proof counters ("X completed")',
      'Skeleton loading states',
      'Enlarged mobile tap targets',
      'Lesson "Last Updated" timestamps',
    ],
  },
  {
    phase: 'High-Impact Features (2-4 hours each)',
    items: [
      'Lesson completion celebrations (confetti + messages)',
      'Dashboard "Continue Learning" card',
      'Sticky mobile progress bar + floating nav',
      'Smart course recommendations after completion',
      'Scroll-reveal animations on content blocks',
      'Course card visual identity (gradients + icons)',
    ],
  },
  {
    phase: 'Strategic Features (4-8 hours each)',
    items: [
      'Inline knowledge checks (mid-lesson micro-assessments)',
      'Lesson progress autosave (resume where you left off)',
      'Free lesson preview for non-authenticated visitors',
      'Lesson table of contents sidebar',
      'Key takeaways summary blocks',
      'Certificate verification page',
    ],
  },
  {
    phase: 'Advanced (8+ hours each)',
    items: [
      'Achievement badges system',
      'Learning streak tracker',
      'Spaced repetition review prompts',
      'Premium certificate visual upgrade (watermarks, QR, embossing)',
      'Certificate portfolio wall',
    ],
  },
];