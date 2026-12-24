/** Format registry names for a personal, credential-aware greeting. */
export function cardSalutation(rawName: string): string {
  const [namePart, ...creds] = rawName.split(',').map(s => s.trim()).filter(Boolean);
  if (!namePart) return rawName;
  const credText = creds.join(' ').toUpperCase().replace(/\./g, '');
  const isDoctor = /^DR\b/i.test(namePart) || /\b(MD|DO|ND|PHD|PSYD|DNP|DC|DPM|EDD)\b/.test(credText);
  const tc = (w: string) => w.toLowerCase().replace(/(^|[-'])([a-z])/g, (_m, p: string, c: string) => p + c.toUpperCase());
  const words = namePart.replace(/^dr\.?\s+/i, '').split(/\s+/).filter(Boolean);
  const cased = /[a-z]/.test(namePart) ? words : words.map(tc);
  return isDoctor && cased.length ? `Dr. ${cased[cased.length - 1]}` : cased.join(' ');
}
