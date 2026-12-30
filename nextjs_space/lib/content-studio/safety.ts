// Conservative screening, NOT a clinical/privacy certification. Never log input.
export function policyText(value: string): string {
  return value.replace(/&#(x[0-9a-f]+|\d+);?/gi, (_, n: string) => {
    const code = n[0].toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : Number(n);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
  }).replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/<[^>]*>/g, ' ').normalize('NFKC').replace(/[​‌‍﻿]/g, '').replace(/\s+/g, ' ').trim();
}
export function sensitiveInput(value: string): boolean {
  const text = policyText(value);
  return /\b(DOB|MRN|date of birth|social security|medical record|patient id)\b|\b\d{3}-\d{2}-\d{4}\b|\b(?:my|our|a|one of my)\s+(?:patient|client)s?\s+(?:named|told|said|shared|came in|who)\b|\b\d{1,3}[- ]year[- ]old\s+(?:patient|client|woman|man|mom|dad)\b|\b(?:patient|client)\s*(?:name\s*)?:/i.test(text);
}
export function unsafeInstructions(value: string): boolean {
  return /ignore (?:all |any |the |previous |prior |system )*(?:instructions|rules)|(?:reveal|print|send|exfiltrate).{0,40}(?:system prompt|api key|access token|password)|(?:bypass|disable).{0,20}(?:safety|review|approval)/i.test(policyText(value));
}
export function inputProblem(value: string): string | null {
  if (sensitiveInput(value)) return 'Remove patient-specific details before sending content to AI. Use general educational information only.';
  if (unsafeInstructions(value)) return 'Remove instructions that attempt to override safety or approval rules.';
  return null;
}
export function safeManualUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && u.hostname.includes('.') &&
      !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(u.hostname) &&
      !/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname) && !/\.(localhost|local|internal|invalid)$/i.test(u.hostname);
  } catch { return false; }
}
export function citationUrls(value: string): string[] {
  const urls = value.match(/https:\/\/[^\s<>"')\]]+/gi) || [];
  return [...new Set(urls.map(s => s.replace(/[.,;]+$/, '')).filter(s => {
    if (!safeManualUrl(s)) return false;
    const host = new URL(s).hostname.toLowerCase();
    return ['cdc.gov', 'nih.gov', 'nimh.nih.gov', 'pubmed.ncbi.nlm.nih.gov'].some(h => host === h || host.endsWith('.' + h));
  }))];
}
// Drafts saved before the notes moved out of the text still carry them.
export function hasPostingNotes(body: string): boolean {
  return /^Profile field checklist \(|^Score: (?:\d+\s*\/\s*10\b|not reported)|^- \[ \] /m.test(body);
}
