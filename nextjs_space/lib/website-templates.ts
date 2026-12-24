export interface WebsiteTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  theme: string;
  tone: string;
  primaryColor: string;
  heroTitle: string;
  heroSubtitle: string;
  aboutContent: string;
  servicesContent: string;
  enabledSections: string[];
  faqItems: { q: string; a: string }[];
  testimonials: { name: string; quote: string; condition?: string }[];
}

export const WEBSITE_TEMPLATES: WebsiteTemplate[] = [
  {
    id: 'anxiety-depression',
    name: 'Anxiety & Depression Specialist',
    description: 'For practices focused on anxiety, depression, and mood disorders',
    icon: '🧠',
    category: 'Specialty',
    theme: 'warm',
    tone: 'warm',
    primaryColor: '#2D6A4F',
    heroTitle: 'Find Relief from Anxiety & Depression',
    heroSubtitle: 'Compassionate, evidence-based psychiatric care to help you reclaim your peace of mind. Medication management and holistic treatment plans tailored to your unique needs.',
    aboutContent: 'As a board-certified Psychiatric Mental Health Nurse Practitioner, I specialize in treating anxiety disorders, major depressive disorder, and related mood conditions. My approach combines careful medication management with a whole-person perspective — addressing sleep, nutrition, exercise, and stress alongside pharmacological treatment.\n\nI believe in collaborative care where you are an active partner in your treatment journey. Whether you are experiencing your first episode or managing a long-term condition, I will work with you to develop a plan that fits your life and goals.',
    servicesContent: 'Generalized Anxiety Disorder (GAD), Panic Disorder, Social Anxiety, Major Depressive Disorder, Persistent Depressive Disorder, Adjustment Disorders, Stress Management, Medication Management, Treatment-Resistant Depression',
    enabledSections: ['hero', 'credentials', 'about', 'services', 'testimonials', 'insurance', 'faq', 'contact'],
    faqItems: [
      { q: 'What should I expect at my first appointment?', a: 'Your initial evaluation lasts about 60 minutes. We will review your medical history, current symptoms, lifestyle factors, and treatment goals. If medication is recommended, I will explain all options, potential side effects, and what to expect.' },
      { q: 'Do you prescribe benzodiazepines?', a: 'I take a conservative approach to controlled substances. While I may prescribe them short-term for acute situations, I prioritize evidence-based alternatives like SSRIs, SNRIs, and buspirone for long-term anxiety management.' },
      { q: 'How long does treatment usually take?', a: 'Most patients notice improvement within 4-6 weeks of starting medication. I recommend regular follow-ups every 4-8 weeks initially, then spacing out as you stabilize. Treatment duration varies based on your condition and goals.' },
      { q: 'Do you offer telehealth appointments?', a: 'Yes! I offer both in-person and telehealth visits. Telehealth is a great option for follow-up medication management and is just as effective for most appointments.' },
    ],
    testimonials: [
      { name: 'Sarah M.', quote: 'After years of struggling, I finally found the right medication combination. The process was collaborative, and I never felt rushed.', condition: 'Anxiety' },
      { name: 'James R.', quote: 'The telehealth option made getting care so much easier. I appreciate the thorough approach to finding what works.', condition: 'Depression' },
    ],
  },
  {
    id: 'child-adolescent',
    name: 'Child & Adolescent Specialist',
    description: 'For practices specializing in young patients and family-centered care',
    icon: '👦',
    category: 'Population',
    theme: 'modern',
    tone: 'friendly',
    primaryColor: '#4361EE',
    heroTitle: 'Mental Health Care for Children & Teens',
    heroSubtitle: 'Supporting young minds with compassionate, family-centered psychiatric care. Specialized medication management for children and adolescents ages 5-18.',
    aboutContent: 'I am a Psychiatric Mental Health Nurse Practitioner with specialized training in child and adolescent psychiatry. I understand that watching your child struggle with mental health challenges is one of the hardest experiences a parent can face.\n\nMy approach centers on the whole family. I work closely with parents, schools, and therapists to create comprehensive treatment plans. I take extra time to explain diagnoses and treatment options in terms that both parents and young patients can understand, because informed families achieve better outcomes.',
    servicesContent: 'ADHD Evaluation & Management, Pediatric Anxiety, Adolescent Depression, Behavioral Disorders, School Refusal, OCD in Children, Autism Spectrum Support, Medication Management, Parent Consultation, School Collaboration',
    enabledSections: ['hero', 'credentials', 'about', 'services', 'testimonials', 'faq', 'contact'],
    faqItems: [
      { q: 'At what age can my child be evaluated?', a: 'I see patients starting at age 5. The evaluation process is adapted to be age-appropriate — for younger children, I rely more on parent reports and observation, while teens are more actively involved in their assessment.' },
      { q: 'Do you always prescribe medication?', a: 'Absolutely not. Medication is just one tool. For many conditions, I start with behavioral strategies and only consider medication when symptoms significantly impact daily functioning or when therapy alone has not been sufficient.' },
      { q: 'How do you involve parents in treatment?', a: 'Parents are essential partners. I include them in every visit (with age-appropriate privacy for teens), provide regular updates, and teach strategies for supporting your child at home and advocating at school.' },
      { q: 'Will you coordinate with my child\'s school or therapist?', a: 'Yes! With your consent, I regularly communicate with teachers, school counselors, and therapists. A coordinated approach leads to the best outcomes for children and teens.' },
    ],
    testimonials: [
      { name: 'The Martinez Family', quote: 'Our son went from dreading school to thriving. The patience and care shown to our whole family was extraordinary.', condition: 'ADHD' },
      { name: 'Emily K., Parent', quote: 'Finally a provider who really listens to both us and our daughter. We feel like partners in her care.', condition: 'Anxiety' },
    ],
  },
  {
    id: 'telehealth',
    name: 'Telehealth-First Practice',
    description: 'For fully virtual or telehealth-forward practices',
    icon: '💻',
    category: 'Model',
    theme: 'minimal',
    tone: 'professional',
    primaryColor: '#074469',
    heroTitle: 'Psychiatric Care from the Comfort of Home',
    heroSubtitle: 'Board-certified medication management via secure video — no commute, no waiting room. Professional psychiatric care that fits your schedule.',
    aboutContent: 'I provide comprehensive psychiatric medication management entirely via telehealth. My virtual-first practice was designed to remove barriers to care — no commuting, no time off work, no childcare hassles.\n\nUsing a HIPAA-compliant video platform, I deliver the same thorough evaluations and personalized treatment plans you would receive in-person. All you need is a private space, a device with a camera, and a stable internet connection. I handle prescriptions electronically, sent directly to your preferred pharmacy.',
    servicesContent: 'Telehealth Psychiatric Evaluations, Medication Management, Anxiety & Depression Treatment, ADHD in Adults, Insomnia & Sleep Disorders, Bipolar Disorder, PTSD, E-Prescribing, Flexible Scheduling',
    enabledSections: ['hero', 'about', 'services', 'testimonials', 'insurance', 'faq', 'contact'],
    faqItems: [
      { q: 'Is telehealth as effective as in-person visits?', a: 'Research consistently shows that telehealth psychiatric visits are just as effective as in-person appointments for medication management. Many patients actually prefer the convenience and find it easier to keep appointments.' },
      { q: 'What technology do I need?', a: 'A smartphone, tablet, or computer with a camera and microphone, plus a reliable internet connection. I use a HIPAA-compliant platform — you will receive a secure link before each appointment. No software downloads required.' },
      { q: 'Which states do you serve?', a: 'I am licensed in multiple states. Please contact me to confirm I can see patients in your state.' },
      { q: 'How do prescriptions work?', a: 'All prescriptions are sent electronically to your preferred pharmacy. I can prescribe the same medications as an in-person provider, with the exception of certain controlled substances depending on state regulations.' },
    ],
    testimonials: [
      { name: 'David P.', quote: 'Being able to have my appointment during lunch break without leaving the office has been a game-changer for staying consistent with care.', condition: 'ADHD' },
      { name: 'Lisa T.', quote: 'As a busy mom, telehealth is the only reason I was able to get the help I needed. The care is excellent.', condition: 'Anxiety' },
    ],
  },
  {
    id: 'general-psych',
    name: 'General Psychiatry Practice',
    description: 'Versatile template for broad-spectrum psychiatric practices',
    icon: '⚕️',
    category: 'General',
    theme: 'professional',
    tone: 'professional',
    primaryColor: '#1E3A5F',
    heroTitle: 'Comprehensive Psychiatric Care',
    heroSubtitle: 'Expert medication management for a wide range of mental health conditions. Personalized treatment plans backed by the latest evidence-based practices.',
    aboutContent: 'I am a board-certified Psychiatric Mental Health Nurse Practitioner providing comprehensive psychiatric evaluations and medication management for adults. With extensive training in psychopharmacology, I stay current with the latest research to offer you the most effective treatment options.\n\nMy practice is built on three principles: thorough assessment, collaborative treatment planning, and accessible care. Every patient receives an in-depth initial evaluation, and together we develop a treatment approach that aligns with your values, lifestyle, and goals.',
    servicesContent: 'Comprehensive Psychiatric Evaluations, Medication Management, Anxiety Disorders, Depressive Disorders, Bipolar Disorder, PTSD & Trauma, ADHD in Adults, OCD, Insomnia, Adjustment Disorders, Psychopharmacology Consultation',
    enabledSections: ['hero', 'credentials', 'about', 'services', 'testimonials', 'insurance', 'faq', 'contact'],
    faqItems: [
      { q: 'What is a Psychiatric Mental Health Nurse Practitioner?', a: 'A PMHNP is an advanced practice nurse with specialized training in psychiatric and mental health care. I hold a master\'s or doctoral degree and national board certification, and I can diagnose mental health conditions, prescribe medications, and provide comprehensive psychiatric care.' },
      { q: 'Do you provide therapy or counseling?', a: 'My focus is on psychiatric evaluation and medication management. I work collaboratively with therapists and counselors to ensure you receive well-rounded care. I am happy to provide referrals to trusted therapy providers.' },
      { q: 'How often will I need appointments?', a: 'After your initial evaluation, follow-ups are typically every 4-6 weeks while we optimize your treatment. Once stable, visits can be spaced to every 2-3 months for ongoing medication management.' },
      { q: 'What insurance do you accept?', a: 'I accept most major insurance plans. Please contact my office to verify your specific coverage before scheduling. I also offer competitive self-pay rates.' },
    ],
    testimonials: [
      { name: 'Michael S.', quote: 'The thorough initial evaluation gave me confidence that we would find the right approach. It has made a real difference.', condition: 'Bipolar' },
      { name: 'Amanda L.', quote: 'I appreciate the time taken to explain my options and the coordination with my therapist. Truly comprehensive care.', condition: 'PTSD' },
    ],
  },
  {
    id: 'substance-use',
    name: 'Substance Use & Recovery',
    description: 'For practices offering MAT and addiction psychiatry',
    icon: '🌱',
    category: 'Specialty',
    theme: 'warm',
    tone: 'warm',
    primaryColor: '#6D597A',
    heroTitle: 'Recovery Starts Here',
    heroSubtitle: 'Medication-Assisted Treatment (MAT) and psychiatric care for substance use disorders. Evidence-based, stigma-free support on your path to recovery.',
    aboutContent: 'I specialize in treating substance use disorders alongside co-occurring mental health conditions. My practice offers Medication-Assisted Treatment (MAT) using FDA-approved medications like buprenorphine (Suboxone), naltrexone (Vivitrol), and other proven approaches.\n\nI understand that addiction is a medical condition, not a moral failing. My office is a judgment-free zone where you will receive the same quality of care as any other medical condition. Whether you are taking the first step toward recovery or maintaining long-term sobriety, I am here to support you with compassionate, evidence-based care.',
    servicesContent: 'Medication-Assisted Treatment (MAT), Buprenorphine (Suboxone) Treatment, Naltrexone (Vivitrol), Alcohol Use Disorder, Opioid Use Disorder, Dual Diagnosis Treatment, Co-occurring Anxiety & Depression, Relapse Prevention, Psychiatric Evaluation, Harm Reduction Approach',
    enabledSections: ['hero', 'about', 'services', 'testimonials', 'faq', 'contact'],
    faqItems: [
      { q: 'What is Medication-Assisted Treatment (MAT)?', a: 'MAT combines FDA-approved medications with counseling and behavioral therapies. It is considered the gold standard for treating opioid and alcohol use disorders. Medications help reduce cravings and withdrawal symptoms so you can focus on recovery.' },
      { q: 'Do I need to be in crisis to start treatment?', a: 'No. You can seek treatment at any point — whether you are actively using, considering reducing use, or looking for support in maintaining recovery. There is no wrong time to reach out.' },
      { q: 'Is MAT just trading one addiction for another?', a: 'No. Research clearly shows that MAT medications like buprenorphine, when used as prescribed, do not produce the euphoria associated with misuse. They normalize brain chemistry, reduce cravings, and significantly improve outcomes.' },
      { q: 'Do you treat co-occurring mental health conditions?', a: 'Absolutely. Mental health conditions and substance use disorders frequently occur together. I provide integrated treatment for both, which leads to better outcomes than treating them separately.' },
    ],
    testimonials: [
      { name: 'Recovery Patient', quote: 'The non-judgmental approach made all the difference. I finally felt safe enough to be honest and get the help I needed.', condition: 'Recovery' },
      { name: 'Chris W.', quote: 'MAT gave me my life back. The support has been incredible — medical and emotional.', condition: 'Opioid Recovery' },
    ],
  },
];
