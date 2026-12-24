/**
 * Site Agent — run pipeline (server). Extracted from /api/website-agent so the
 * same plan → validate → actions pipeline can be driven by the route (builder)
 * AND by Ava's action runner (lib/support/ava-actions) without a second code
 * path. Guardrails are unchanged: everything is validated by the capability
 * registry (validateStep / guardActions).
 */
import { reserveWebsiteAi, refundWebsiteAi, WEBSITE_AI_LIMIT_MESSAGE } from '@/lib/website-allowance';
import { prisma } from '@/lib/db';
import { AI_FACT_RULES, factualWarnings } from '@/lib/website-experience';
import { normalizeWebsitePlan } from '@/lib/website-plan';
import { scopeFields } from '@/lib/website-editor-targets';
import { findSchedulerUrl } from '@/lib/website-embed-providers';
import { parseVideoUrl } from '@/lib/video-embed';
import { probeEmbed } from '@/lib/website-embed-probe';
import { parseVoiceProfile, buildVoiceBlock, slopList, type VoiceProfile } from '@/lib/website-voice-memory';
import { getMarketDataBatch } from '@/lib/market-data';
import { calculateDemandScore } from '@/lib/demand-score';
import { auditReport, changesReport } from '@/lib/website-site-ops';
import {
  CAPABILITY_BY_ID, MAX_STEPS, AGENT_SECTIONS,
  validateStep, guardActions, bookingActionsFromProbe, toolListForPrompt,
  describeCapabilities, helpFor,
  type AgentAction, type AgentStep, type AgentContext, type StepResult,
} from '@/lib/website-agent-capabilities';

const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.slice(0, n) : '');

/** Models: automatic routing for the short plan, a stronger drafting model for whole-site copy and SEO. */
const MODEL_PLAN = 'route-llm';
const MODEL_DRAFT = 'claude-sonnet-4-6';
const LLM_URL = 'https://apps.abacus.ai/v1/chat/completions';

type ModelLog = { model: string; latencyMs: number; tokens: number | null; ok: boolean };
export type Emit = ((event: string, data: unknown) => void) | null;

/** One model call with timing + token capture (for logStep metadata). */
async function chat(apiKey: string, payload: Record<string, unknown>, log: ModelLog[]): Promise<any> {
  const t0 = Date.now();
  const model = String(payload.model || '');
  try {
    const res = await fetch(LLM_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(payload) });
    if (!res.ok) { log.push({ model, latencyMs: Date.now() - t0, tokens: null, ok: false }); throw new Error(`model ${res.status}`); }
    const data = await res.json();
    log.push({ model, latencyMs: Date.now() - t0, tokens: typeof data?.usage?.total_tokens === 'number' ? data.usage.total_tokens : null, ok: true });
    return parseJSON(data?.choices?.[0]?.message?.content || '');
  } catch (e) {
    if (!log.length || log[log.length - 1].model !== model || log[log.length - 1].ok) log.push({ model, latencyMs: Date.now() - t0, tokens: null, ok: false });
    throw e;
  }
}

/** Approved voice examples as explicit few-shot pairs (before → after). */
function fewShotPairs(p: VoiceProfile | null): Array<{ role: 'user' | 'assistant'; content: string }> {
  if (!p) return [];
  const out: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const e of p.approvedExamples.slice(-4)) {
    if (!e.before || !e.after) continue;
    out.push({ role: 'user', content: `Rewrite this ${e.field} in my voice: "${e.before}"` });
    out.push({ role: 'assistant', content: e.after });
  }
  return out;
}

function parseJSON(text: string): any {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/);
  try { return JSON.parse((m ? m[1] : text).trim()); } catch { return null; }
}

/** Run a probe step server-side and turn it into booking/embed actions. */
async function runProbe(url: string, mode: 'embed' | 'button' | 'check', ctx: AgentContext): Promise<{ actions: AgentAction[]; explain: string; path: string }> {
  const probe = await probeEmbed(url);
  const res = bookingActionsFromProbe(probe, { mode, inputUrl: url, plan: ctx.plan, current: ctx.current });
  return { actions: res.actions, explain: res.explain, path: res.path };
}

export type Out = { json: Record<string, any>; status: number };
const out = (json: Record<string, any>, status = 200): Out => ({ json, status });

/** Plan + validate one Site Agent turn for `userId` (reserves the website-AI allowance). */
export async function runWebsiteAgent(body: any, userId: string, emit: Emit): Promise<Out> {
  const reservation = await reserveWebsiteAi(userId);
  if (!reservation.allowed) return { status: 429, json: { error: WEBSITE_AI_LIMIT_MESSAGE } };
  try {
    const result = await executeRun(body, userId, emit);
    if (result.status >= 400 && reservation.reserved) await refundWebsiteAi(userId, reservation.period);
    return result;
  } catch (error) {
    if (reservation.reserved) await refundWebsiteAi(userId, reservation.period);
    throw error;
  }
}


async function executeRun(body: any, userId: string, emit: Emit): Promise<Out> {
  const modelLog: ModelLog[] = [];
  {
    const message = clip(body?.message, 800).trim();
    const current: Record<string, any> = body?.current && typeof body.current === 'object' ? { ...body.current } : {};
    const scopeKeys: string[] = Array.isArray(body?.scope) ? body.scope.filter((s: any) => typeof s === 'string' && s.length < 80).slice(0, 40) : [];
    const memory: Array<{ role: string; text: string }> = Array.isArray(body?.memory)
      ? body.memory.filter((m: any) => m && typeof m.text === 'string').slice(-8).map((m: any) => ({ role: m.role === 'user' ? 'user' : 'assistant', text: clip(m.text, 400) }))
      : [];
    const servicePages: Array<{ id: string; title: string }> = Array.isArray(body?.servicePages)
      ? body.servicePages.filter((p: any) => p && typeof p.id === 'string' && typeof p.title === 'string').map((p: any) => ({ id: p.id, title: clip(p.title, 120) })).slice(0, 40)
      : [];
    const followUp = body?.followUp && typeof body.followUp === 'object' ? body.followUp : null;
    const localNeedAvailable = body?.localNeedAvailable !== false;

    if (!message && !followUp) return out({ error: 'Tell me what you want to change.' }, 400);

    const account = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true, firstName: true, plan: true,
        practiceProfile: { select: { practiceName: true, zipCode: true, specialties: true, states: true, tagline: true, certifications: true, credentials: true, yearsExperience: true, insurances: true, acceptingNewPatients: true, officeHours: true, deliveryModes: true, education: true } },
      },
    });
    const plan = normalizeWebsitePlan(account?.plan);
    const profile = account?.practiceProfile || {};
    // Voice profile is loaded separately and defensively: if the assistantMemory
    // column is not present yet it simply degrades to no voice block.
    let voiceBlock = '';
    let voiceProfile: VoiceProfile | null = null;
    try {
      const ws = await prisma.websiteSettings.findUnique({ where: { userId }, select: { assistantMemory: true } });
      voiceProfile = parseVoiceProfile(ws?.assistantMemory);
      voiceBlock = buildVoiceBlock(voiceProfile);
    } catch { voiceBlock = ''; }
    const fewShot = fewShotPairs(voiceProfile);
    const fewShotNote = fewShot.length ? `\nVOICE EXAMPLES (before → after the practitioner approved; match the AFTER style):\n${fewShot.map((m, i) => (m.role === 'user' ? `  ${Math.floor(i / 2) + 1}. before: ${m.content.replace(/^Rewrite this \w+ in my voice: /, '')}` : `     after: “${m.content}”`)).join('\n')}` : '';
    // Published snapshot is loaded separately (these columns always exist) so a
    // missing assistantMemory column never blocks the audit/changes reports.
    let publishedContent: any = null;
    let published = false;
    try {
      const pub = await prisma.websiteSettings.findUnique({ where: { userId }, select: { publishedContent: true, published: true } });
      publishedContent = pub?.publishedContent ?? null;
      published = pub?.published === true;
    } catch { /* leave defaults */ }
    const scope = scopeKeys.length ? { ...scopeFields(scopeKeys), keys: scopeKeys } : null;
    const userText = [message, ...memory.filter((m) => m.role === 'user').map((m) => m.text)].join('\n');

    const ctx: AgentContext = { plan, current, scope, userText, servicePages, localNeedAvailable, profile, publishedContent, published };

    // ---- followUp recovery: a client step failed, return the fallback. ----
    if (followUp) {
      if (followUp.kind === 'embedFailed' && typeof followUp.fallbackUrl === 'string') {
        const { actions, explain } = await runProbe(followUp.fallbackUrl, 'button', ctx);
        return out({ actions: guardActions(actions), ask: '', explain, warnings: [], summary: explain, path: 'button' });
      }
      if (followUp.kind === 'photoFailed') {
        const note = followUp.status === 429
          ? 'You have used this month\u2019s AI photos on the Starter website. Your current photo is unchanged \u2014 you can upload your own, or it resets next month.'
          : 'That photo couldn\u2019t be generated just now, so your current photo is unchanged. Want me to try again?';
        return out({ actions: [], ask: '', explain: note, warnings: [], summary: note, path: 'recover' });
      }
    }

    // ---- deterministic pre-pass (no model needed for these) ----
    const preActions: AgentAction[] = [];
    const explains: string[] = [];
    let prePath = '';
    const low = message.toLowerCase();

    const schedulerUrl = findSchedulerUrl(message);
    if (schedulerUrl) {
      const wantsButton = /\b(button|link only|just link|don\u2019t embed|dont embed|do not embed)\b/.test(low);
      const wantsCheck = /\b(can|could|is it possible|possible to|will it|does it|check)\b.*\b(embed|frame|inside|show)\b/.test(low) && !/\b(embed it|put|add|place|set up|show it)\b/.test(low);
      const mode = wantsCheck ? 'check' : wantsButton ? 'button' : 'embed';
      const r = await runProbe(schedulerUrl, mode, ctx);
      preActions.push(...r.actions);
      explains.push(r.explain);
      prePath = r.path;
    }

    // Video links (non-scheduler) in the text.
    if (!schedulerUrl) {
      const urls = message.match(/https?:\/\/[^\s<>"']+/gi) || [];
      for (const u of urls) {
        const v = parseVideoUrl(u);
        if (v.ok) {
          const afterMatch = AGENT_SECTIONS.find((s) => low.includes(`under ${s.toLowerCase()}`) || low.includes(`after ${s.toLowerCase()}`) || low.includes(`below ${s.toLowerCase()}`));
          const step: AgentStep = { tool: 'video.add', params: { url: u, after: afterMatch || '' }, why: 'embed the pasted video link' };
          const res = validateStep(step, ctx);
          if (res.ok) { preActions.push(...res.actions); explains.push('Embedded your video.'); prePath = 'video'; }
          break;
        }
      }
    }

    // Pre-publish audit: "check my page", "anything to fix", "ready to publish".
    if (!preActions.length && /\b(audit|check my (site|page|website)|anything (wrong|to fix)|is my (site|page|website) ready|ready to publish|what should i fix|look over my (site|page|website))\b/.test(low)) {
      const text = auditReport(current, profile);
      await logStep(userId, 'audit', 0, modelLog);
      return out({ actions: [{ kind: 'message', tool: 'site.audit', text, label: '' }], ask: '', explain: '', warnings: [], summary: '', path: 'audit' });
    }

    // Draft-vs-published diff: "what has changed", "what will publish".
    if (!preActions.length && /\b(what('?s| has)? changed|changes since|since (i )?(last )?publish|unpublished changes|what will (be )?publish|what am i publishing)\b/.test(low)) {
      const text = changesReport(current, publishedContent);
      await logStep(userId, 'changes', 0, modelLog);
      return out({ actions: [{ kind: 'message', tool: 'site.changes', text, label: '' }], ask: '', explain: '', warnings: [], summary: '', path: 'changes' });
    }

    // Pure capability questions.
    if (!preActions.length && /\b(what can you (do|help)|what are you able|list.*(can|able)|help me understand what)\b/.test(low)) {
      const text = describeCapabilities(plan);
      return out({ actions: [{ kind: 'message', tool: 'capabilities.list', text, label: '' }], ask: '', explain: '', warnings: [], summary: 'Here\u2019s what I can do.', path: 'help' });
    }

    // If the pre-pass fully satisfied an embed/video-only request, skip the model.
    const preOnly = preActions.length > 0 && message.replace(/https?:\/\/[^\s<>"']+/gi, '').replace(/[^a-z]/gi, '').length < 24;
    if (preOnly) {
      const warnings = factualWarnings(mergePatches(preActions), profile).map((w) => w.message);
      await logStep(userId, prePath, preActions.length, modelLog);
      return out({ actions: guardActions(preActions), ask: '', explain: explains.join(' ').trim(), warnings, summary: explains.join(' ').trim(), path: prePath });
    }

    // ---- model plan ----
    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      // No model: still return whatever the pre-pass produced.
      if (preActions.length) return out({ actions: guardActions(preActions), ask: '', explain: explains.join(' ').trim(), warnings: [], summary: explains.join(' ').trim(), path: prePath });
      return out({ error: 'AI service is not configured.' }, 500);
    }

    const toolList = toolListForPrompt(plan, scope);
    const profileContext = `Practitioner: ${account?.name || account?.firstName || 'PMHNP'}\nPractice: ${(profile as any).practiceName || 'their practice'}\nSpecialties: ${((profile as any).specialties || []).join(', ') || 'general psychiatric care'}\nStates: ${((profile as any).states || []).join(', ') || 'not specified'}`;
    const snapshot = snapshotFor(current);
    const scopeNote = scope ? `\nThe user highlighted these targets: ${scopeKeys.join(', ')}. Prefer steps within that selection.` : '';
    const preNote = preActions.length ? `\nAlready handled deterministically: ${explains.join(' ')} Do NOT repeat booking/video steps; only add OTHER steps the user asked for (e.g. shorten the headline).` : '';
    const memNote = memory.length ? `\nRECENT (oldest first):\n${memory.map((m) => `${m.role}: ${m.text}`).join('\n')}` : '';
    const voiceNote = (voiceBlock ? `\nVOICE (the practitioner's saved style — follow it):\n${voiceBlock}` : '') + fewShotNote;

    const system = `${AI_FACT_RULES}
You are the Site Agent for a Psychiatric Mental Health Nurse Practitioner's practice website builder.
Turn the user's request into an ordered PLAN of tool steps. You never write changes yourself —
you choose tools and params; the app validates and applies them.

CONTEXT YOU RECEIVE
- CAPABILITIES: the only tools you may use, with exact param schemas and plan availability.
- PAGE: current draft fields (truncated), enabled sections in order, plan tier.
- SELECTION: target keys the user highlighted (if any). Prefer steps scoped to them.
- VOICE: the practice's voice profile (tone, avoid/prefer words, approved examples). Follow it.
- RECENT: last turns of this conversation, oldest first. "Same again", "that", "the other one" refer to them.
- PRE-PASS: steps already handled deterministically. Never repeat them.

CAPABILITIES (use ONLY these ids and params):
${toolList}

HOW TO PLAN
1. Resolve intent → smallest ordered set of steps (≤${MAX_STEPS}). Fewer is better; never restate unchanged content.
2. Scope: if SELECTION is present, every copy step must stay inside those fields unless the user clearly asked for more.
3. Facts: use ONLY facts in PAGE or the user's words. Credentials, insurance, prices, outcomes, testimonials, phone, email: never invent, never embellish. If a needed fact is missing, put the single most useful question in "ask" and still return the steps you can do.
3b. Ambiguity: when the request could reasonably mean two or more different edits (which section, which tone, which page), do NOT guess — return zero steps, a one-line question in "ask", and 2–4 short answer choices (≤6 words each) in "options". Skip options when the answer is free text (a phone number, a name).
4. Big changes (≥4 steps, any site-wide step, publish/unpublish, or anything costing allowance): set "preview": true so the user approves the checklist first.
5. Order: content → layout → style → media → SEO → publish. Navigate to the edited place last.
6. Tone: default to VOICE.tone; a tone word in the request overrides it for that request only. Plain language (≈grade 7–8) unless VOICE says otherwise. Never use VOICE avoid words or these slop phrases: ${slopList()}.
7. Locked: testimonials text, provider headshot, slug, domain — for a testimonial request use reviews.open; never rewrite them.
8. If the request is a question ("where is...", "can you..."), answer with help/navigate/capabilities.list — do not edit.
9. If nothing applies, return zero steps and one honest sentence in "explain".

OUTPUT — strict JSON, nothing else:
{"steps":[{"tool":"<id>","params":{},"why":"<=8 words"}],
 "preview":false,
 "ask":"",
 "options":[],
 "explain":"one plain sentence, past tense, naming what changed and where"}`;

    const userPrompt = `PAGE — PRACTICE FACTS: ${JSON.stringify(profile)}\n${profileContext}\n\nPAGE — CURRENT DRAFT (agent-visible fields):\n${snapshot}${scopeNote}${voiceNote}${memNote}${preNote}\n\nUSER REQUEST:\n"${message}"`;

    const callModel = (extra?: string) => chat(apiKey, {
      model: MODEL_PLAN,
      messages: [{ role: 'system', content: system }, { role: 'user', content: extra ? `${userPrompt}\n\nThe previous plan had problems: ${extra}\nReturn a corrected plan.` : userPrompt }],
      response_format: { type: 'json_object' },
      temperature: 0.2,
      max_tokens: 1500,
    }, modelLog);

    // Whole-page rewrite: one focused model call that rewrites every requested
    // copy field together in a new voice, keeping every fact unchanged. The
    // result is fed back through copy.set validation so all the usual clipping,
    // FAQ sanitising and scope rules still apply.
    const rewriteAllCopy = async (spec: { tone?: string; instruction?: string; fields: string[] }): Promise<Record<string, any> | null> => {
      const src: Record<string, any> = {};
      for (const f of spec.fields) {
        if (f === 'tone') continue;
        const v = current[f];
        if (v !== undefined && v !== null && !(typeof v === 'string' && !v.trim())) src[f] = v;
      }
      if (!Object.keys(src).length) return null;
      const toneLine = spec.tone ? `New tone: ${spec.tone}.` : '';
      const instrLine = spec.instruction ? `Extra instruction: ${spec.instruction}.` : '';
      const sys = `${AI_FACT_RULES}
You rewrite the copy of a Psychiatric Mental Health Nurse Practitioner's practice website in ONE cohesive voice.
Rewrite EVERY provided field together so the whole page reads as one consistent voice.
RULES:
- Keep every FACT identical: names, credentials, insurance, prices, phone, email, outcomes, specialties. Never invent or embellish.
- faqItems: keep the SAME number of items and the SAME questions (q); rewrite only the answer (a) wording.
- Length limits: heroTitle <= 80 chars, heroSubtitle <= 220 chars, ctaLabel 2-5 words.
- Plain language (about grade 7-8) unless told otherwise. Never use these slop phrases: ${slopList()}.
- Use ONLY the facts provided. If a fact you would need is missing, write "TBD" in its place rather than inventing it.
${toneLine ? toneLine + '\n' : ''}${instrLine ? instrLine + '\n' : ''}${voiceBlock ? `VOICE (follow it):\n${voiceBlock}\n` : ''}OUTPUT strict JSON, nothing else: {"changes":{ ...only the same keys you were given, rewritten... }}`;
      const usr = `PRACTICE FACTS: ${JSON.stringify(profile)}\n\nFIELDS TO REWRITE (return the same keys):\n${JSON.stringify(src)}`;
      try {
        const parsed = await chat(apiKey, {
          model: MODEL_DRAFT,
          messages: [{ role: 'system', content: sys }, ...fewShot, { role: 'user', content: usr }],
          response_format: { type: 'json_object' },
          temperature: 0.2,
          max_tokens: 1800,
        }, modelLog).catch(() => null);
        const changes = parsed?.changes && typeof parsed.changes === 'object' ? parsed.changes : null;
        if (!changes) return null;
        const out: Record<string, any> = {};
        for (const f of spec.fields) if (changes[f] !== undefined) out[f] = changes[f];
        if (spec.tone) out.tone = spec.tone;
        return Object.keys(out).length ? out : null;
      } catch { return null; }
    };

    // Local SEO suggestions (seo.local): grounded in the practice city/ZIP,
    // specialties and — when a ZIP is on file — the verified local demand data.
    // Always returned as a preview; every figure is an estimate.
    const localSeo = async (spec: { focus?: string }): Promise<{ actions: AgentAction[]; note: string } | null> => {
      const city = clip((profile as any).city, 80); // not on the profile today — the model writes TBD unless the user named a city
      const zip = clip((profile as any).zipCode, 10);
      const states = Array.isArray((profile as any).states) ? (profile as any).states.join(', ') : '';
      let demand = '';
      if (/^\d{5}$/.test(zip)) {
        try {
          const [md] = await getMarketDataBatch([zip]);
          if (md) { const d = calculateDemandScore(md); demand = `Local demand score for ${zip}: ${d.total}/100 (estimate). ${d.whySentence}`; }
        } catch { demand = ''; }
      }
      const sys = `${AI_FACT_RULES}
You write LOCAL search (SEO) suggestions for a Psychiatric Mental Health Nurse Practitioner's practice website.
Use ONLY the facts provided (city, state, ZIP, specialties, current copy). Never invent credentials, insurance, prices or outcomes. If the city is missing write "TBD" where it would go.
Every phrase must be plain language a patient would actually type. No slop phrases: ${slopList()}.
OUTPUT strict JSON, nothing else:
{"keywords":[10 local search phrases, e.g. "psychiatric nurse practitioner in <city>"],
 "title":"<=60 chars, includes city",
 "description":"<=155 chars, includes city + main specialty",
 "faq":[{"q":"local question patients ask","a":"short factual answer, TBD where facts are missing"} x3]}`;
      const usr = `City: ${city || 'TBD (use a city only if the user named one in the request below)'}\nState(s): ${states || 'TBD'}\nZIP: ${zip || 'TBD'}\nSpecialties: ${((profile as any).specialties || []).join(', ') || 'general psychiatric care'}\nPractice: ${(profile as any).practiceName || 'TBD'}\n${demand}\n${spec.focus ? `Focus: ${spec.focus}\n` : ''}USER REQUEST: "${message}"\n\nCURRENT SEARCH TITLE: ${clip(current.seoTitle, 80) || '(empty)'}\nCURRENT DESCRIPTION: ${clip(current.seoDescription, 200) || '(empty)'}\nCURRENT FAQ QUESTIONS: ${(Array.isArray(current.faqItems) ? current.faqItems.map((f: any) => f?.q).filter(Boolean) : []).join(' | ') || '(none)'}`;
      const parsed = await chat(apiKey, {
        model: MODEL_DRAFT,
        messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }],
        response_format: { type: 'json_object' },
        temperature: 0.2,
        max_tokens: 1200,
      }, modelLog).catch(() => null);
      if (!parsed) return null;
      const actions: AgentAction[] = [];
      const kws: string[] = Array.isArray(parsed.keywords) ? parsed.keywords.filter((k: any) => typeof k === 'string').map((k: string) => k.trim()).filter(Boolean).slice(0, 10) : [];
      const seo = validateStep({ tool: 'seo.set', params: { title: clip(parsed.title, 120), description: clip(parsed.description, 300) }, why: 'local search title' }, ctx);
      if (seo.ok) actions.push(...seo.actions.filter((a) => a.kind === 'patch').map((a) => ({ ...a, tool: 'seo.local' } as AgentAction)));
      const faqs = Array.isArray(parsed.faq) ? parsed.faq.filter((f: any) => f && typeof f.q === 'string' && typeof f.a === 'string').slice(0, 3) : [];
      for (const f of faqs) {
        const r = validateStep({ tool: 'list.op', params: { field: 'faqItems', op: 'add', item: { q: f.q, a: f.a } }, why: 'local FAQ' }, ctx);
        if (r.ok) actions.push(...r.actions.filter((a) => a.kind === 'patch').map((a) => ({ ...a, tool: 'seo.local' } as AgentAction)));
      }
      const note = `Local search suggestions (estimates — review before publishing)${city ? ` for ${city}` : ''}:\n${kws.map((k) => `• ${k}`).join('\n')}${demand ? `\n\n${demand}` : ''}\n\nI drafted a local search title/description and ${faqs.length} local FAQ${faqs.length === 1 ? '' : 's'} — approve the preview to apply them.`;
      actions.push({ kind: 'message', tool: 'seo.local', text: note, label: '' });
      return { actions, note };
    };

    const runPlan = async (parsed: any): Promise<{ actions: AgentAction[]; errors: string[]; explain: string; ask: string; options: string[]; gatedMsgs: string[]; preview: boolean }> => {
      const steps: AgentStep[] = Array.isArray(parsed?.steps) ? parsed.steps.slice(0, MAX_STEPS) : [];
      const actions: AgentAction[] = [];
      const errors: string[] = [];
      const gatedMsgs: string[] = [];
      let rewroteAll = false;
      let localSeoRan = false;
      emit?.('plan', { steps: steps.map((st) => ({ label: CAPABILITY_BY_ID[String(st?.tool)]?.label || clip(st?.tool, 40) || 'Step', why: clip(st?.why, 80) })) });
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        emit?.('step', { index: i, status: 'running' });
        if (!step || typeof step.tool !== 'string' || !CAPABILITY_BY_ID[step.tool]) { errors.push(`Unknown tool \u201c${clip(step?.tool, 40)}\u201d.`); emit?.('step', { index: i, status: 'error' }); continue; }
        const res: StepResult = validateStep(step, ctx);
        if (!res.ok) {
          if (res.gated) gatedMsgs.push(res.error);
          else errors.push(`${step.tool}: ${res.error}`);
          emit?.('step', { index: i, status: 'error' });
          continue;
        }
        let okStep = true;
        if (res.rewriteAll) {
          const changes = await rewriteAllCopy(res.rewriteAll);
          if (changes) {
            const sub = validateStep({ tool: 'copy.set', params: { changes }, why: 'whole-page rewrite' }, ctx);
            if (sub.ok) { actions.push(...sub.actions); rewroteAll = true; }
            else { errors.push(`copy.rewriteAll: ${sub.error}`); okStep = false; }
          } else {
            errors.push('copy.rewriteAll: could not rewrite the page just now.'); okStep = false;
          }
        } else if (res.seoLocal) {
          const r = await localSeo(res.seoLocal);
          if (r) { actions.push(...r.actions); localSeoRan = true; }
          else { errors.push('seo.local: could not draft local search suggestions just now.'); okStep = false; }
        } else if (res.probe) {
          const r = await runProbe(res.probe.url, res.probe.mode, ctx);
          actions.push(...r.actions);
        } else {
          actions.push(...res.actions);
        }
        emit?.('step', { index: i, status: okStep ? 'done' : 'error' });
      }
      // Preview when the model asked for it, or when the plan is large / site-wide.
      const bigPlan = actions.filter((a) => a.kind === 'patch').length >= 4;
      const preview = parsed?.preview === true || bigPlan || rewroteAll || localSeoRan;
      const ask = clip(parsed?.ask, 300);
      // Answer chips for a clarifying question: short strings only, max 4, only when there is a question.
      const options = ask && Array.isArray(parsed?.options)
        ? Array.from(new Set(parsed.options.filter((o: unknown) => typeof o === 'string' && o.trim()).map((o: string) => clip(o.trim(), 60)))).slice(0, 4) as string[]
        : [];
      return { actions, errors, explain: clip(parsed?.explain, 400), ask, options, gatedMsgs, preview };
    };

    let parsed = await callModel().catch(() => null);
    let planned = parsed ? await runPlan(parsed) : { actions: [], errors: ['no plan'], explain: '', ask: '', options: [] as string[], gatedMsgs: [], preview: false };
    // One "find another way" retry when nothing valid came back.
    if (!planned.actions.length && !planned.ask && planned.errors.length) {
      parsed = await callModel(planned.errors.slice(0, 4).join('; ')).catch(() => null);
      if (parsed) planned = await runPlan(parsed);
    }

    const allActions = guardActions([...preActions, ...planned.actions]);
    const explain = [explains.join(' '), planned.explain].filter(Boolean).join(' ').trim();
    const warnings = factualWarnings(mergePatches(allActions), profile).map((w) => w.message);
    const gated = Array.from(new Set(planned.gatedMsgs));

    if (!allActions.length && !planned.ask) {
      // Nothing to do: give a helpful nudge rather than a dead end.
      const h = helpFor(message);
      const text = gated.length ? gated.join(' ') : h.text;
      const actions: AgentAction[] = [{ kind: 'message', tool: 'help', text, label: '' }];
      if (h.to && !gated.length) actions.push({ kind: 'navigate', tool: 'help', to: h.to, label: '' });
      return out({ actions, ask: '', explain: '', warnings: [], summary: '', path: 'help' });
    }

    await logStep(userId, planned.actions.length ? 'plan' : prePath || 'plan', allActions.length, modelLog);
    return out({
      actions: allActions,
      ask: planned.ask,
      options: planned.ask ? planned.options : [],
      explain: [explain, ...gated].filter(Boolean).join(' '),
      warnings,
      summary: explain,
      path: prePath || 'plan',
      preview: planned.preview === true,
    });
  }
}

/** Merge all patch actions into one object (for factual warnings). */
function mergePatches(actions: AgentAction[]): Record<string, any> {
  const out: Record<string, any> = {};
  for (const a of actions) if (a.kind === 'patch') Object.assign(out, a.patch);
  return out;
}

function snapshotFor(current: Record<string, any>): string {
  const fields = ['heroTitle', 'heroSubtitle', 'aboutContent', 'servicesContent', 'ctaLabel', 'tone', 'enabledSections', 'primaryColor', 'fontPairing', 'bookingType', 'bookingUrl', 'bookingEmbedUrl', 'stickyBooking', 'seoTitle', 'seoDescription', 'contactEmail', 'contactPhone', 'faqItems', 'sectionVariants', 'sectionStyles', 'videoBlocks', 'imageMeta', 'heroImageUrl'];
  return fields.map((f) => {
    const v = current[f];
    const display = v == null || v === '' ? '(empty)'
      : Array.isArray(v) && v.every((x) => typeof x === 'string') ? v.join(', ')
      : typeof v === 'object' ? JSON.stringify(v).slice(0, 1500)
      : String(v);
    return `- ${f}: ${display}`;
  }).join('\n');
}

async function logStep(userId: string, path: string, count: number, models: ModelLog[] = []) {
  try {
    const latencyMs = models.reduce((a, m) => a + m.latencyMs, 0);
    const tokens = models.reduce((a, m) => a + (m.tokens || 0), 0);
    await prisma.userEvent.create({ data: { userId, eventType: 'feature_use', eventName: 'website_agent_step', metadata: JSON.stringify({ path, actions: count, model: models.map((m) => m.model).join('+') || null, latencyMs, tokens: tokens || null, calls: models.length }), page: '/website-builder' } });
  } catch { /* best effort */ }
}
