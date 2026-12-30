import { prisma } from '@/lib/db';
import { validateDocument } from '@/lib/visual-builder/render';

/** Agents share the owner's visual-builder document; never the legacy scalar editor. */
export async function agentWebsite(userId: string) {
  const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true, slug: true } });
  if (!website) return null;
  const visual = await prisma.visualWebsite.findFirst({ where: { id: website.id, userId }, select: { draft: true, revision: true, publishedRevision: true } });
  return {
    id: website.id, slug: website.slug,
    editorUrl: '/my-website',
    publicPath: `/practice/${website.slug}`,
    revision: visual?.revision ?? 0,
    publishedRevision: visual?.publishedRevision ?? null,
    document: visual ? validateDocument(visual.draft) : null,
  };
}

/** The version visitors see right now, or null while the site was never put online. */
export async function publishedWebsite(userId: string) {
  const visual = await prisma.visualWebsite.findFirst({ where: { userId }, select: { published: true, publishedRevision: true, publishedVersionId: true } });
  if (!visual?.published || !visual.publishedRevision) return null;
  return { document: validateDocument(visual.published), versionId: visual.publishedVersionId || String(visual.publishedRevision) };
}
