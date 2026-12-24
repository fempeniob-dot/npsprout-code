// Render-time defensive sanitizer. Ensures NO raw markdown or HTML tags ever
// reach a published page, even for legacy/stale content already stored in the DB.
// Mirrors the server-side cleanText() in the website-generate route, but is applied
// at render so historical published sites are fixed instantly (no re-publish needed).

function stripInline(s: string): string {
  return s
    .replace(/<[^>]*>/g, '')                 // strip any remaining HTML tag
    .replace(/\*\*(.*?)\*\*/g, '$1')          // **bold** -> bold
    .replace(/\*(.*?)\*/g, '$1')              // *italic* -> italic
    .replace(/^#{1,6}\s+/gm, '')              // heading markers
    .replace(/^\s*[-*+\u2022\u00b7\u25aa\u25cf]\s+/gm, '') // list bullets incl. • · ▪ ●
    .replace(/`{1,3}/g, '')                   // code ticks
    .replace(/\[(.*?)\]\((?:.*?)\)/g, '$1')    // markdown links -> text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&rsquo;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

// Clean a single-line/inline string (headline, service name, chip label, etc.).
export function cleanText(s: any): string {
  if (typeof s !== 'string') return '';
  return stripInline(s);
}

// Convert stored rich text into an array of clean paragraph strings.
// Handles <p>..</p>, <br>, <div>, <li> boundaries AND \n\n separators, so
// content like "<p>A</p><p>B</p>" splits into ["A", "B"] instead of "AB".
export function toParagraphs(s: any): string[] {
  if (typeof s !== 'string') return [];
  const withBreaks = s
    .replace(/<\/(p|div|li|h[1-6]|section|ul|ol)>/gi, '\n\n')
    .replace(/<br\s*\/?\s*>/gi, '\n');
  return withBreaks
    .split(/\n{2,}/)
    .map(stripInline)
    .filter(Boolean);
}

// Convert stored rich text (bullet list or paragraphs) into clean list-item strings.
export function toListItems(s: any): string[] {
  if (typeof s !== 'string') return [];
  const withBreaks = s
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?\s*>/gi, '\n');
  const lines = withBreaks
    .split(/\n+/)
    .map(stripInline)
    .filter(Boolean);
  // A single line like "Anxiety, ADHD, Depression, Med Management" is a list, not a paragraph.
  if (lines.length === 1 && lines[0].length < 400) {
    const parts = lines[0].split(/\s*[,;•|]\s*/).map(p => p.trim()).filter(Boolean);
    if (parts.length >= 3 && parts.every(p => p.length <= 60)) return parts.slice(0, 12);
  }
  return lines;
}
