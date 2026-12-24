import { notFound, redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { sproutBuilderStageEnabled } from '@/lib/sprout-builder-stage';
import { sanitizeBuilderHtml } from '@/lib/sprout-builder-html';
import VisualBuilder from '@/components/WebsiteBuilder/VisualBuilder';

export const dynamic = 'force-dynamic';

async function getWebsiteHtml(id: string, email: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) notFound();
  const site = await prisma.websiteSettings.findUnique({
    where: { id, userId: user.id }, select: { builderHtml: true },
  });
  if (!site) notFound();
  return sanitizeBuilderHtml(site.builderHtml ?? '');
}

export default async function StageBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  if (!sproutBuilderStageEnabled(await headers())) notFound();
  const session = await auth();
  if (!session?.user?.email) redirect('/api/auth/signin');
  if (freeUserPreviewActive(session)) notFound();
  const { id } = await params;
  await getWebsiteHtml(id, session.user.email);
  return <VisualBuilder websiteId={id} />;
}

export const metadata = {
  title: 'Website Builder · NP Sprout (Stage)',
  robots: { index: false, follow: false },
};
