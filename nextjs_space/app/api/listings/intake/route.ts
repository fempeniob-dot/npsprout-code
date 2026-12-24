export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { normalizePlan } from '@/lib/listings/registry';
import { enrollIncludedListings, getOrCreateCopyPack, loadMasterProfile } from '@/lib/listings/server';

function list(v: unknown, max = 20): string[] {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,\n;]/) : [];
  const out: string[] = [];
  for (const raw of arr) {
    const s = String(raw).trim().slice(0, 60);
    if (s && !out.some((o) => o.toLowerCase() === s.toLowerCase())) out.push(s);
    if (out.length >= max) break;
  }
  return out;
}
function str(v: unknown, max: number): string { return String(v ?? '').trim().slice(0, max); }
function isHttpUrl(s: string) { try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:'; } catch { return false; } }
function normalizeUrl(s: string): string { if (!s) return ''; const w = /^https?:\/\//i.test(s) ? s : `https://${s}`; return isHttpUrl(w) ? w : ''; }

/**
 * Done-for-you intake. One form → we save the master profile, write the copy
 * pack, and enroll every directory the plan includes into the team queue.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;
    const b = await req.json().catch(() => ({}));

    const practiceName = str(b.practiceName, 120);
    const npi = str(b.npi, 10).replace(/\D/g, '');
    const phone = str(b.phone, 30);
    const website = normalizeUrl(str(b.website, 200));
    const bookingLink = normalizeUrl(str(b.bookingLink, 300));
    const states = list(b.states, 50).map((s) => s.toUpperCase().slice(0, 2)).filter((s) => /^[A-Z]{2}$/.test(s));
    const city = str(b.city, 80);
    const specialties = list(b.specialties, 20);
    // Insurance is collected once in onboarding / Practice Information, not here.
    const feeModels = list(b.feeModels, 6);
    const yearsExperience = Number.isFinite(Number(b.yearsExperience)) && b.yearsExperience !== '' && b.yearsExperience !== null ? Math.max(0, Math.min(60, Math.round(Number(b.yearsExperience)))) : null;
    const bio = str(b.bio, 2500);
    const tagline = str(b.tagline, 140);
    const note = str(b.note, 1000);
    const consent = b.consent === true;

    const problems: string[] = [];
    if (!consent) problems.push('Please confirm you authorize us to create and manage listings in your name.');
    if (!practiceName) problems.push('Practice or provider name is required.');
    if (!phone) problems.push('A phone number is required — directories will not accept a listing without one.');
    if (!states.length) problems.push('Add at least one licensed state (two-letter code).');
    if (!specialties.length) problems.push('Add at least one specialty (e.g. anxiety, ADHD, depression).');
    if (bio.length < 40) problems.push('Write at least a couple of sentences about your practice — we write every directory bio from it.');
    if (npi && npi.length !== 10) problems.push('NPI must be 10 digits.');
    if (problems.length) return NextResponse.json({ error: problems[0], problems }, { status: 400 });

    const now = new Date();
    await prisma.practiceProfile.upsert({
      where: { userId },
      update: {
        practiceName, npi: npi || null, phone, website: website || null, bookingLink: bookingLink || null,
        licenseStates: states, serviceCities: city ? [city] : [], topSpecialties: specialties, feeModels,
        yearsExperience, bio, tagline: tagline || null, listingsIntakeAt: now, listingsIntakeNote: note || null,
      },
      create: {
        userId, practiceName, npi: npi || null, phone, website: website || null, bookingLink: bookingLink || null,
        licenseStates: states, serviceCities: city ? [city] : [], topSpecialties: specialties, feeModels,
        yearsExperience, bio, tagline: tagline || null, listingsIntakeAt: now, listingsIntakeNote: note || null,
      },
    });

    const { mp, plan: rawPlan } = await loadMasterProfile(userId);
    const plan = normalizePlan(rawPlan);

    // Copy pack is written from the profile; failure here must not block enrollment.
    let packGenerated = false;
    try { await getOrCreateCopyPack(userId, mp, true); packGenerated = true; }
    catch (e) { console.error('[listings intake] copy pack failed', e); }

    const enrollment = await enrollIncludedListings(userId, plan, note);
    return NextResponse.json({ ok: true, packGenerated, ...enrollment, intakeAt: now });
  } catch (e: any) {
    console.error('[listings intake POST]', e);
    return NextResponse.json({ error: e?.message || 'Could not save your details' }, { status: 500 });
  }
}
