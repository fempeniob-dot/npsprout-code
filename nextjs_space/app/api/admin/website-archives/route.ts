export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { asJson, restorePayload } from '@/lib/website-archive';
import { freeAddress } from '@/lib/website-workspace/address';

// Lists archived (deleted) websites so an admin can restore them. Each archive
// is a full snapshot taken when a user deleted their site.
export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const rows = await prisma.archivedWebsite.findMany({
    orderBy: { archivedAt: 'desc' },
    take: 200,
    include: { user: { select: { email: true, firstName: true, lastName: true, name: true } } },
  });
  const items = rows
    .map(r => ({
      id: r.id,
      label: r.label,
      slug: r.slug,
      wasPublished: r.wasPublished,
      archivedAt: r.archivedAt.toISOString(),
      restoredAt: r.restoredAt ? r.restoredAt.toISOString() : null,
      restoredBy: r.restoredBy,
      ownerEmail: r.user?.email || '',
      ownerName: [r.user?.firstName, r.user?.lastName].filter(Boolean).join(' ') || r.user?.name || '',
      servicePageCount: Array.isArray(r.servicePages) ? (r.servicePages as any[]).length : 0,
    }))
    .filter(i => !q || i.label.toLowerCase().includes(q) || i.ownerEmail.toLowerCase().includes(q) || i.ownerName.toLowerCase().includes(q) || i.slug.toLowerCase().includes(q));
  return NextResponse.json({ items });
}

// Restores an archived website back into the owner's live WebsiteSettings.
// Replaces the owner's current draft/published site and service pages with the
// snapshot. The archive is kept and marked restored (so it can be re-restored).
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  try {
    const body = await request.json().catch(() => ({}));
    const id = String(body?.id || '');
    if (!id) return NextResponse.json({ error: 'Missing archive id.' }, { status: 400 });

    const archive = await prisma.archivedWebsite.findUnique({ where: { id } });
    if (!archive) return NextResponse.json({ error: 'Archive not found.' }, { status: 404 });

    const snapshot = (archive.settings || {}) as Record<string, any>;
    const data = restorePayload(snapshot);
    const servicePages = Array.isArray(archive.servicePages) ? (archive.servicePages as any[]) : [];

    const slug = await prisma.$transaction(async tx => {
      const existing = await tx.websiteSettings.findUnique({ where: { userId: archive.userId } });
      let settingsId: string, address: string;
      if (existing) {
        // Once a website from the new builder was live, only that one decides whether visitors can open it.
        const wasLive = await tx.visualWebsite.findFirst({ where: { id: existing.id, OR: [{ publishedAt: { not: null } }, { published: { not: Prisma.AnyNull } }] }, select: { id: true } });
        if (wasLive) { delete data.published; delete data.publishedAt; }
        await tx.websiteSettings.update({ where: { id: existing.id }, data });
        settingsId = existing.id; address = existing.slug;
        await tx.servicePage.deleteMany({ where: { websiteSettingsId: existing.id } });
      } else {
        // The old address, or the same with a number when another member has it or had it.
        address = await freeAddress(tx, archive.userId, archive.slug);
        const created = await tx.websiteSettings.create({ data: { userId: archive.userId, slug: address, ...data } });
        settingsId = created.id;
      }
      if (servicePages.length) {
        await tx.servicePage.createMany({
          data: servicePages.map(p => ({
            websiteSettingsId: settingsId,
            title: String(p.title || 'Service'),
            slug: String(p.slug || 'service'),
            heroHeadline: p.heroHeadline ?? null,
            content: p.content ?? null,
            seoTitle: p.seoTitle ?? null,
            seoDescription: p.seoDescription ?? null,
            sortOrder: Number.isFinite(p.sortOrder) ? p.sortOrder : 0,
            published: p.published !== false,
          })),
          skipDuplicates: true,
        });
      }
      await tx.archivedWebsite.update({ where: { id }, data: { restoredAt: new Date(), restoredBy: auth.admin.email } });
      return address;
    }, { maxWait: 5000, timeout: 15_000 });

    return NextResponse.json({ ok: true, slug, addressChanged: slug !== archive.slug });
  } catch (error) {
    console.error('Restore website error:', error);
    return NextResponse.json({ error: 'Could not restore this website. Please try again.' }, { status: 500 });
  }
}
