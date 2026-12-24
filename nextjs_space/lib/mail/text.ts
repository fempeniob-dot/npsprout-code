/** The pen provider rejects typographic punctuation. Preserve words and accents. */
export function normalizeMailText(text: string): string {
  return text.replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"').replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/ /g, ' ');
}
