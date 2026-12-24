// Visual style templates for the Website Builder gallery + Guided Launch wizard.
//
// These are the presentation layer the provider picks from. Each template carries:
//   1. A distinct VISUAL IDENTITY  — palette, font pairing, section layout variants,
//      section order and personality (so templates differ in STRUCTURE, not just hue).
//   2. A reference to a CONTENT template (website-templates.ts) used when we generate
//      the provider's real site from their own profile.
//   3. A rich DEMO payload — a realistic, fully-composed sample practice — that we feed
//      through the exact same renderer patients see, so the preview IS a finished site.
//   4. FILTER TAGS so the gallery can be narrowed by who the provider serves.

import { WEBSITE_TEMPLATES, type WebsiteTemplate } from '@/lib/website-templates';
import { GLASS_DESIGNS } from '@/lib/website-glass-designs';
import { PW150K_DESIGNS } from '@/lib/website-pw150k-designs';
import { REFERENCE_DESIGNS } from '@/lib/website-reference-designs';

export interface DemoService {
  name: string;
  description?: string;
}
export interface DemoStep {
  title: string;
  description?: string;
}
export interface DemoTestimonial {
  name: string;
  quote: string;
  condition?: string;
}
export interface DemoFaq {
  q: string;
  a: string;
}

/** A realistic sample practice used purely to render a faithful preview. */
export interface TemplateDemo {
  practiceName: string;
  providerName: string;
  credentials: string;
  city: string;
  state: string;
  yearsExperience: number;
  specialties: string[];
  insurances: string[];
  heroTitle: string;
  heroSubtitle: string;
  aboutContent: string;
  services: DemoService[];
  whatToExpect: DemoStep[];
  testimonials: DemoTestimonial[];
  faqItems: DemoFaq[];
  ctaLabel: string;
  contactPhone: string;
  contactEmail: string;
  heroImageUrl: string;
  providerPhotoUrl: string;
}

export interface GalleryTemplate {
  id: string;
  premium?: boolean;
  name: string;
  tagline: string;
  whoFor: string;
  primaryColor: string;
  accentColor: string;
  bgTint: string;
  theme: string;
  tone: string;
  fontPairing: string;
  /** Design personality kit — controls hero backdrop, eyebrows, radii & card treatment. */
  designStyle: string;
  /** Layout arrangement per section — this is what makes templates structurally different. */
  sectionVariants: Record<string, string>;
  /** Section order for this template. */
  enabledSections: string[];
  ctaLabel: string;
  contentTemplateId: string;
  conditions: string[];
  /** Filter categories used by the gallery filter chips. */
  filterTags: string[];
  whyItConverts: string;
  demo: TemplateDemo;
}

export interface GalleryFilter {
  id: string;
  label: string;
}

export const GALLERY_FILTERS: GalleryFilter[] = [
  { id: 'all', label: 'All templates' },
  { id: 'premium', label: 'Premium collection' },
  { id: 'premium-web-150k', label: 'Flagship Websites' },
  { id: 'adults', label: 'Adults' },
  { id: 'anxiety-depression', label: 'Anxiety & Depression' },
  { id: 'telehealth', label: 'Telehealth' },
  { id: 'child-youth', label: 'Child & Youth' },
  { id: 'recovery', label: 'Recovery' },
  { id: 'trauma', label: 'Trauma & PTSD' },
];

export const GALLERY_TEMPLATES: GalleryTemplate[] = [
  {
    id: 'calm-clinical',
    name: 'Calm & Clinical',
    tagline: 'Credible, trustworthy, and clean.',
    whoFor: 'General psychiatry & medication management for adults.',
    primaryColor: '#074469',
    accentColor: '#0E7490',
    bgTint: '#F0F6FA',
    theme: 'professional',
    tone: 'warm',
    fontPairing: 'editorial-trust',
    designStyle: 'editorial',
    sectionVariants: { hero: 'centered', about: 'photo-left', services: 'cards' },
    enabledSections: ['hero', 'credentials', 'about', 'whatToExpect', 'services', 'testimonials', 'insurance', 'faq', 'contact'],
    ctaLabel: 'Schedule a Consultation',
    contentTemplateId: 'general-psych',
    conditions: ['Depression', 'Anxiety', 'Bipolar', 'ADHD', 'PTSD'],
    filterTags: ['adults', 'anxiety-depression'],
    whyItConverts:
      'A deep-blue trust palette and a credentials-first layout signal medical authority — the #1 driver of first contact for psychiatric care.',
    demo: {
      practiceName: 'Riverside Psychiatry',
      providerName: 'Dr. Ellen Hayes, PMHNP-BC',
      credentials: 'PMHNP-BC',
      city: 'Austin',
      state: 'TX',
      yearsExperience: 12,
      specialties: ['Depression', 'Anxiety', 'Bipolar', 'ADHD', 'PTSD'],
      insurances: ['Aetna', 'Cigna', 'Blue Cross Blue Shield', 'United'],
      heroTitle: 'Expert psychiatric care, centered on you',
      heroSubtitle: 'Thoughtful evaluation and medication management for adults. Now accepting new patients — most major insurance welcome.',
      aboutContent: 'As a board-certified Psychiatric Mental Health Nurse Practitioner, I provide careful, evidence-based care for adults navigating depression, anxiety, mood, and attention concerns. Every plan starts with a genuine understanding of your history and goals.\n\nI believe in collaborative treatment where you are an active partner — clear explanations, realistic options, and follow-through that respects your time.',
      services: [
        { name: 'Comprehensive Psychiatric Evaluation', description: 'A thorough 60-minute assessment to understand your history, symptoms, and goals.' },
        { name: 'Medication Management', description: 'Evidence-based prescribing with regular, unhurried follow-ups.' },
        { name: 'Depression & Anxiety Treatment', description: 'Individualized plans that address the whole person, not just symptoms.' },
        { name: 'ADHD Assessment & Care', description: 'Careful diagnosis and balanced, responsible treatment for adults.' },
      ],
      whatToExpect: [
        { title: 'Reach out', description: 'Book online or send a message — we respond within one business day.' },
        { title: 'Initial evaluation', description: 'A relaxed, in-depth first visit to map out the right plan together.' },
        { title: 'Ongoing care', description: 'Regular check-ins and adjustments as you start feeling like yourself again.' },
      ],
      testimonials: [
        { name: 'Michael S.', quote: 'The thorough initial evaluation gave me confidence we\u2019d find the right approach. It has made a real difference.', condition: 'Bipolar' },
        { name: 'Amanda L.', quote: 'I appreciate the time taken to explain my options and coordinate with my therapist. Truly comprehensive care.', condition: 'PTSD' },
      ],
      faqItems: [
        { q: 'What should I expect at my first appointment?', a: 'Your initial evaluation lasts about 60 minutes. We review your history, current symptoms, and goals, then build a plan together.' },
        { q: 'Do you offer telehealth?', a: 'Yes — both in-person and secure telehealth visits are available, whichever fits your life best.' },
      ],
      ctaLabel: 'Schedule a Consultation',
      contactPhone: '(512) 555-0142',
      contactEmail: 'hello@riversidepsychiatry.com',
      heroImageUrl: '/site-images/therapy-office.webp',
      providerPhotoUrl: '/site-images/preview/provider-clinical.png',
    },
  },
  {
    id: 'warm-human',
    name: 'Warm & Human',
    tagline: 'Approachable, reassuring, and personal.',
    whoFor: 'Anxiety & depression specialists who lead with empathy.',
    primaryColor: '#B45309',
    accentColor: '#D97706',
    bgTint: '#FBF5EC',
    theme: 'warm',
    tone: 'warm',
    fontPairing: 'warm-humanist',
    designStyle: 'warm-organic',
    sectionVariants: { hero: 'split', about: 'stacked', services: 'list' },
    enabledSections: ['hero', 'about', 'credentials', 'services', 'whatToExpect', 'testimonials', 'faq', 'insurance', 'contact'],
    ctaLabel: 'Book a First Visit',
    contentTemplateId: 'anxiety-depression',
    conditions: ['Anxiety', 'Depression', 'Panic', 'Stress'],
    filterTags: ['anxiety-depression', 'adults'],
    whyItConverts:
      'Warm earth tones and story-led copy lower the intimidation of reaching out — naming the condition in the hero can lift conversion up to 18%.',
    demo: {
      practiceName: 'Willow Mental Health',
      providerName: 'Maria Delgado, PMHNP-BC',
      credentials: 'PMHNP-BC',
      city: 'Portland',
      state: 'OR',
      yearsExperience: 8,
      specialties: ['Anxiety', 'Depression', 'Panic', 'Stress'],
      insurances: ['Regence', 'Pacific Source', 'Aetna', 'Self-pay'],
      heroTitle: 'Find relief from anxiety and depression',
      heroSubtitle: 'Compassionate, judgment-free psychiatric care to help you feel steady again. You don\u2019t have to figure this out alone.',
      aboutContent: 'I became a psychiatric nurse practitioner because I believe getting help should feel human, not clinical. I specialize in anxiety, depression, and the everyday stress that quietly wears people down.\n\nTogether we\u2019ll find an approach that fits your life — gentle, practical, and always at your pace. Many patients tell me their first visit was the first time they felt truly heard.',
      services: [
        { name: 'Anxiety & Panic Treatment', description: 'Calm, steady support to help you feel in control again.' },
        { name: 'Depression Care', description: 'Personalized plans that treat the whole you, not just a checklist.' },
        { name: 'Stress & Burnout Support', description: 'Practical strategies plus medication when it helps.' },
        { name: 'Medication Management', description: 'Careful, collaborative prescribing you can trust.' },
      ],
      whatToExpect: [
        { title: 'A warm welcome', description: 'No cold waiting rooms — just a real conversation about what you\u2019re going through.' },
        { title: 'A plan that fits', description: 'We build your care around your life, values, and goals.' },
        { title: 'Steady support', description: 'Regular check-ins so you\u2019re never navigating this alone.' },
      ],
      testimonials: [
        { name: 'Sarah M.', quote: 'After years of struggling, I finally found the right combination. The process was collaborative, and I never felt rushed.', condition: 'Anxiety' },
        { name: 'James R.', quote: 'The most compassionate care I\u2019ve ever received. I actually look forward to my appointments now.', condition: 'Depression' },
      ],
      faqItems: [
        { q: 'What if I\u2019ve never seen a psychiatric provider before?', a: 'That\u2019s completely okay — most of my patients haven\u2019t. I\u2019ll walk you through every step, no pressure.' },
        { q: 'Do you take insurance?', a: 'Yes, I accept several major plans and offer transparent self-pay rates as well.' },
      ],
      ctaLabel: 'Book a First Visit',
      contactPhone: '(503) 555-0198',
      contactEmail: 'care@willowmh.com',
      heroImageUrl: '/site-images/wellness-light.webp',
      providerPhotoUrl: '/site-images/preview/provider-warm.png',
    },
  },
  {
    id: 'modern-telehealth',
    name: 'Modern Telehealth',
    tagline: 'Fast, convenient, and future-facing.',
    whoFor: 'Telehealth-first practices serving busy patients statewide.',
    primaryColor: '#0D7490',
    accentColor: '#4F46E5',
    bgTint: '#EEF7F6',
    theme: 'modern',
    tone: 'warm',
    fontPairing: 'modern-sans',
    designStyle: 'clean-tech',
    sectionVariants: { hero: 'split', about: 'text-only', services: 'compact' },
    enabledSections: ['hero', 'credentials', 'services', 'whatToExpect', 'about', 'testimonials', 'insurance', 'faq', 'contact'],
    ctaLabel: 'Book Online in Minutes',
    contentTemplateId: 'telehealth',
    conditions: ['Anxiety', 'Depression', 'ADHD', 'Insomnia'],
    filterTags: ['telehealth', 'adults'],
    whyItConverts:
      'Convenience-forward messaging with a persistent “Book online” CTA matches how remote patients decide — friction-free booking is the top telehealth conversion lever.',
    demo: {
      practiceName: 'Clearpath Psychiatry',
      providerName: 'Jordan Lee, PMHNP-BC',
      credentials: 'PMHNP-BC',
      city: 'Denver',
      state: 'CO',
      yearsExperience: 6,
      specialties: ['Anxiety', 'Depression', 'ADHD', 'Insomnia'],
      insurances: ['Cigna', 'United', 'Optum', 'Self-pay'],
      heroTitle: 'Psychiatric care that fits your schedule',
      heroSubtitle: 'Secure video visits from anywhere in Colorado. Same-week appointments, easy online booking, and prescriptions sent straight to your pharmacy.',
      aboutContent: 'Clearpath was built for people with full lives. I provide the same rigorous psychiatric care you\u2019d get in an office — evaluation, diagnosis, and medication management — delivered through simple, secure video visits.\n\nNo commute, no crowded waiting room. Just expert care that respects your time.',
      services: [
        { name: 'Video Psychiatric Evaluations' },
        { name: 'Ongoing Medication Management' },
        { name: 'ADHD Care for Adults' },
        { name: 'Anxiety & Depression Treatment' },
        { name: 'Insomnia & Sleep Support' },
        { name: 'Prescription Refills' },
      ],
      whatToExpect: [
        { title: 'Book online', description: 'Pick a time that works — often the same week.' },
        { title: 'Meet by video', description: 'A secure, private visit from your phone or laptop.' },
        { title: 'Get your plan', description: 'Prescriptions sent to your pharmacy; follow-ups on your terms.' },
      ],
      testimonials: [
        { name: 'David P.', quote: 'Being able to have my appointment during a lunch break without leaving the office has been a game-changer.', condition: 'ADHD' },
        { name: 'Lisa T.', quote: 'As a busy mom, telehealth is the only reason I got the help I needed. The care is excellent.', condition: 'Anxiety' },
      ],
      faqItems: [
        { q: 'Is telehealth as effective as in-person?', a: 'For most psychiatric care, yes — research shows comparable outcomes, with far more convenience.' },
        { q: 'How fast can I be seen?', a: 'New patients are usually seen within the same week. Booking takes about two minutes online.' },
      ],
      ctaLabel: 'Book Online in Minutes',
      contactPhone: '(720) 555-0110',
      contactEmail: 'hello@clearpathpsych.com',
      heroImageUrl: '/site-images/consultation.jpeg',
      providerPhotoUrl: '/site-images/preview/provider-telehealth.png',
    },
  },
  {
    id: 'family-youth',
    name: 'Family & Youth',
    tagline: 'Friendly, safe, and family-centered.',
    whoFor: 'Child & adolescent providers working with parents and teens.',
    primaryColor: '#6B46C1',
    accentColor: '#6366F1',
    bgTint: '#F5F1FD',
    theme: 'professional',
    tone: 'warm',
    fontPairing: 'calm-rounded',
    designStyle: 'playful-bold',
    sectionVariants: { hero: 'centered', about: 'photo-left', services: 'cards' },
    enabledSections: ['hero', 'credentials', 'about', 'whatToExpect', 'services', 'testimonials', 'faq', 'insurance', 'contact'],
    ctaLabel: 'Schedule for Your Child',
    contentTemplateId: 'child-adolescent',
    conditions: ['ADHD', 'Anxiety', 'Depression', 'Behavioral'],
    filterTags: ['child-youth'],
    whyItConverts:
      'Softer, welcoming visuals and “we treat the whole family” copy reassure the parent who is actually booking — the real decision-maker for youth care.',
    demo: {
      practiceName: 'Bright Steps Child & Teen Psychiatry',
      providerName: 'Dr. Nia Foster, PMHNP-BC',
      credentials: 'PMHNP-BC',
      city: 'Raleigh',
      state: 'NC',
      yearsExperience: 10,
      specialties: ['ADHD', 'Anxiety', 'Depression', 'Behavioral'],
      insurances: ['Blue Cross Blue Shield', 'Aetna', 'Cigna', 'Medicaid'],
      heroTitle: 'Compassionate mental health care for kids and teens',
      heroSubtitle: 'Supporting children, adolescents, and the families who love them. A warm, judgment-free space where young people feel safe to grow.',
      aboutContent: 'I\u2019ve spent my career helping children and teens — and their parents — navigate ADHD, anxiety, mood, and behavioral challenges. Kids aren\u2019t small adults, and their care shouldn\u2019t be either.\n\nI partner with the whole family, explain everything in plain language, and make sure both parent and child feel heard at every visit.',
      services: [
        { name: 'ADHD Evaluation & Treatment', description: 'Careful diagnosis and balanced care tailored to your child\u2019s needs.' },
        { name: 'Anxiety & Mood Support', description: 'Gentle, age-appropriate treatment that helps kids feel like themselves.' },
        { name: 'Family-Centered Care', description: 'Parents are partners — we plan and problem-solve together.' },
        { name: 'Medication Management', description: 'Thoughtful, conservative prescribing with close follow-up.' },
      ],
      whatToExpect: [
        { title: 'Family intake', description: 'We start by understanding your child and your family\u2019s hopes.' },
        { title: 'A shared plan', description: 'Clear, jargon-free options you and your child understand.' },
        { title: 'Growing together', description: 'Regular check-ins that adapt as your child thrives.' },
      ],
      testimonials: [
        { name: 'The Martinez Family', quote: 'Our son went from dreading school to thriving. The care shown to our whole family was extraordinary.', condition: 'ADHD' },
        { name: 'Emily K., Parent', quote: 'Finally a provider who really listens to both us and our daughter. We feel like partners in her care.', condition: 'Anxiety' },
      ],
      faqItems: [
        { q: 'Will I be involved in my child\u2019s care?', a: 'Absolutely. Parents are essential partners — you\u2019ll be involved in planning and every important decision.' },
        { q: 'What ages do you see?', a: 'I work with children and adolescents, typically ages 6 through 17, and coordinate transitions to adult care.' },
      ],
      ctaLabel: 'Schedule for Your Child',
      contactPhone: '(919) 555-0176',
      contactEmail: 'hello@brightsteps.com',
      heroImageUrl: '/site-images/preview/hero-family.png',
      providerPhotoUrl: '/site-images/preview/provider-family.png',
    },
  },
  {
    id: 'recovery-compassion',
    name: 'Recovery & Compassion',
    tagline: 'Non-judgmental, hopeful, and steady.',
    whoFor: 'Substance use & recovery / MAT-focused practices.',
    primaryColor: '#047857',
    accentColor: '#0D9488',
    bgTint: '#ECF7F1',
    theme: 'professional',
    tone: 'warm',
    fontPairing: 'warm-humanist',
    designStyle: 'serene-spa',
    sectionVariants: { hero: 'left', about: 'stacked', services: 'list' },
    enabledSections: ['hero', 'about', 'whatToExpect', 'credentials', 'services', 'testimonials', 'faq', 'insurance', 'contact'],
    ctaLabel: 'Start Your Recovery',
    contentTemplateId: 'substance-use',
    conditions: ['Recovery', 'Opioid Recovery', 'Alcohol Use', 'MAT'],
    filterTags: ['recovery'],
    whyItConverts:
      'Calm greens and explicitly non-judgmental language reduce the shame barrier that stops people from reaching out — the decisive factor in recovery care.',
    demo: {
      practiceName: 'New Chapter Recovery Psychiatry',
      providerName: 'Marcus Bell, PMHNP-BC',
      credentials: 'PMHNP-BC',
      city: 'Columbus',
      state: 'OH',
      yearsExperience: 9,
      specialties: ['Recovery', 'Opioid Recovery', 'Alcohol Use', 'MAT'],
      insurances: ['Medicaid', 'Aetna', 'Anthem', 'Self-pay'],
      heroTitle: 'Recovery is possible. We\u2019ll walk it with you.',
      heroSubtitle: 'Compassionate, judgment-free treatment for substance use — including medication-assisted treatment (MAT). Wherever you are, you\u2019re welcome here.',
      aboutContent: 'Recovery isn\u2019t about willpower — it\u2019s about the right support at the right time. I provide evidence-based, medication-assisted treatment in an atmosphere free of shame or judgment.\n\nEvery person\u2019s path is different. My role is to meet you where you are, help you stay safe, and steady you as you build the life you want.',
      services: [
        { name: 'Medication-Assisted Treatment (MAT)', description: 'Suboxone and evidence-based options to support opioid recovery.' },
        { name: 'Alcohol Use Treatment', description: 'Medical support and steady guidance, one step at a time.' },
        { name: 'Co-Occurring Care', description: 'Treating depression and anxiety alongside recovery.' },
        { name: 'Relapse Prevention', description: 'Ongoing support to protect the progress you\u2019ve made.' },
      ],
      whatToExpect: [
        { title: 'A safe first step', description: 'A confidential, judgment-free conversation — no lectures.' },
        { title: 'A plan for you', description: 'Medical treatment matched to your goals and your pace.' },
        { title: 'Steady support', description: 'We stay with you through every stage of recovery.' },
      ],
      testimonials: [
        { name: 'Recovery Patient', quote: 'The non-judgmental approach made all the difference. I finally felt safe enough to be honest and get help.', condition: 'Recovery' },
        { name: 'Chris W.', quote: 'MAT gave me my life back. The support has been incredible — medical and emotional.', condition: 'Opioid Recovery' },
      ],
      faqItems: [
        { q: 'Will I be judged for my history?', a: 'Never. This is a shame-free space. My only goal is to help you get well and stay well.' },
        { q: 'Is treatment confidential?', a: 'Yes. Your care is private and protected. Reaching out is a courageous first step, and it stays between us.' },
      ],
      ctaLabel: 'Start Your Recovery',
      contactPhone: '(614) 555-0133',
      contactEmail: 'care@newchapterrecovery.com',
      heroImageUrl: '/site-images/preview/hero-recovery.png',
      providerPhotoUrl: '/site-images/preview/provider-recovery.png',
    },
  },
  {
    id: 'elevated-slate',
    name: 'Focused & Elevated',
    tagline: 'Understated, expert, and premium.',
    whoFor: 'Trauma / PTSD & concierge-style cash-pay practices.',
    primaryColor: '#334155',
    accentColor: '#0E7490',
    bgTint: '#F1F5F9',
    theme: 'modern',
    tone: 'professional',
    fontPairing: 'modern-sans',
    designStyle: 'executive-slate',
    sectionVariants: { hero: 'split', about: 'photo-left', services: 'compact' },
    enabledSections: ['hero', 'credentials', 'about', 'services', 'whatToExpect', 'testimonials', 'faq', 'contact'],
    ctaLabel: 'Request a Consultation',
    contentTemplateId: 'general-psych',
    conditions: ['PTSD', 'Trauma', 'Anxiety', 'Depression'],
    filterTags: ['trauma', 'adults'],
    whyItConverts:
      'A restrained, executive aesthetic and specialist-first copy justify premium, cash-pay positioning — signalling depth of expertise to a discerning patient.',
    demo: {
      practiceName: 'Meridian Trauma & Psychiatry',
      providerName: 'Dr. Alan Reyes, PMHNP-BC',
      credentials: 'PMHNP-BC',
      city: 'Seattle',
      state: 'WA',
      yearsExperience: 15,
      specialties: ['PTSD', 'Trauma', 'Anxiety', 'Depression'],
      insurances: ['Out-of-network', 'Self-pay', 'Superbills provided'],
      heroTitle: 'Specialist psychiatric care for trauma and PTSD',
      heroSubtitle: 'Deep expertise, unhurried appointments, and a discreet, focused practice for adults ready to do meaningful work.',
      aboutContent: 'With fifteen years focused on trauma and PTSD, I offer a level of depth and continuity that high-volume clinics can\u2019t. My practice is intentionally small so that every patient receives real attention.\n\nCare is precise and evidence-based — combining expert medication management with a steady, trauma-informed approach designed for lasting change.',
      services: [
        { name: 'Trauma & PTSD Treatment' },
        { name: 'Complex Case Consultation' },
        { name: 'Advanced Medication Management' },
        { name: 'Anxiety & Depression Care' },
        { name: 'Second-Opinion Evaluations' },
      ],
      whatToExpect: [
        { title: 'Private inquiry', description: 'A confidential consultation request — reviewed personally.' },
        { title: 'In-depth evaluation', description: 'An extended first appointment with no rushing.' },
        { title: 'Focused, continuous care', description: 'A small caseload means real continuity and access.' },
      ],
      testimonials: [
        { name: 'Former Patient', quote: 'The depth of expertise was immediately clear. For the first time, I felt genuinely understood.', condition: 'PTSD' },
        { name: 'K. R.', quote: 'Unhurried, precise, and deeply knowledgeable. Worth every bit of the investment.', condition: 'Trauma' },
      ],
      faqItems: [
        { q: 'Do you accept insurance?', a: 'This is an out-of-network practice. I provide detailed superbills you can submit to your insurer for possible reimbursement.' },
        { q: 'What makes your practice different?', a: 'A deliberately small caseload and a singular focus on trauma — depth, continuity, and access you rarely find elsewhere.' },
      ],
      ctaLabel: 'Request a Consultation',
      contactPhone: '(206) 555-0187',
      contactEmail: 'office@meridiantrauma.com',
      heroImageUrl: '/site-images/abstract-calm.jpg',
      providerPhotoUrl: '/site-images/preview/provider-executive.png',
    },
  },
  // --- Enhanced core collection (available on every plan) --------------------
  // Six refined, modern designs — elegant type, airy spacing and telehealth-first
  // messaging — created to sit alongside the originals as stronger default picks.
  {
    id: 'aura-telehealth',
    name: 'Aura Telehealth',
    tagline: 'Effortless, modern, and built to book.',
    whoFor: 'Telehealth-first practices that want a sleek, friction-free first impression.',
    primaryColor: '#4F46E5',
    accentColor: '#06B6D4',
    bgTint: '#F3F5FF',
    theme: 'modern',
    tone: 'warm',
    fontPairing: 'onest-clean',
    designStyle: 'clean-tech',
    sectionVariants: { hero: 'split', about: 'text-only', services: 'compact' },
    enabledSections: ['hero', 'services', 'whatToExpect', 'credentials', 'about', 'testimonials', 'insurance', 'faq', 'contact'],
    ctaLabel: 'Book a Video Visit',
    contentTemplateId: 'telehealth',
    conditions: ['Anxiety', 'Depression', 'ADHD', 'Insomnia'],
    filterTags: ['telehealth', 'adults'],
    whyItConverts:
      'A crisp geometric sans, a bold indigo-to-cyan accent and a services-first layout put booking front and centre — the clearest path to a confident first click.',
    demo: {
      practiceName: 'Aura Psychiatry',
      providerName: 'Priya Nair, PMHNP-BC',
      credentials: 'Board-Certified Psychiatric Nurse Practitioner',
      city: 'San Diego',
      state: 'CA',
      yearsExperience: 7,
      specialties: ['Anxiety', 'Depression', 'ADHD', 'Insomnia'],
      insurances: ['Aetna', 'Cigna', 'United', 'Self-pay'],
      heroTitle: 'Modern psychiatric care, booked in minutes',
      heroSubtitle: 'Secure video visits across California, same-week openings, and prescriptions sent straight to your pharmacy. Thoughtful care that keeps up with your life.',
      aboutContent: 'Aura was built around a simple idea: expert psychiatric care should feel modern and easy to reach. Every visit happens over a private, secure video connection — the same careful evaluation and medication management you would expect in an office, without the commute.\n\nI take time to understand what is really going on, explain your options in plain language, and build a plan you feel good about.',
      services: [
        { name: 'Video Psychiatric Evaluation', description: 'A thorough first visit that maps out the right plan together.' },
        { name: 'Medication Management', description: 'Evidence-based prescribing with unhurried, regular follow-ups.' },
        { name: 'Adult ADHD Care', description: 'Careful assessment and balanced, responsible treatment.' },
        { name: 'Anxiety & Depression Treatment', description: 'Personalised care that treats the whole person.' },
      ],
      whatToExpect: [
        { title: 'Book online', description: 'Pick a time that works — often the same week.' },
        { title: 'Meet by video', description: 'A private, secure visit from your phone or laptop.' },
        { title: 'Get your plan', description: 'Prescriptions sent to your pharmacy; follow-ups on your terms.' },
      ],
      testimonials: [
        { name: 'Renee A.', quote: 'Booking took two minutes and the care felt genuinely personal. Exactly what I needed.', condition: 'Anxiety' },
        { name: 'Marcus T.', quote: 'Finally a practice that respects my schedule without cutting corners on the care.', condition: 'ADHD' },
      ],
      faqItems: [
        { q: 'Is a video visit as effective as in-person?', a: 'For most psychiatric care, yes — research shows comparable outcomes with far more convenience.' },
        { q: 'How soon can I be seen?', a: 'New patients are usually seen within the same week, and booking takes about two minutes.' },
      ],
      ctaLabel: 'Book a Video Visit',
      contactPhone: '(619) 555-0164',
      contactEmail: 'hello@aurapsychiatry.com',
      heroImageUrl: '/site-images/consultation.jpeg',
      providerPhotoUrl: '/site-images/preview/provider-telehealth.png',
    },
  },
  {
    id: 'verdant-calm',
    name: 'Verdant Calm',
    tagline: 'Soothing, spacious, and quietly confident.',
    whoFor: 'Anxiety & depression providers who want an elegant, low-pressure feel.',
    primaryColor: '#2F6B4F',
    accentColor: '#6EA98B',
    bgTint: '#EEF4EE',
    theme: 'warm',
    tone: 'warm',
    fontPairing: 'hanken-soft',
    designStyle: 'serene-spa',
    sectionVariants: { hero: 'centered', about: 'stacked', services: 'cards' },
    enabledSections: ['hero', 'about', 'whatToExpect', 'credentials', 'services', 'testimonials', 'insurance', 'faq', 'contact'],
    ctaLabel: 'Begin When You Are Ready',
    contentTemplateId: 'anxiety-depression',
    conditions: ['Anxiety', 'Depression', 'Stress', 'Panic'],
    filterTags: ['anxiety-depression', 'adults'],
    whyItConverts:
      'A soft sage palette, generous whitespace and a humanist grotesk lower the intimidation of reaching out — the single biggest barrier to a first appointment.',
    demo: {
      practiceName: 'Verdant Mental Health',
      providerName: 'Hannah Cole, PMHNP-BC',
      credentials: 'Board-Certified Psychiatric Nurse Practitioner',
      city: 'Asheville',
      state: 'NC',
      yearsExperience: 9,
      specialties: ['Anxiety', 'Depression', 'Stress', 'Panic'],
      insurances: ['Blue Cross Blue Shield', 'Aetna', 'Cigna', 'Self-pay'],
      heroTitle: 'A calmer path through anxiety and depression',
      heroSubtitle: 'Gentle, judgment-free psychiatric care that meets you where you are. There is no rush here — just steady support toward feeling like yourself again.',
      aboutContent: 'I believe reaching out should feel safe, not clinical. My practice focuses on anxiety, depression, and the quiet stress that builds over time — treated with patience and real attention.\n\nWe move at your pace, build a plan around your life, and check in often so you never feel like you are navigating this alone.',
      services: [
        { name: 'Anxiety & Panic Treatment', description: 'Steady, reassuring support to help you feel in control again.' },
        { name: 'Depression Care', description: 'Personalised plans that treat the whole you.' },
        { name: 'Stress & Burnout Support', description: 'Practical strategies, with medication when it helps.' },
        { name: 'Medication Management', description: 'Careful, collaborative prescribing you can trust.' },
      ],
      whatToExpect: [
        { title: 'A warm welcome', description: 'A real conversation about what you are going through — no pressure.' },
        { title: 'A plan that fits', description: 'Care built around your values, goals, and daily life.' },
        { title: 'Steady support', description: 'Regular check-ins so progress feels sustainable.' },
      ],
      testimonials: [
        { name: 'Olivia P.', quote: 'The calm, unhurried approach made it easy to open up. I finally feel steady again.', condition: 'Anxiety' },
        { name: 'Daniel R.', quote: 'I never felt rushed or judged. The most human care I have received.', condition: 'Depression' },
      ],
      faqItems: [
        { q: 'What if I have never seen a psychiatric provider?', a: 'That is completely okay — most of my patients have not. I will walk you through every step.' },
        { q: 'Do you offer telehealth?', a: 'Yes — both secure video visits and in-person appointments are available.' },
      ],
      ctaLabel: 'Begin When You Are Ready',
      contactPhone: '(828) 555-0121',
      contactEmail: 'care@verdantmh.com',
      heroImageUrl: '/site-images/wellness-light.webp',
      providerPhotoUrl: '/site-images/preview/provider-warm.png',
    },
  },
  {
    id: 'slate-refined',
    name: 'Slate Refined',
    tagline: 'Polished, precise, and reassuringly expert.',
    whoFor: 'Adult psychiatry practices that want a sharp, contemporary edge.',
    primaryColor: '#1F2A44',
    accentColor: '#2E9DAE',
    bgTint: '#F2F5F7',
    theme: 'modern',
    tone: 'professional',
    fontPairing: 'schibsted-pro',
    designStyle: 'executive-slate',
    sectionVariants: { hero: 'split', about: 'photo-left', services: 'cards' },
    enabledSections: ['hero', 'credentials', 'services', 'about', 'whatToExpect', 'testimonials', 'insurance', 'faq', 'contact'],
    ctaLabel: 'Schedule a Consultation',
    contentTemplateId: 'general-psych',
    conditions: ['Depression', 'Anxiety', 'Bipolar', 'ADHD'],
    filterTags: ['adults', 'anxiety-depression'],
    whyItConverts:
      'A deep slate base, a clean editorial grotesk and a credentials-forward layout communicate authority immediately — the top driver of first contact for adult psychiatric care.',
    demo: {
      practiceName: 'Slate Psychiatry',
      providerName: 'Dr. Grace Whitman, PMHNP-BC',
      credentials: 'Board-Certified Psychiatric Nurse Practitioner',
      city: 'Chicago',
      state: 'IL',
      yearsExperience: 13,
      specialties: ['Depression', 'Anxiety', 'Bipolar', 'ADHD'],
      insurances: ['Blue Cross Blue Shield', 'Aetna', 'United', 'Cigna'],
      heroTitle: 'Precise, evidence-based psychiatric care for adults',
      heroSubtitle: 'Thoughtful evaluation and medication management delivered with clarity and continuity. Accepting new patients across Illinois, in-person and by video.',
      aboutContent: 'My practice is built on rigour and respect. Every plan begins with a careful, in-depth evaluation and a clear explanation of what the options are and why.\n\nI keep a focused caseload so that follow-ups stay unhurried and your care stays consistent over time.',
      services: [
        { name: 'Comprehensive Evaluation', description: 'A thorough assessment of your history, symptoms, and goals.' },
        { name: 'Medication Management', description: 'Evidence-based prescribing with careful, regular follow-up.' },
        { name: 'Mood & Bipolar Care', description: 'Stabilising, collaborative treatment tailored to you.' },
        { name: 'Adult ADHD Assessment', description: 'Careful diagnosis and responsible, balanced treatment.' },
      ],
      whatToExpect: [
        { title: 'Reach out', description: 'Book online or send a message — we respond within one business day.' },
        { title: 'In-depth evaluation', description: 'An unhurried first visit to build the right plan together.' },
        { title: 'Continuous care', description: 'Regular check-ins and adjustments as you improve.' },
      ],
      testimonials: [
        { name: 'Jonathan M.', quote: 'Clear, precise, and genuinely thorough. I understood my plan for the first time.', condition: 'Bipolar' },
        { name: 'Priscilla D.', quote: 'The continuity of care is excellent — I never feel like a number.', condition: 'Depression' },
      ],
      faqItems: [
        { q: 'What happens at the first appointment?', a: 'Your initial evaluation runs about 60 minutes. We review your history and goals, then build a plan together.' },
        { q: 'Do you offer telehealth?', a: 'Yes — in-person and secure video visits are both available, whichever suits you best.' },
      ],
      ctaLabel: 'Schedule a Consultation',
      contactPhone: '(312) 555-0149',
      contactEmail: 'office@slatepsychiatry.com',
      heroImageUrl: '/site-images/therapy-office.webp',
      providerPhotoUrl: '/site-images/preview/provider-clinical.png',
    },
  },
  {
    id: 'coastal-clarity',
    name: 'Coastal Clarity',
    tagline: 'Airy, open, and easy to trust.',
    whoFor: 'Telehealth practices serving busy adults who value simplicity.',
    primaryColor: '#0E7490',
    accentColor: '#38BDF8',
    bgTint: '#EEF8FB',
    theme: 'modern',
    tone: 'warm',
    fontPairing: 'onest-clean',
    designStyle: 'clean-tech',
    sectionVariants: { hero: 'left', about: 'text-only', services: 'compact' },
    enabledSections: ['hero', 'services', 'credentials', 'whatToExpect', 'about', 'testimonials', 'insurance', 'faq', 'contact'],
    ctaLabel: 'Start Online',
    contentTemplateId: 'telehealth',
    conditions: ['Anxiety', 'Depression', 'Stress', 'Insomnia'],
    filterTags: ['telehealth', 'adults'],
    whyItConverts:
      'Breezy sky-blue tones and plenty of open space make the practice feel calm and accessible, while a persistent online CTA matches how remote patients actually decide.',
    demo: {
      practiceName: 'Coastal Mind Psychiatry',
      providerName: 'Elena Ruiz, PMHNP-BC',
      credentials: 'Board-Certified Psychiatric Nurse Practitioner',
      city: 'Tampa',
      state: 'FL',
      yearsExperience: 6,
      specialties: ['Anxiety', 'Depression', 'Stress', 'Insomnia'],
      insurances: ['Florida Blue', 'Aetna', 'Cigna', 'Self-pay'],
      heroTitle: 'Clear, convenient psychiatric care from anywhere',
      heroSubtitle: 'Secure video visits across Florida with same-week openings and a simple, calming experience from first click to follow-up.',
      aboutContent: 'Coastal Mind was created for people who want excellent care without the hassle. Visits are private, secure, and refreshingly straightforward — real psychiatric evaluation and medication management, delivered with warmth.\n\nI keep things clear and uncomplicated so you can focus on feeling better.',
      services: [
        { name: 'Video Evaluation', description: 'A relaxed, in-depth first visit from wherever you are.' },
        { name: 'Medication Management', description: 'Steady, evidence-based prescribing and follow-up.' },
        { name: 'Anxiety & Stress Care', description: 'Calm, practical support that fits your routine.' },
        { name: 'Sleep & Insomnia Support', description: 'Thoughtful help to get your rest back on track.' },
      ],
      whatToExpect: [
        { title: 'Start online', description: 'Choose a time in a couple of minutes.' },
        { title: 'Meet by video', description: 'A private, secure visit from home or work.' },
        { title: 'Follow your plan', description: 'Prescriptions sent to your pharmacy; easy follow-ups.' },
      ],
      testimonials: [
        { name: 'Bianca L.', quote: 'Simple, calm, and professional from start to finish. I felt at ease immediately.', condition: 'Anxiety' },
        { name: 'Ty N.', quote: 'Same-week video visit and genuinely great care. Could not ask for more.', condition: 'Insomnia' },
      ],
      faqItems: [
        { q: 'How fast can I be seen?', a: 'Most new patients are seen within the same week, with booking done entirely online.' },
        { q: 'Do you take insurance?', a: 'Yes — several major plans are accepted, along with transparent self-pay rates.' },
      ],
      ctaLabel: 'Start Online',
      contactPhone: '(813) 555-0137',
      contactEmail: 'hello@coastalmind.com',
      heroImageUrl: '/site-images/wellness-light.webp',
      providerPhotoUrl: '/site-images/preview/provider-telehealth.png',
    },
  },
  {
    id: 'quiet-editorial',
    name: 'Quiet Editorial',
    tagline: 'Literary, considered, and deeply human.',
    whoFor: 'Providers who lead with story and want an elegant, editorial feel.',
    primaryColor: '#3A3550',
    accentColor: '#9A7B4F',
    bgTint: '#F6F3EE',
    theme: 'professional',
    tone: 'warm',
    fontPairing: 'newsreader-editorial',
    designStyle: 'serene-spa',
    sectionVariants: { hero: 'centered', about: 'photo-left', services: 'list' },
    enabledSections: ['hero', 'about', 'credentials', 'services', 'whatToExpect', 'testimonials', 'faq', 'insurance', 'contact'],
    ctaLabel: 'Request a First Visit',
    contentTemplateId: 'general-psych',
    conditions: ['Anxiety', 'Depression', 'Life Transitions', 'Grief'],
    filterTags: ['adults', 'anxiety-depression'],
    whyItConverts:
      'A refined literary serif and a story-first layout build an immediate sense of depth and empathy — ideal for patients choosing a provider on connection, not just credentials.',
    demo: {
      practiceName: 'Chapter & Co. Psychiatry',
      providerName: 'Naomi Frost, PMHNP-BC',
      credentials: 'Board-Certified Psychiatric Nurse Practitioner',
      city: 'Providence',
      state: 'RI',
      yearsExperience: 11,
      specialties: ['Anxiety', 'Depression', 'Life Transitions', 'Grief'],
      insurances: ['Blue Cross Blue Shield', 'Aetna', 'Tufts', 'Self-pay'],
      heroTitle: 'Thoughtful psychiatric care for every chapter',
      heroSubtitle: 'Unhurried, deeply personal support for adults navigating anxiety, depression, grief, and the big transitions of life.',
      aboutContent: 'I came to this work because the story behind the symptoms matters. My practice is intentionally personal — I take the time to understand your history, your context, and what you hope will change.\n\nTogether we build a plan that honours where you have been and where you want to go, with steady, compassionate follow-through.',
      services: [
        { name: 'Comprehensive Evaluation', description: 'An unhurried first visit to understand your full story.' },
        { name: 'Medication Management', description: 'Careful, collaborative prescribing with regular follow-up.' },
        { name: 'Grief & Life Transitions', description: 'Steady support through loss and major change.' },
        { name: 'Anxiety & Depression Care', description: 'Personalised treatment for lasting relief.' },
      ],
      whatToExpect: [
        { title: 'A personal welcome', description: 'A genuine conversation about what brings you here.' },
        { title: 'A plan with meaning', description: 'Care shaped around your history and your goals.' },
        { title: 'Continuing support', description: 'Regular check-ins that adapt as life changes.' },
      ],
      testimonials: [
        { name: 'Claire B.', quote: 'I felt truly listened to — she understood the whole picture, not just a checklist.', condition: 'Grief' },
        { name: 'Andre W.', quote: 'Warm, wise, and unhurried. Exactly the kind of care I had been looking for.', condition: 'Depression' },
      ],
      faqItems: [
        { q: 'What is the first appointment like?', a: 'It is an unhurried, in-depth conversation — space to tell your story and begin a plan together.' },
        { q: 'Do you offer telehealth?', a: 'Yes — secure video visits and in-person appointments are both available.' },
      ],
      ctaLabel: 'Request a First Visit',
      contactPhone: '(401) 555-0159',
      contactEmail: 'hello@chapterpsychiatry.com',
      heroImageUrl: '/site-images/abstract-calm.jpg',
      providerPhotoUrl: '/site-images/preview/provider-warm.png',
    },
  },
  {
    id: 'lumen-modern',
    name: 'Lumen Modern',
    tagline: 'Bright, minimal, and effortlessly current.',
    whoFor: 'Modern practices that want a light, minimalist design with a bold accent.',
    primaryColor: '#5B21B6',
    accentColor: '#A78BFA',
    bgTint: '#F7F5FD',
    theme: 'modern',
    tone: 'warm',
    fontPairing: 'hanken-soft',
    designStyle: 'clean-tech',
    sectionVariants: { hero: 'split', about: 'stacked', services: 'cards' },
    enabledSections: ['hero', 'services', 'whatToExpect', 'credentials', 'about', 'testimonials', 'insurance', 'faq', 'contact'],
    ctaLabel: 'Book an Appointment',
    contentTemplateId: 'telehealth',
    conditions: ['Anxiety', 'Depression', 'ADHD', 'Stress'],
    filterTags: ['telehealth', 'adults'],
    whyItConverts:
      'A luminous, minimalist layout with a single confident violet accent feels current and uncluttered — directing every visitor straight to the one clear next step.',
    demo: {
      practiceName: 'Lumen Psychiatry',
      providerName: 'Sofia Marchetti, PMHNP-BC',
      credentials: 'Board-Certified Psychiatric Nurse Practitioner',
      city: 'Minneapolis',
      state: 'MN',
      yearsExperience: 8,
      specialties: ['Anxiety', 'Depression', 'ADHD', 'Stress'],
      insurances: ['HealthPartners', 'Aetna', 'United', 'Self-pay'],
      heroTitle: 'Clear-headed care for a brighter everyday',
      heroSubtitle: 'Modern psychiatric support for adults — in-person in Minneapolis or by secure video across Minnesota. Simple booking, unhurried visits, real results.',
      aboutContent: 'Lumen is about clarity — in your care and in how you feel. I provide careful psychiatric evaluation and medication management in a calm, uncluttered environment, whether in the office or online.\n\nMy approach is practical and collaborative: clear options, honest conversations, and steady follow-through.',
      services: [
        { name: 'Psychiatric Evaluation', description: 'A thorough first visit to understand you and your goals.' },
        { name: 'Medication Management', description: 'Evidence-based prescribing with regular follow-up.' },
        { name: 'Adult ADHD Care', description: 'Careful diagnosis and balanced, responsible treatment.' },
        { name: 'Anxiety & Stress Support', description: 'Practical, personalised care that fits your life.' },
      ],
      whatToExpect: [
        { title: 'Book easily', description: 'Choose a time online in just a couple of minutes.' },
        { title: 'Unhurried visit', description: 'In-person or by video — whatever suits you best.' },
        { title: 'A clear plan', description: 'Prescriptions and next steps you fully understand.' },
      ],
      testimonials: [
        { name: 'Grace H.', quote: 'Clean, calm, and genuinely helpful. I left my first visit feeling hopeful.', condition: 'Anxiety' },
        { name: 'Devon K.', quote: 'The clarity of the plan made all the difference. Highly recommend.', condition: 'ADHD' },
      ],
      faqItems: [
        { q: 'Do you offer both in-person and video visits?', a: 'Yes — you can choose whichever fits your week, and switch any time.' },
        { q: 'How quickly can I be seen?', a: 'New patients are typically seen within the same week, with easy online booking.' },
      ],
      ctaLabel: 'Book an Appointment',
      contactPhone: '(612) 555-0128',
      contactEmail: 'hello@lumenpsychiatry.com',
      heroImageUrl: '/site-images/consultation.jpeg',
      providerPhotoUrl: '/site-images/preview/provider-clinical.png',
    },
  },
];


// Additional paid designs; existing templates remain available on their original plans.
const premiumDesigns = [
  { id: 'atelier', name: 'Atelier', tagline: 'Warm editorial. Quiet confidence.', primaryColor: '#624c3c', accentColor: '#947459', bgTint: '#f7f3ed', fontPairing: 'editorial-trust', hero: 'split', about: 'text-only', services: 'list', image: 'https://cdn.abacus.ai/images/55e66b16-4700-4e17-b85f-4f106b7b5cb2.png' },
  { id: 'evergreen', name: 'Evergreen', tagline: 'Natural calm. Room to breathe.', primaryColor: '#324f42', accentColor: '#667a5b', bgTint: '#eef2e9', fontPairing: 'warm-humanist', hero: 'split', about: 'stacked', services: 'cards', image: 'https://cdn.abacus.ai/images/6195b3f4-3788-46ee-b562-01c38ca16a2b.png' },
  { id: 'meridian', name: 'Meridian', tagline: 'Clear structure. Considered care.', primaryColor: '#243d56', accentColor: '#526e84', bgTint: '#f0f2f4', fontPairing: 'modern-sans', hero: 'split', about: 'photo-left', services: 'cards', image: 'https://cdn.abacus.ai/images/0a3b4a8f-6170-4a62-ab84-01b4bf69afd7.png' },
];
for (const design of premiumDesigns) {
  const base = GALLERY_TEMPLATES[0];
  GALLERY_TEMPLATES.push({
    ...base, id: design.id, name: design.name, premium: true,
    tagline: design.tagline, whoFor: 'A distinctive website for an independent mental health practice.',
    primaryColor: design.primaryColor, accentColor: design.accentColor, bgTint: design.bgTint,
    fontPairing: design.fontPairing, designStyle: `premium-${design.id}`,
    sectionVariants: { hero: design.hero, about: design.about, services: design.services },
    enabledSections: ['hero', 'about', 'services', 'credentials', 'insurance', 'faq', 'booking', 'contact'],
    filterTags: ['premium', 'adults', 'anxiety-depression'],
    whyItConverts: 'Clear typography, a considered layout and a visible next step help visitors explore your practice.',
    demo: { ...base.demo, practiceName: `${design.name} Mental Health`, heroTitle: 'A thoughtful space for your mental health.', heroSubtitle: 'Get to know our approach to psychiatric care and take the next step at your own pace.', heroImageUrl: design.image, providerPhotoUrl: design.about === 'photo-left' ? 'https://cdn.abacus.ai/images/d992ac45-dada-4fc0-a0cb-0a25ef4be20d.png' : '', testimonials: [] },
  });
}

for (const design of GLASS_DESIGNS) {
  const base = GALLERY_TEMPLATES[0];
  GALLERY_TEMPLATES.push({
    ...base, id: design.id, name: design.name, premium: true,
    tagline: design.tagline, whoFor: 'Independent practices seeking a luminous, refined glass design.',
    primaryColor: design.primaryColor, accentColor: design.accentColor, bgTint: design.bgTint,
    fontPairing: design.fontPairing, designStyle: `premium-${design.id}`,
    sectionVariants: { hero: 'split', about: design.about, services: design.services },
    enabledSections: design.id === 'opaline'
      ? ['hero', 'services', 'about', 'whatToExpect', 'faq', 'booking', 'contact']
      : ['hero', 'about', 'services', 'whatToExpect', 'faq', 'booking', 'contact'],
    filterTags: ['premium', 'adults', 'anxiety-depression'],
    whyItConverts: 'Legible frosted surfaces, clear service information and considered motion make the next step easy to find.',
    demo: {
      ...base.demo, practiceName: `${design.name} Mental Health`,
      providerName: '', credentials: '', yearsExperience: 0, city: '', state: '', insurances: [],
      heroTitle: design.title, heroSubtitle: design.subtitle,
      aboutContent: 'Choosing mental health care is a personal decision. Understanding the approach, asking questions, and knowing what to expect can make that decision feel clearer.\n\nExplore the services below and contact the practice to discuss your needs, appointment options, and whether the approach is a good fit for you.',
      services: [
        { name: 'Psychiatric evaluation', description: 'Learn what an initial conversation can cover and how to prepare.' },
        { name: 'Medication management', description: 'Explore the role of follow-up visits and shared decisions in care.' },
        { name: 'Ongoing support', description: 'Understand the practice’s approach to continuing care.' },
      ],
      whatToExpect: [
        { title: 'Get to know the practice', description: 'Read about the clinician, services and approach to care.' },
        { title: 'Ask your questions', description: 'Confirm availability, fees and appointment options with the practice.' },
        { title: 'Plan your first visit', description: 'Discuss the next step and what to bring to your appointment.' },
      ],
      faqItems: [
        { q: 'How do I get started?', a: 'Contact the practice to ask about services and appointment availability.' },
        { q: 'How can I check fees and insurance?', a: 'Confirm fees and accepted insurance directly with the practice before booking.' },
      ],
      heroImageUrl: design.image, providerPhotoUrl: '', testimonials: [],
      contactPhone: '', contactEmail: '', ctaLabel: 'Start a Conversation',
    },
  });
}

// Premium Web 150K — six editorial template designs generated from the
// premium-web-150k.md algorithm. Each has its own palette, type pairing,
// signature hero move and quiet motion (handled by Pw150kPracticeHero + the
// pw150k module.css). Demo payload invents no provider facts.
const PW150K_AUDIENCE: Record<string, string[]> = {
  sagewood: ['adults', 'anxiety-depression'],
  ledger: ['adults', 'telehealth'],
  hearth: ['adults', 'recovery'],
  folio: ['adults', 'trauma'],
  ember: ['adults', 'anxiety-depression'],
  tidewater: ['adults', 'telehealth'],
};
for (const design of PW150K_DESIGNS) {
  const base = GALLERY_TEMPLATES[0];
  GALLERY_TEMPLATES.push({
    ...base, id: design.id, name: design.name, premium: true,
    tagline: design.tagline, whoFor: 'Independent practices seeking a distinctive, editorial website.',
    primaryColor: design.tokens.accentInk, accentColor: design.tokens.accent, bgTint: design.tokens.bg,
    fontPairing: design.fontPairing, designStyle: `premium-${design.id}`,
    sectionVariants: { hero: 'split', about: design.about, services: design.services },
    enabledSections: ['hero', 'about', 'services', 'whatToExpect', 'faq', 'booking', 'contact'],
    filterTags: ['premium', 'premium-web-150k', ...(PW150K_AUDIENCE[design.id] || ['adults'])],
    whyItConverts: 'A distinct palette, considered typography and a clear next step make the practice feel established and easy to contact.',
    demo: {
      ...base.demo, practiceName: `${design.name} Mental Health`,
      providerName: '', credentials: '', yearsExperience: 0, city: '', state: '', insurances: [],
      heroTitle: design.title, heroSubtitle: design.subtitle,
      aboutContent: 'Choosing mental health care is a personal decision. Understanding the approach, asking questions, and knowing what to expect can make that decision feel clearer.\n\nExplore the services below and contact the practice to discuss your needs, appointment options, and whether the approach is a good fit for you.',
      services: [
        { name: 'Psychiatric evaluation', description: 'Learn what an initial conversation can cover and how to prepare.' },
        { name: 'Medication management', description: 'Explore the role of follow-up visits and shared decisions in care.' },
        { name: 'Ongoing support', description: 'Understand the practice’s approach to continuing care.' },
      ],
      whatToExpect: [
        { title: 'Get to know the practice', description: 'Read about the clinician, services and approach to care.' },
        { title: 'Ask your questions', description: 'Confirm availability, fees and appointment options with the practice.' },
        { title: 'Plan your first visit', description: 'Discuss the next step and what to bring to your appointment.' },
      ],
      faqItems: [
        { q: 'How do I get started?', a: 'Contact the practice to ask about services and appointment availability.' },
        { q: 'How can I check fees and insurance?', a: 'Confirm fees and accepted insurance directly with the practice before booking.' },
      ],
      heroImageUrl: design.image, providerPhotoUrl: '', testimonials: [],
      contactPhone: '', contactEmail: '', ctaLabel: 'Start a Conversation',
    },
  });
}

// Five complete, original premium websites. All use the shared reference-derived page map.
for (const design of REFERENCE_DESIGNS) {
  const base = GALLERY_TEMPLATES.find(t => t.id === 'sagewood') || GALLERY_TEMPLATES[0];
  GALLERY_TEMPLATES.push({ ...base, id: design.id, name: design.name, premium: true,
    tagline: design.tagline, whoFor: 'A complete, multi-page mental health practice website.',
    primaryColor: design.color, accentColor: design.accent, bgTint: design.background,
    fontPairing: design.font, designStyle: `premium-${design.id}`,
    sectionVariants: { hero: 'split', about: design.about, services: design.services },
    enabledSections: [...design.sections], filterTags: ['premium', ...design.audience],
    whyItConverts: 'Separate service pages, a clear new-patient journey and consistent navigation help visitors find the information they need.',
    demo: { ...base.demo, practiceName: `${design.name} Mental Health`, providerName: '', credentials: '', yearsExperience: 0, city: '', state: '', insurances: [],
      heroTitle: design.title, heroSubtitle: design.subtitle, heroImageUrl: design.image, providerPhotoUrl: '', testimonials: [], contactPhone: '', contactEmail: '',
      specialties: ['Anxiety', 'Depression', 'ADHD'],
      services: [{ name: 'Psychiatric evaluation', description: 'A conversation about your history, concerns and goals.' }, { name: 'Medication management', description: 'Explore options and discuss ongoing follow-up with a clinician.' }, { name: 'Continuing care', description: 'Understand how the practice approaches your next steps.' }],
      faqItems: [{ q: 'How do I get started?', a: 'Contact the practice to confirm services and availability before booking.' }, { q: 'What about insurance and fees?', a: 'Ask the practice to confirm its fees and insurance participation. Coverage depends on your individual plan.' }],
    },
  });
}

export const isPremiumDesign = (style: unknown): boolean => typeof style === 'string' && style.startsWith('premium-');

export function getContentTemplate(contentTemplateId: string): WebsiteTemplate | undefined {
  return WEBSITE_TEMPLATES.find(t => t.id === contentTemplateId);
}

export function getGalleryTemplate(id: string): GalleryTemplate | undefined {
  return GALLERY_TEMPLATES.find(t => t.id === id);
}

export function filterGalleryTemplates(filterId: string): GalleryTemplate[] {
  if (!filterId || filterId === 'all') return GALLERY_TEMPLATES;
  return GALLERY_TEMPLATES.filter(t => t.filterTags.includes(filterId));
}
