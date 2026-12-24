// Port of Blog Best scripts/scrub_content.py (adapted from SEO Machine's
// content_scrubber.py, MIT, Castos). Prose only: fenced code, inline code,
// link targets, bare URLs, HTML tags/comments and [TBD: ...] placeholders are
// never changed. Idempotent.
import type { ScrubStats } from './types';

const EXTRA_INVISIBLE = new Set(['\u00ad', '\u180e', '\u2028', '\u2029', '\u3000']);
// Unicode format-control characters (category Cf) plus a few extras.
const INVISIBLE = /[\p{Cf}]/u;

// (pattern, replacement). null replacement = verb normalisation (leverage/utilize -> use).
export const AI_PHRASES: Array<[RegExp, string | null]> = [
  [/\b[Ii]t(?:'s|\u2019s| is) (?:important|worth|crucial|essential) to (?:note|mention|highlight|understand|remember|recognize|emphasize) that /g, ''],
  [/\b[Ii]n today'?s (?:fast-paced|digital|modern|ever-changing|rapidly evolving|dynamic) (?:landscape|world|era|age|environment),? ?/g, ''],
  [/\b[Ii]t(?:'s|\u2019s| is) worth mentioning (?:that )?/g, ''],
  [/\b[Ii]t bears mentioning (?:that )?/g, ''],
  [/\b[Aa]t the end of the day,? ?/g, ''],
  [/\b[Ww]ithout further ado,? ?/g, ''],
  [/^[Ii]n conclusion,? ?/gm, ''],
  [/\b([Dd])elve(?:s|d)? (?:into|deeper into)\b/g, '$1ig into'],
  [/\b([Dd])ive(?:s|d)? deep into\b/g, '$1ig into'],
  [/\b([Tt])his comprehensive (?:guide|overview|article|resource)\b/g, '$1his guide'],
  [/\b([Ll])everag(e|es|ed|ing)\b/g, null],
  [/\b([Uu])tiliz(e|es|ed|ing)\b/g, null],
];

// Trigger phrases that are reported (not auto-rewritten) because a rewrite
// needs the surrounding sentence. From agents/blog-reviewer.md + ai-slop-detection.md.
export const SLOP_PHRASES = [
  'in today\'s digital landscape', 'ever-evolving', 'it\'s important to note', 'it is worth mentioning', 'dive into', 'deep dive', 'delve',
  'game-changer', 'game changer', 'revolutionize', 'transformative', 'cutting-edge', 'state-of-the-art', 'robust', 'harness the power',
  'unlock the potential', 'seamlessly', 'seamless integration', 'tapestry', 'multifaceted', 'comprehensive guide', 'furthermore', 'moreover',
  'crucial', 'foster', 'in conclusion', 'at the end of the day', 'without further ado', 'navigate the', 'navigating the',
];

const FENCE = /^(```|~~~)/;
const PROTECT = /`[^`]*`|\]\([^)]*\)|<!--[\s\S]*?-->|<[^>\n]+>|https?:\/\/\S+|\[[A-Z-]+:[^\]]*\]/g;
const AUX = /\b(is|are|was|were|has|have|had|do|does|did|can|could|will|would|should|may|might)\b/i;

function stripInvisible(text: string): [string, number] {
  let removed = 0; let out = '';
  for (const ch of text) {
    if (EXTRA_INVISIBLE.has(ch) || INVISIBLE.test(ch)) { removed++; continue; }
    out += ch;
  }
  return [out, removed];
}

function emdashReplacement(before: string, after: string) {
  const b = before.trimEnd(); const a = after.trimStart();
  if (!a || '.!?,;:'.includes(a[0])) return '';
  if (AUX.test(b.slice(-30)) && AUX.test(a.slice(0, 30))) return /[A-Z]/.test(a[0]) ? '. ' : '; ';
  return ', ';
}

function fixEmdashes(seg: string): [string, number] {
  let count = 0;
  const out = seg.replace(/\s*\u2014\s*/g, (_m, offset: number) => { count++; return emdashReplacement(seg.slice(0, offset), seg.slice(offset + _m.length)); });
  return [out, count];
}

function fixPhrases(seg: string): [string, number] {
  let count = 0;
  for (const [pattern, replacement] of AI_PHRASES) {
    seg = seg.replace(pattern, (...m: string[]) => {
      count++;
      if (replacement === null) {
        const first = m[1]; const ending = m[2];
        const forms: Record<string, string> = { e: 'use', es: 'uses', ed: 'used', ing: 'using' };
        const w = forms[ending] || 'use';
        return (/[A-Z]/.test(first) ? w[0].toUpperCase() : w[0]) + w.slice(1);
      }
      return replacement.replace(/\$1/g, m[1] ?? '');
    });
  }
  return [seg, count];
}

function recapitalize(line: string) {
  line = line.replace(/^(\s*(?:[-*+]\s+|\d+\.\s+|>\s*|#{1,6}\s+)?(?:\*\*[^*]+\*\*\s*)?)([a-z])/, (_m, p, c) => p + c.toUpperCase());
  return line.replace(/([.!?]\s+)([a-z])/g, (_m, p, c) => p + c.toUpperCase());
}

function scrubProseLine(line: string, keepEmdash: boolean, stats: ScrubStats) {
  // Split into protected and unprotected spans; only scrub the latter.
  const parts: string[] = []; let last = 0; let changed = false;
  const work = (seg: string) => {
    let [s, n] = keepEmdash ? [seg, 0] : fixEmdashes(seg); stats.emdashesReplaced += n;
    const [s2, n2] = fixPhrases(s); stats.aiPhrasesReplaced += n2; s = s2;
    if (n || n2) changed = true;
    return s;
  };
  for (const m of line.matchAll(PROTECT)) {
    parts.push(work(line.slice(last, m.index))); parts.push(m[0]); last = (m.index ?? 0) + m[0].length;
  }
  parts.push(work(line.slice(last)));
  const out = parts.join('');
  return changed ? recapitalize(out) : out;
}

export function scrubContent(text: string, opts: { keepEmdash?: boolean } = {}): { text: string; stats: ScrubStats } {
  const stats: ScrubStats = { invisibleRemoved: 0, emdashesReplaced: 0, aiPhrasesReplaced: 0 };
  const [clean, removed] = stripInvisible(text); stats.invisibleRemoved = removed;
  const out: string[] = []; let inFence = false;
  for (const line of clean.split('\n')) {
    if (FENCE.test(line.trimStart())) { inFence = !inFence; out.push(line); continue; }
    out.push(inFence ? line : scrubProseLine(line, !!opts.keepEmdash, stats));
  }
  return { text: out.join('\n'), stats };
}

// Reported slop hits in prose (links/code excluded). Returns distinct phrases found.
export function slopHits(text: string): string[] {
  const prose = text.replace(PROTECT, ' ').toLowerCase().replace(/\u2019/g, "'");
  const hits = new Set<string>();
  for (const phrase of SLOP_PHRASES) if (prose.includes(phrase)) hits.add(phrase);
  if (/\u2014/.test(prose)) hits.add('em dash');
  return [...hits];
}
