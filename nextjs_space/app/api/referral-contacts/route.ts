export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { validMailLocation } from '@/lib/mail/locations';
import { prisma } from '@/lib/db';
import { atLimit, getPlanLimits } from '@/lib/plan-limits';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { autoEnrichNewContacts } from '@/lib/enrichment/queue';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { contactHandoffState, normalizeFound, storeFoundContactDetails } from '@/lib/lead-search/found-contacts';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (freeUserPreviewActive(session)) return NextResponse.json([]);
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const contacts = await prisma.referralContact.findMany({
      where: { userId: user.id },
      include: { activities: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { createdAt: 'desc' },
    });

    // Hand-off state: every known email/phone option + latest email outcome, from one source of truth.
    let handoff: Awaited<ReturnType<typeof contactHandoffState>> = {};
    try { handoff = await contactHandoffState(contacts.map((c) => c.id)); } catch (e) { console.warn('contact handoff state failed', e); }
    return NextResponse.json((contacts ?? []).map((c) => ({ ...c, ...(handoff[c.id] ?? { emailOptions: [], phoneOptions: [], lastEmailedAt: null, lastEmailStatus: null, emailCount: 0 }) })));
  } catch (error) {
    console.error('Get contacts error:', error);
    return NextResponse.json({ error: 'Failed to load contacts' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json();
    // Validation and duplicate warnings apply ONLY to the new direct-mail entry.
    // Other contact creators retain their existing fields and behavior.
    if (body?.source === 'manual_mail') {
      const limits: Record<string, number> = { name: 160, practiceName: 200, address: 250, city: 120, state: 2, zipCode: 10 };
      for (const [field, max] of Object.entries(limits)) {
        const value = body[field];
        if (value != null && typeof value !== 'string') {
          return NextResponse.json({ error: 'Enter a valid recipient name and mailing address.' }, { status: 400 });
        }
        body[field] = (value ?? '').trim();
        if (body[field].length > max) {
          return NextResponse.json({ error: 'One of the recipient fields is too long. Please shorten it.' }, { status: 400 });
        }
      }
      body.state = body.state.toUpperCase();
      if (!body.name || !body.address || !validMailLocation(body)) {
        return NextResponse.json({ error: 'Enter a recipient name, street address, city, state and valid ZIP code.' }, { status: 400 });
      }
      // Scope to this member's indexed contact set; never query or write the shared pool.
      // Check before the limit so an existing contact can still be reused at the cap.
      const candidates = await prisma.referralContact.findMany({
        where: { userId: user.id, isSample: false, zipCode: { startsWith: body.zipCode.slice(0, 5) } },
        select: { id: true, name: true, practiceName: true, address: true, city: true, state: true, zipCode: true, addressStatus: true },
      });
      const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
      const duplicates = candidates.filter(c => nameKey(c.name) === nameKey(body.name));
      if (duplicates.length) {
        return NextResponse.json({ error: 'A contact with this name and ZIP already exists. Use the saved contact below, or edit the details.', duplicates }, { status: 409 });
      }
    }

    // Idempotent Add from the lead search: the same provider (NPI or Google place) is reused, never duplicated.
    const npiKey = typeof body?.npi === 'string' && body.npi.trim() ? body.npi.trim() : null;
    const placeKey = typeof body?.placeId === 'string' && body.placeId.trim() ? body.placeId.trim() : null;
    if (npiKey || placeKey) {
      const existing = await prisma.referralContact.findFirst({
        where: { userId: user.id, isSample: false, OR: [...(npiKey ? [{ npi: npiKey }] : []), ...(placeKey ? [{ placeId: placeKey }] : [])] },
        orderBy: { createdAt: 'asc' },
      });
      if (existing) {
        let patch: Record<string, unknown> = {};
        if (body?.foundEmails || body?.foundPhones) {
          try {
            const found = normalizeFound({ emails: body.foundEmails, phones: body.foundPhones });
            const primary = await storeFoundContactDetails(user.id, existing.id, found, { email: existing.email, phone: existing.phone }, { names: [existing.name, existing.practiceName ?? '', body?.practiceName ?? ''] });
            if (primary.email !== existing.email || primary.phone !== existing.phone) {
              await prisma.referralContact.update({ where: { id: existing.id }, data: { email: primary.email, phone: primary.phone } });
              existing.email = primary.email; existing.phone = primary.phone;
            }
          } catch (e) { console.warn('store found contact details failed', e); }
        }
        const state = await contactHandoffState([existing.id]);
        patch = { ...(state[existing.id] ?? {}) };
        return NextResponse.json({ ...existing, ...patch, alreadyInPipeline: true }, { status: 200 });
      }
    }

    // Plan contact limit (lib/plan-limits.ts)
    const contactCount = await prisma.referralContact.count({ where: { userId: user.id } });
    if (atLimit(user.plan, 'contacts', contactCount)) {
      return NextResponse.json({ error: `You've reached the ${getPlanLimits(user.plan).contacts}-contact limit on the ${user.plan} plan. Upgrade for more.` }, { status: 403 });
    }

    const contact = await prisma.referralContact.create({
      data: {
        userId: user.id,
        name: body?.name ?? 'Unknown',
        email: body?.email ?? null,
        phone: body?.phone ?? null,
        practiceName: body?.practiceName ?? null,
        practiceType: body?.practiceType ?? null,
        specialty: body?.specialty ?? null,
        address: body?.address ?? null,
        city: body?.city ?? null,
        state: body?.state ?? null,
        zipCode: body?.zipCode ?? null,
        website: body?.website ?? null,
        placeId: body?.placeId ?? null,
        npi: typeof body?.npi === 'string' && body.npi.trim() ? body.npi.trim() : null,
        fitScore: Number.isFinite(Number(body?.fitScore)) ? Math.round(Number(body.fitScore)) : null,
        rating: body?.rating ?? null,
        reviewCount: body?.reviewCount ?? null,
        stage: 'to_contact',
        source: body?.source ?? 'manual',
        notes: body?.notes ?? null,
      },
    });

    // Keep every email/phone the lead search found (with its rating) and pick the best as primary.
    let handoffPatch: Record<string, unknown> = {};
    if (body?.foundEmails || body?.foundPhones) {
      try {
        const found = normalizeFound({ emails: body.foundEmails, phones: body.foundPhones });
        const primary = await storeFoundContactDetails(user.id, contact.id, found, { email: contact.email, phone: contact.phone }, { names: [contact.name, contact.practiceName ?? ''] });
        if (primary.email !== contact.email || primary.phone !== contact.phone) {
          await prisma.referralContact.update({ where: { id: contact.id }, data: { email: primary.email, phone: primary.phone } });
          contact.email = primary.email; contact.phone = primary.phone;
        }
        const state = await contactHandoffState([contact.id]);
        handoffPatch = { ...(state[contact.id] ?? {}) };
      } catch (e) { console.warn('store found contact details failed', e); }
    }

    await recordEvent(user.id, ACTIVATION_EVENTS.REFERRAL_CONTACT_ADDED, { contactId: contact.id, source: contact.source });
    // Queue a contact-details search (never throws; respects settings + daily allowance).
    // Opt-in only: existing callers still enqueue enrichment as before.
    if (body?.skipEnrich !== true) await autoEnrichNewContacts(user.id, [contact.id]);

    // Track milestones
    try {
      await prisma.userMilestone.upsert({
        where: { userId_milestone: { userId: user.id, milestone: 'first_referral_added' } },
        create: { userId: user.id, milestone: 'first_referral_added' },
        update: {},
      });
      const totalContacts = await prisma.referralContact.count({ where: { userId: user.id } });
      if (totalContacts >= 5) {
        await prisma.userMilestone.upsert({
          where: { userId_milestone: { userId: user.id, milestone: 'referrals_5' } },
          create: { userId: user.id, milestone: 'referrals_5' },
          update: {},
        });
      }
    } catch {}

    return NextResponse.json({ ...contact, ...handoffPatch }, { status: 201 });
  } catch (error) {
    console.error('Create contact error:', error);
    return NextResponse.json({ error: 'Failed to create contact' }, { status: 500 });
  }
}
