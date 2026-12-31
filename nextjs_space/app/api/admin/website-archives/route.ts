export const dynamic = 'force-dynamic';
export const maxDuration = 60;

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { deleteCopy, removePhotos, restoreWebsite } from '@/lib/website-archive';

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
    // Not `settings`: that is the whole website with all its versions, for every row.
    select: { id: true, label: true, slug: true, wasPublished: true, archivedAt: true, restoredAt: true, restoredBy: true, servicePages: true, user: { select: { email: true, firstName: true, lastName: true, name: true } } },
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

// Restores an archived website: everything in the copy, live or as an offline draft, as it was.
// When the member has a website now, the answer is 409 and nothing changes, unless `confirm` is true.
// Then that website is copied first. The archive is kept and marked restored (so it can be re-restored).
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  try {
    const body = await request.json().catch(() => ({}));
    const id = typeof body?.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ error: 'Missing archive id.' }, { status: 400 });

    const result = await restoreWebsite(id, auth.admin.email, body.confirm === true);
    if (result.ok) return NextResponse.json({ ok: true, slug: result.slug, addressChanged: result.addressChanged, ...(result.domainLeftOut ? { domainLeftOut: true } : {}) });
    if (result.code === 'gone') return NextResponse.json({ error: 'Archive not found.' }, { status: 404 });
    return NextResponse.json({ error: 'This member has a website now, so nothing was restored. If you confirm, this copy takes its place, and a safety copy of the website they have now is kept.', needsConfirm: true }, { status: 409 });
  } catch (error) {
    console.error('Restore website error:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not restore this website. Please try again.' }, { status: 500 });
  }
}

// Deletes one copy for good, when the member asks for it. Photos that nothing else uses go too.
export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  try {
    const body = await request.json().catch(() => ({}));
    const id = typeof body?.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ error: 'Missing archive id.' }, { status: 400 });

    const owner = await prisma.archivedWebsite.findUnique({ where: { id }, select: { userId: true } });
    if (!owner || !(await deleteCopy(id))) return NextResponse.json({ error: 'Archive not found.' }, { status: 404 });
    // The copy is gone. A photo that could not be deleted now is tried again by the daily job.
    const photos = await removePhotos(owner.userId).catch(() => ({ removed: 0, failed: 1 }));
    return NextResponse.json({ ok: true, photosRemoved: photos.removed, photosFailed: photos.failed });
  } catch (error) {
    console.error('Delete website copy error:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not delete this copy. Please try again.' }, { status: 500 });
  }
}
