// Code-side checks that run before any reviewer call (Blog Best: cheap failures
// never spend a model call). Hard issues trigger a repair round directly.
import { ALLOWED_CITATION_DOMAINS, WORD_RANGE, type EngineMode, type MechanicalIssue } from './types';
import { slopHits } from './scrub';

export const CRISIS_TOPIC = /\b(suicid\w*|self[- ]harm|kill (?:myself|themselves|himself|herself)|overdose|crisis|end (?:my|their) life)\b/i;
const PATIENT_STORY = /\b(one of my patients|a patient of mine|my patient,? [A-Z][a-z]+|she told me|he told me|[A-Z][a-z]+ \(not (?:her|his|their) real name\))/i;

export const countWords = (text: string) => (text.replace(/[#*_>`|\-]+/g, ' ').match(/[A-Za-z0-9'\u2019]+/g) || []).length;
export const linkDomains = (text: string) => [...text.matchAll(/https?:\/\/([^\s/)\]>"']+)/g)].map(m => m[1].toLowerCase().replace(/^www\./, ''));
export const allowedDomain = (host: string) => ALLOWED_CITATION_DOMAINS.some(d => host === d || host.endsWith('.' + d));

export function headingLevels(markdown: string) {
  const levels: number[] = [];
  let inFence = false;
  for (const line of markdown.split('\n')) {
    if (/^(```|~~~)/.test(line.trimStart())) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = /^(#{1,6})\s+\S/.exec(line);
    if (m) levels.push(m[1].length);
  }
  return levels;
}

export function keyPointsBullets(markdown: string): number | null {
  const m = /(^|\n)\s*(?:#{1,6}\s*)?\**\s*key (?:points|takeaways)\**:?\s*\n([\s\S]*?)(?=\n\s*\n(?!\s*[-*+•]|\s*\d+\.)|\n#{1,6}\s|$)/i.exec(markdown);
  if (!m) return null;
  return (m[2].match(/^\s*(?:[-*+•]|\d+\.)\s+\S/gm) || []).length;
}

export function mechanicalChecks(text: string, opts: { mode: EngineMode; topic: string; targetWords?: number; maxChars?: number; evidenceUrls?: string[]; sourceText?: string; requireDisclaimer?: boolean }): MechanicalIssue[] {
  const issues: MechanicalIssue[] = [];
  const words = countWords(text);
  if (opts.mode === 'pt_blog') {
    const [min, max] = WORD_RANGE.pt_blog;
    if (words < min || words > max) issues.push({ code: 'P0-6', hard: true, message: `Word count ${words} is outside ${min}-${max}.` });
    const levels = headingLevels(text);
    if (!levels.length || levels[0] !== 1 || !/^#\s+\S/m.test(text.trimStart().split('\n')[0] || '')) issues.push({ code: 'P0-6', hard: true, message: 'The post must start with a single H1 headline.' });
    for (let i = 1; i < levels.length; i++) if (levels[i] > levels[i - 1] + 1) { issues.push({ code: 'P0-6', hard: true, message: `Skipped heading level (H${levels[i - 1]} to H${levels[i]}).` }); break; }
    if (levels.filter(l => l === 1).length > 1) issues.push({ code: 'P0-6', hard: true, message: 'Only one H1 is allowed.' });
    const bullets = keyPointsBullets(text);
    if (bullets === null) issues.push({ code: 'P0-6', hard: true, message: 'Missing the Key Points box (exactly 3 full-sentence bullets before the intro).' });
    else if (bullets !== 3) issues.push({ code: 'P0-6', hard: true, message: `Key Points has ${bullets} bullets; exactly 3 are required.` });
    if (!/^##\s+when to (?:get|seek) help/im.test(text)) issues.push({ code: 'structure', hard: false, message: 'Add an H2 "When to get help" section with warning signs.' });
  }
  if (opts.mode === 'repurpose' && opts.targetWords) {
    const lo = Math.round(opts.targetWords * 0.8), hi = Math.round(opts.targetWords * 1.2);
    if (words < lo || words > hi) issues.push({ code: 'P0-6', hard: true, message: `Word count ${words} is outside the ${lo}-${hi} target.` });
    if (opts.requireDisclaimer !== false && !/not medical advice/i.test(text)) issues.push({ code: 'P0-7', hard: true, message: 'Missing the closing disclaimer "This post is educational and is not medical advice or a substitute for care from your own clinician."' });
    if (!/adapted from/i.test(text)) issues.push({ code: 'P0-7', hard: true, message: 'Missing the credit line to the original article ("Adapted from my article ...").' });
  }
  if (opts.mode === 'short_form' && opts.maxChars && text.length > opts.maxChars) issues.push({ code: 'P0-6', hard: true, message: `Length ${text.length} exceeds the ${opts.maxChars} character limit.` });
  const sourceDomains = new Set(linkDomains(opts.sourceText || ''));
  for (const host of new Set(linkDomains(text))) {
    if (!allowedDomain(host) && !sourceDomains.has(host)) issues.push({ code: 'P0-1', hard: true, message: `Link to ${host} is not an allowed citation domain (cdc.gov, nih.gov, nimh.nih.gov, pubmed.ncbi.nlm.nih.gov). Remove it.` });
  }
  if (opts.evidenceUrls) {
    const allowedUrls = new Set([...opts.evidenceUrls, ...(opts.sourceText?.match(/https?:\/\/\S+/g) || [])].map(u => u.replace(/[.,)\]]+$/, '')));
    for (const url of new Set((text.match(/https?:\/\/[^\s)\]>"']+/g) || []).map(u => u.replace(/[.,)\]]+$/, '')))) {
      if (!allowedUrls.has(url) && allowedDomain(linkDomains(url)[0] || '')) issues.push({ code: 'P0-1', hard: true, message: `URL ${url} is not in the brief's evidence list or the source article. Cite only supplied URLs.` });
    }
  }
  if (CRISIS_TOPIC.test(opts.topic + '\n' + text) && !/\b988\b/.test(text)) issues.push({ code: 'P0-5', hard: true, message: 'Crisis-related content must include the US 988 Suicide & Crisis Lifeline.' });
  if (PATIENT_STORY.test(text)) issues.push({ code: 'P0-3', hard: true, message: 'Remove anything that reads like a patient story, quote or identifiable case.' });
  if (/\b(cure|guarantee[sd]?|get off (?:your )?meds)\b/i.test(text)) issues.push({ code: 'P0-4', hard: true, message: 'Remove outcome promises (cure, guarantee, get off meds).' });
  if (/medically reviewed by|clinically reviewed by/i.test(text)) issues.push({ code: 'P0-8', hard: true, message: 'Remove the "reviewed by" byline; approval is recorded by the application.' });
  const slop = slopHits(text);
  if (slop.length) issues.push({ code: 'slop', hard: false, message: `Slop phrases found: ${slop.join(', ')}.` });
  const longSentences = (text.replace(/^#.*$/gm, '').match(/[^.!?\n]+[.!?]/g) || []).filter(s => countWords(s) > 28).length;
  if (longSentences > 3) issues.push({ code: 'readability', hard: false, message: `${longSentences} sentences are longer than 28 words; keep sentences under 20 words.` });
  return issues;
}

export const hardIssues = (issues: MechanicalIssue[]) => issues.filter(i => i.hard);
