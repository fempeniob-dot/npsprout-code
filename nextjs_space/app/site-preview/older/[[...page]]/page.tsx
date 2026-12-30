import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { auth } from '@/auth';
import { PublicSiteView } from '@/components/public-site-view';
import { ServicePageView } from '@/components/service-page-view';
import { SiteRenderer, findPage } from '@/components/site/site-renderer';
import { prisma } from '@/lib/db';
import { getPublicPracticeEmail } from '@/lib/np-inbox/mailbox';
import { sanitizeBuilderHtml } from '@/lib/sprout-builder-html';
import { visiblePages } from '@/lib/website-architecture';
import { websitePlanAllows } from '@/lib/website-plan';
import { isOlder, loadOlder, olderSource } from '@/lib/website-workspace/older';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Your older website', robots: { index: false, follow: false } };

/**
 * An older website that was never live, drawn as visitors would have seen it, so that it can be copied.
 * Only for the signed-in owner: it always shows the reader's own website, and there is no address for another one.
 */
export default async function OlderDraftPage({ params }: { params: Promise<{ page?: string[] }> }) {
  const userId = (await auth())?.user?.id;
  if (!userId) return notFound();
  const path = (await params).page ?? [], pageSlug = path[0] ?? '';
  const row = path.length > 1 ? null : await loadOlder(prisma, userId);
  if (!row || !isOlder(row)) return notFound();
  const source = olderSource(row);
  // A live one is copied from its own public address.
  if (source.live) return notFound();
  if (source.kind === 'html') return pageSlug ? notFound() : <main dangerouslySetInnerHTML={{ __html: sanitizeBuilderHtml(source.html) }} />;

  const email = await getPublicPracticeEmail(userId), hideBuiltWith = Boolean(row.hideBuiltWith) && websitePlanAllows(row.user?.plan, 'remove-badge');
  if (source.kind === 'premium') {
    const { doc } = source;
    if (!findPage(doc, pageSlug) && pageSlug) return notFound();
    if (email) doc.meta.email = email;
    return <SiteRenderer doc={doc} slug={row.slug} pageSlug={pageSlug} trackingToken={null} hideBuiltWith={hideBuiltWith} />;
  }
  const { content, architecture, services } = source;
  const settings = JSON.parse(JSON.stringify({ ...content, siteArchitecture: architecture, hideBuiltWith, ...(email ? { contactEmail: email } : {}) }));
  if (!pageSlug || (architecture && visiblePages(architecture).some(page => page.slug === pageSlug && page.kind !== 'home'))) return <PublicSiteView settings={settings} pageSlug={pageSlug} trackingToken={null} />;
  const page = services.find(service => service.slug === pageSlug);
  return page ? <ServicePageView page={JSON.parse(JSON.stringify(page))} settings={settings} trackingToken={null} /> : notFound();
}
