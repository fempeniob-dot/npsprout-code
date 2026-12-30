import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { agentWebsite, publishedWebsite } from '@/lib/ai-team/website-authority';
import { renderDocument } from '@/lib/visual-builder/render';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const json = query.get('format') === 'json';
  const failure = (message: string, status: number) => json
    ? NextResponse.json({ error: message }, { status, headers })
    : new NextResponse(message, { status, headers });
  const session = await auth();
  if (!session?.user?.id) return failure('Sign in to view your saved draft.', 401);
  // Read-only: do not use the builder GET, which may initialize revision history.
  const site = await agentWebsite(session.user.id);
  if (!site?.document || (query.has('websiteId') && query.get('websiteId') !== site.id)) return failure('The selected visual-builder draft is unavailable. No other website is being substituted.', 404);
  // view=live: exactly what visitors see. A site that was never put online falls back to its saved draft, and says so.
  if (json && query.get('view') === 'live') {
    const live = await publishedWebsite(session.user.id);
    const document = live?.document || site.document, pages = document.project.pages.filter(page => page.visible !== false);
    const page = pages.find(item => item.id === query.get('pageId')) || pages.find(item => item.id === document.homePage) || document.project.pages[0];
    const identity = { websiteId: site.id, pageId: page.id, live: !!live, stamp: live ? `live-${live.versionId}` : `draft-${site.revision}`, unpublished: !!live && JSON.stringify(live.document) !== JSON.stringify(site.document), publicPath: site.publicPath, editorUrl: site.editorUrl };
    if (query.get('since') === `${identity.stamp}:${page.id}`) return NextResponse.json({ ...identity, unchanged: true }, { headers });
    return NextResponse.json({ ...identity, pages: pages.map(({ id, name }) => ({ id, name })), html: renderDocument(document, page.id, site.slug, true) }, { headers });
  }
  const pageId = query.get('pageId') || site.document.homePage;
  if (!site.document.project.pages.some(page => page.id === pageId)) return failure('This page is not in the saved draft. Save it in the visual builder or choose another saved page.', 404);
  if (json) {
    const identity = { websiteId: site.id, revision: site.revision, pageId };
    if (query.get('since') === String(site.revision)) return NextResponse.json({ ...identity, unchanged: true }, { headers });
    return NextResponse.json({ ...identity, pages: site.document.project.pages.map(({ id, name }) => ({ id, name })), html: renderDocument(site.document, pageId, site.slug, true) }, { headers });
  }
  return new NextResponse(renderDocument(site.document, pageId, site.slug, true), {
    headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; img-src https: data: 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; media-src https: 'self'; frame-src https:; script-src 'none'; form-action 'none'; base-uri 'none'" },
  });
}
