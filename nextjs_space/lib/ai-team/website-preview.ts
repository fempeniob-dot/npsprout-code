export const WEBSITE_PREVIEW_HINT = 'np-website-preview-hint-v1';
export type WebsitePreviewHint = { type: typeof WEBSITE_PREVIEW_HINT; taskId: string; websiteId: string; pageId: string; sectionId: string; revision: number };
/** Only explicit visual-editor routes identify a website; never choose a sibling task's site. */
export function websiteIdFromPage(page?: string): string | undefined {
  if (!page) return;
  try { return new URL(page, 'https://app.invalid').pathname.match(/^\/website-builder\/([a-zA-Z0-9_-]+)\/stage\/?$/)?.[1]; } catch { return; }
}
export function validPreviewHint(value: unknown, taskId: string, websiteId?: string): value is WebsitePreviewHint {
  const v = value as WebsitePreviewHint | null;
  return !!v && v.type === WEBSITE_PREVIEW_HINT && v.taskId === taskId && (!websiteId || v.websiteId === websiteId)
    && typeof v.websiteId === 'string' && /^[a-zA-Z0-9_-]+$/.test(v.websiteId)
    && typeof v.pageId === 'string' && /^[\w-]+$/.test(v.pageId)
    && typeof v.sectionId === 'string' && v.sectionId.length <= 200
    && Number.isSafeInteger(v.revision) && v.revision >= 0;
}
