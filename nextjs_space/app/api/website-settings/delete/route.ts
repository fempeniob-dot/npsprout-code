export const dynamic = 'force-dynamic';
export const maxDuration = 60;

import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { deleteWebsite, type DeleteResult } from '@/lib/website-archive';

const FAILED: Record<Extract<DeleteResult, { ok: false }>['code'], [status: number, error: string]> = {
  nothing: [409, 'There is no website to delete yet.'],
  no_copy: [500, 'Your website was not deleted, because we could not make a safety copy. Nothing has changed. Try again.'],
  failed: [500, 'Your website was not deleted. Nothing has changed. Try again.'],
  unknown: [500, 'We could not tell if your website was deleted. Open this page again to check.'],
};
const no = (status: number, error: string) => NextResponse.json({ error }, { status });

// Deletes the signed-in user's current website, in both formats, after they type DELETE to confirm.
// Everything is copied into ArchivedWebsite first, in the same step, so an admin can restore it for 90 days.
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return no(401, 'Unauthorized');
    if (session.user.impersonation) return no(403, 'Only the member can do this.');
    if (freeUserPreviewActive(session)) return no(409, "Changes can't be made while previewing an account.");
    const body = await request.json().catch(() => null);
    if (body?.confirm !== 'DELETE') return no(400, 'Type DELETE to confirm removing your website.');
    // Whose website it is comes from the sign-in only.
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) return no(401, 'Unauthorized');

    const result = await deleteWebsite(user.id, randomUUID());
    return result.ok ? NextResponse.json({ ok: true, archivedLabel: result.label }) : no(...FAILED[result.code]);
  } catch (error) {
    // Only the sign-in was looked at so far: `deleteWebsite` never throws.
    console.error('Delete website error:', error instanceof Error ? error.message : error);
    return no(...FAILED.failed);
  }
}
