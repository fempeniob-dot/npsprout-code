import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { notFound, redirect } from 'next/navigation';
import { parseSiteDocument } from '@/lib/site/schema';
import { SiteRenderer, findPage } from '@/components/site/site-renderer';

export const dynamic = 'force-dynamic';

/**
 * Owner-only live preview of the v2 draft document. Rendered inside the
 * Premium Studio iframe; links resolve within /site-preview so unpublished
 * pages never 404.
 */
export default async function SitePreviewPage({ params }: { params: Promise<{ page?: string[] }> }) {
  const session = await auth();
  const userId = (session?.user as any)?.id as string | undefined;
  if (!userId) redirect('/');

  const { page } = await params;
  const pageSlug = page?.[0] ?? '';

  const settings = await prisma.websiteSettings.findUnique({ where: { userId }, select: { slug: true, siteDocument: true } });
  const doc = parseSiteDocument(settings?.siteDocument);
  if (!doc) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-neutral-50 p-8 text-center text-sm text-neutral-600">
        No premium draft yet. Generate one from the studio to see it here.
      </main>
    );
  }
  if (pageSlug && !findPage(doc, pageSlug)) return notFound();

  return <SiteRenderer doc={doc} slug={settings?.slug ?? 'preview'} pageSlug={pageSlug} preview basePathOverride="/site-preview" />;
}
