import { prisma } from '@/lib/db';

// SiteBot Directory Skill Pack (ported from the former employee app, Dec 2026).
// One skill card per directory platform. Templates support {{name}}, {{specialty}},
// {{specialties}}, {{notes}}, {{directory}}, {{existing}}. Seeded once (upsert by key);
// edits made on the Skills tab are preserved.

export interface SkillInput {
  key: string;
  name: string;
  pillar: string;
  description: string;
  promptTemplate: string;
  minWords: number;
  maxWords: number;
  tone: string;
  mustInclude: string[];
  avoid: string[];
  sortOrder: number;
}

export const DEFAULT_SKILLS: SkillInput[] = [
  {
    key: 'psychology-today',
    name: 'Psychology Today',
    pillar: 'directory',
    description: 'First-person "Personal Statement" shown at the top of a PT profile. Readers are patients in distress scanning fast.',
    promptTemplate: `Write the Personal Statement for {{name}}'s Psychology Today profile.
Specialty: {{specialty}}. Focus areas: {{specialties}}.
Background notes: {{notes}}

Structure (3 short paragraphs):
1. Speak directly to the patient's struggle and who you help.
2. Your approach as a nurse practitioner (assessment, medication management, collaboration with therapy).
3. A plain invitation to reach out, mentioning telehealth or in-person availability if known.`,
    minWords: 150,
    maxWords: 220,
    tone: 'warm, first-person, conversational, hopeful',
    mustInclude: ['first person ("I")', 'who you help', 'a call to action to reach out'],
    avoid: ['clinical jargon', 'listing credentials in the first sentence', 'generic phrases like "safe space"'],
    sortOrder: 1,
  },
  {
    key: 'goodtherapy',
    name: 'GoodTherapy',
    pillar: 'directory',
    description: 'Profile bio for GoodTherapy. Slightly more detailed on approach and modalities than PT.',
    promptTemplate: `Write the profile bio for {{name}} on GoodTherapy.
Specialty: {{specialty}}. Focus areas: {{specialties}}.
Background notes: {{notes}}

Cover: who you work with, your treatment philosophy, how a first appointment works, and what clients can expect from working with a nurse practitioner.`,
    minWords: 180,
    maxWords: 260,
    tone: 'warm, professional, collaborative',
    mustInclude: ['treatment philosophy', 'what to expect in a first session'],
    avoid: ['guarantees of outcomes', 'diagnostic claims'],
    sortOrder: 2,
  },
  {
    key: 'therapyden',
    name: 'TherapyDen',
    pillar: 'directory',
    description: 'TherapyDen favors authenticity and inclusive, values-forward language.',
    promptTemplate: `Write the profile bio for {{name}} on TherapyDen.
Specialty: {{specialty}}. Focus areas: {{specialties}}.
Background notes: {{notes}}

Lead with values and the kind of relationship you build with patients. Keep it human and specific. Mention inclusive, affirming care.`,
    minWords: 150,
    maxWords: 220,
    tone: 'authentic, inclusive, down-to-earth',
    mustInclude: ['inclusive / affirming care', 'values'],
    avoid: ['corporate tone', 'buzzwords'],
    sortOrder: 3,
  },
  {
    key: 'zocdoc',
    name: 'Zocdoc',
    pillar: 'directory',
    description: 'Short "About" statement. Zocdoc users are booking quickly — clarity and credentials matter more than story.',
    promptTemplate: `Write the About statement for {{name}}, a nurse practitioner, on Zocdoc.
Specialty: {{specialty}}. Services: {{specialties}}.
Background notes: {{notes}}

Third person. State credentials, conditions treated, services offered (e.g. medication management, evaluations), and availability style (telehealth / in-person). Short and scannable.`,
    minWords: 80,
    maxWords: 140,
    tone: 'clear, professional, third-person',
    mustInclude: ['credentials (NP)', 'conditions treated', 'services offered'],
    avoid: ['long narrative', 'first person'],
    sortOrder: 4,
  },
  {
    key: 'healthgrades',
    name: 'Healthgrades',
    pillar: 'directory',
    description: 'Healthgrades biography. Factual, credential-forward, optimized for search.',
    promptTemplate: `Write the biography for {{name}}, a nurse practitioner, on Healthgrades.
Specialty: {{specialty}}. Conditions and services: {{specialties}}.
Background notes: {{notes}}

Third person. Open with name + credential + specialty. Then conditions treated, approach to patient care, and how to schedule. Use natural keywords a patient would search (specialty + "nurse practitioner").`,
    minWords: 120,
    maxWords: 180,
    tone: 'factual, trustworthy, third-person',
    mustInclude: ['name + credential in first sentence', 'conditions treated', 'search keywords'],
    avoid: ['emotional language', 'first person'],
    sortOrder: 5,
  },
];

export async function ensureDefaultSkills() {
  const count = await prisma.siteBotSkill.count();
  if (count > 0) return;
  for (const s of DEFAULT_SKILLS) {
    await prisma.siteBotSkill.upsert({ where: { key: s.key }, update: {}, create: s });
  }
}

export interface SkillLike {
  name: string;
  promptTemplate: string;
  minWords: number;
  maxWords: number;
  tone: string;
  mustInclude: string[];
  avoid: string[];
}

export interface ClientVars {
  name: string;
  specialty?: string | null;
  specialties?: string[];
  notes?: string | null;
  existing?: string | null;
}

export function renderSkillPrompt(skill: SkillLike, vars: ClientVars): string {
  const map: Record<string, string> = {
    name: vars.name || 'the provider',
    specialty: vars.specialty || 'Nurse Practitioner',
    specialties: (vars.specialties ?? []).filter(Boolean).join(', ') || vars.specialty || 'general care',
    notes: vars.notes?.trim() || 'none provided',
    directory: skill.name,
    existing: vars.existing?.trim() || '',
  };
  const body = skill.promptTemplate.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => map[k] ?? '');

  const rules = [
    `Length: ${skill.minWords}-${skill.maxWords} words.`,
    `Tone: ${skill.tone}.`,
    skill.mustInclude.length ? `Must include: ${skill.mustInclude.join('; ')}.` : '',
    skill.avoid.length ? `Avoid: ${skill.avoid.join('; ')}.` : '',
    'Use ONLY the information provided. Do not invent credentials, locations, years of experience, or insurance details — write "[TBD]" where a fact is missing.',
    'Respond with the final text only. No markdown, no headings, no preamble.',
  ].filter(Boolean);

  const existingBlock = map.existing ? `\n\nExisting draft to improve (keep the facts, improve the writing):\n${map.existing}` : '';

  return `You are a marketing copywriter for nurse practitioners on NP Sprout. You are writing a ${skill.name} directory listing.\n\n${body}${existingBlock}\n\nRules:\n- ${rules.join('\n- ')}`;
}

export async function generateWithLLM(prompt: string, opts: { maxTokens?: number } = {}): Promise<string> {
  if (!process.env.ABACUSAI_API_KEY) throw new Error('AI is not configured (ABACUSAI_API_KEY missing)');
  const response = await fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
    body: JSON.stringify({
      model: 'gpt-5.4-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: opts.maxTokens ?? 1000,
    }),
  });
  if (!response.ok) {
    const errText = await response.text();
    console.error('[sitebot] LLM error:', errText.slice(0, 500));
    throw new Error('LLM request failed');
  }
  const result = await response.json();
  return (result?.choices?.[0]?.message?.content ?? '').trim();
}
