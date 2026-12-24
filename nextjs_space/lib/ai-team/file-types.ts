export const CHAT_FILE_LIMIT = 25 * 1024 * 1024;
export const CHAT_FILE_TYPES: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv', txt: 'text/plain', md: 'text/markdown', json: 'application/json',
};
export const CHAT_FILE_ACCEPT = Object.keys(CHAT_FILE_TYPES).map(x => `.${x}`).join(',');
export type ChatFileView = { id: string; name: string; contentType: string; size: number; source: string; previewUrl?: string; downloadUrl: string };
export function fileType(name: string) { return CHAT_FILE_TYPES[name.split('.').pop()?.toLowerCase() || '']; }
export function validateFile(name: string, size: number) {
  if (!fileType(name)) throw new Error('Choose PDF, DOCX, XLSX, CSV, TXT, Markdown, JSON, PNG, JPEG, WebP or GIF.');
  if (!Number.isInteger(size) || size < 1 || size > CHAT_FILE_LIMIT) throw new Error('Each attachment must be between 1 byte and 25 MB.');
}
export function attachmentLink(raw: string): string {
  const value = raw.trim();
  const src = value.startsWith('<') ? value.match(/<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i)?.[1] : value;
  if (!src) throw new Error('Paste an HTTPS link or an iframe embed containing an HTTPS src. Scripts are not accepted.');
  let url: URL; try { url = new URL(src.replace(/&amp;/g, '&')); } catch { throw new Error('Enter a valid HTTPS link.'); }
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Use an HTTPS link without credentials.');
  return url.toString();
}
