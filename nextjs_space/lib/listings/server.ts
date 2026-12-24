import { prisma } from '@/lib/db';
import { logListingEvents, type ListingEventInput } from '@/lib/listings/events';
import { PUBLISHERS, normalizePlan, canSelfServe, canRequestAssist, type Plan } from './registry';
import { buildPackPrompt, profileHash, sanitizePack, resolveFields, type CopyPack, type MasterProfile } from './copy-pack';
import { generatePublisherCopy, getSpec, mergePack, type PublisherCopyMap, type PublisherCopyRecord } from './publisher-specs';

export function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 48) || 'practice';
}

/** Ensure the NP has a stable slug for tracked links (/l/{slug}/{publisher}). */
export async function ensureListingSlug(userId: string): Promise<string> {
  const profile = await prisma.practiceProfile.findUnique({ where: { userId }, select: { listingSlug: true, practiceName: true, user: { select: { name: true, firstName: true, lastName: true } } } });
  if (profile?.listingSlug) return profile.listingSlug;
  const base = slugify(profile?.practiceName || [profile?.user?.firstName, profile?.user?.lastName].filter(Boolean).join(' ') || profile?.user?.name || 'practice');
  let slug = base;
  for (let i = 2; i < 50; i++) {
    const clash = await prisma.practiceProfile.findFirst({ where: { listingSlug: slug, NOT: { userId } }, select: { id: true } });
    if (!clash) break;
    slug = `${base}-${i}`;
  }
  await prisma.practiceProfile.upsert({ where: { userId }, update: { listingSlug: slug }, create: { userId, listingSlug: slug } });
  return slug;
}

export async function loadMasterProfile(userId: string): Promise<{ mp: MasterProfile; raw: Record<string, any>; plan: Plan; slug: string }> {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { practiceProfile: true } });
  if (!user) throw new Error('User not found');
  const p = user.practiceProfile;
  const slug = await ensureListingSlug(userId);
  const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.name || 'Provider';
  const specialties = (p?.topSpecialties?.length ? p.topSpecialties : p?.specialties) || [];
  const states = (p?.licenseStates?.length ? p.licenseStates : p?.states) || [];
  const mp: MasterProfile = {
    displayName,
    credential: (p?.credentials || []).find((c) => /PMHNP|NP|DNP/i.test(c)) || p?.credentials?.[0] || '',
    practiceName: p?.practiceName,
    states,
    city: p?.serviceCities?.[0] || null,
    specialties,
    insurancePanels: p?.insurancePanels?.length ? p.insurancePanels : (p?.insurances || []),
    feeModels: p?.feeModels?.length ? p.feeModels : (p?.feeModel ? [p.feeModel] : []),
    yearsExperience: p?.yearsExperience,
    bio: p?.bio,
    tagline: p?.tagline,
    phone: p?.phone,
    website: p?.website,
    bookingLink: p?.bookingLink,
    // Derived from the canonical profile; true only when the member said so (or has not answered yet).
    telehealth: p?.deliveryModes?.length ? p.deliveryModes.some((m) => /tele|virtual|online/i.test(m)) : true,
  };
  const raw = {
    practiceName: p?.practiceName || [displayName, mp.credential].filter(Boolean).join(', '),
    phone: p?.phone || '',
    website: p?.website || '',
    insurancePanels: mp.insurancePanels,
    displayName,
    credential: mp.credential,
    npi: p?.npi || '',
    city: mp.city || '',
    feeModels: mp.feeModels,
    yearsExperience: p?.yearsExperience ?? null,
    tagline: p?.tagline || '',
    intakeAt: p?.listingsIntakeAt || null,
    intakeNote: p?.listingsIntakeNote || '',
    address: [p?.streetAddress, p?.suite].filter(Boolean).join(' ') || '',
    zip: p?.officeZip || p?.zipCode || '',
    ptProfileUrl: p?.ptProfileUrl || '',
  };
  return { mp, raw, plan: normalizePlan(user.plan), slug };
}

async function callLLM(system: string, user: string): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('LLM API key not configured');
  const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ messages: [{ role: 'system', content: system }, { role: 'user', content: user }], temperature: 0.5, max_tokens: 2200 }),
  });
  if (!res.ok) throw new Error(`LLM API error: ${await res.text()}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}
function parseJSON(text: string): any {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/);
  try { return JSON.parse((m ? m[1] : text).trim()); } catch { return null; }
}

/** Get the copy pack, generating it if missing/stale (or when force=true). */
export async function getOrCreateCopyPack(userId: string, mp: MasterProfile, force = false): Promise<{ pack: CopyPack; version: number; stale: boolean; approvedAt: Date | null }> {
  const hash = profileHash(mp);
  const existing = await prisma.listingCopyPack.findUnique({ where: { userId } });
  if (existing && !force) {
    return { pack: existing.pack as unknown as CopyPack, version: existing.version, stale: existing.profileHash !== hash, approvedAt: existing.approvedAt };
  }
  const { system, user } = buildPackPrompt(mp);
  const raw = parseJSON(await callLLM(system, user));
  if (!raw) throw new Error('Could not generate copy — please try again.');
  const pack = sanitizePack(raw);
  const saved = await prisma.listingCopyPack.upsert({
    where: { userId },
    update: { pack: pack as any, profileHash: hash, version: { increment: 1 }, approvedAt: null },
    create: { userId, pack: pack as any, profileHash: hash, version: 1 },
  });
  return { pack, version: saved.version, stale: false, approvedAt: saved.approvedAt };
}

/** The one-sentence narrative the premium website was written around (§2) — shared so every directory tells the same story. */
export async function loadSiteNarrative(userId: string): Promise<string | null> {
  try {
    const ws = await prisma.websiteSettings.findUnique({ where: { userId }, select: { siteDocument: true, publishedSiteDocument: true } });
    const doc = (ws?.publishedSiteDocument || ws?.siteDocument) as any;
    const n = doc?.meta?.narrative;
    return typeof n === 'string' && n.trim() ? n.trim().slice(0, 240) : null;
  } catch { return null; }
}

function readPublisherCopyMap(value: unknown): PublisherCopyMap {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as PublisherCopyMap) : {};
}

/**
 * Per-directory copy (§3.3): strict-schema, validated against the publisher's real field limits and
 * house rules, layered over the generic pack. Generated lazily per publisher and cached in
 * ListingCopyPack.publisherCopy[slug]; regenerated when the profile changes or force=true.
 */
export async function getOrCreatePublisherCopy(userId: string, mp: MasterProfile, publisher: string, force = false): Promise<{ record: PublisherCopyRecord | null; stale: boolean; generated: boolean }> {
  if (!getSpec(publisher)) return { record: null, stale: false, generated: false };
  const hash = profileHash(mp);
  // The generic pack is the foundation — make sure the row exists first (generates it on first call).
  await getOrCreateCopyPack(userId, mp, false);
  const row = await prisma.listingCopyPack.findUnique({ where: { userId }, select: { publisherCopy: true } });
  const map = readPublisherCopyMap(row?.publisherCopy);
  const existing = map[publisher];
  if (existing && !force && existing.profileHash === hash) return { record: existing, stale: false, generated: false };
  const narrative = await loadSiteNarrative(userId);
  const record = await generatePublisherCopy(mp, publisher, { narrative, profileHash: hash });
  // Re-read before writing so two concurrent regenerations for different publishers do not clobber each other.
  const latest = await prisma.listingCopyPack.findUnique({ where: { userId }, select: { publisherCopy: true } });
  const next = { ...readPublisherCopyMap(latest?.publisherCopy), [publisher]: record };
  await prisma.listingCopyPack.update({ where: { userId }, data: { publisherCopy: next as any } });
  return { record, stale: false, generated: true };
}

/** Resolve paste-ready fields for one publisher, using tailored copy when it exists (never generates). */
export function resolveTailoredFields(pub: (typeof PUBLISHERS)[number], pack: CopyPack | null, publisherCopy: unknown, raw: Record<string, any>, link: string) {
  const record = readPublisherCopyMap(publisherCopy)[pub.slug] || null;
  return { fields: resolveFields(pub, mergePack(pack, record), raw, link), record };
}

const INCLUDED_STATUSES_KEEP = new Set(['live', 'assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted']);

/** Is this directory part of the NP's plan at all (either lane)? */
export function isIncluded(plan: Plan, pub: (typeof PUBLISHERS)[number]): boolean {
  return canSelfServe(plan, pub) || canRequestAssist(plan, pub);
}

/**
 * Done-for-you intake: enroll every directory the NP's plan includes into the
 * team queue (lane "assisted"). Directories already live or already queued are
 * left alone; paused publishers are skipped; locked ones are counted so the UI
 * can say "N more on Pro".
 */
export async function enrollIncludedListings(userId: string, plan: Plan, note?: string | null) {
  const pausedCfg = await prisma.adminConfig.findUnique({ where: { key: 'listings_paused' } }).catch(() => null);
  const paused = new Set<string>(Array.isArray(pausedCfg?.value) ? (pausedCfg!.value as string[]) : []);
  const existing = await prisma.listingStatus.findMany({ where: { userId } });
  const byPub = Object.fromEntries(existing.map((r) => [r.platform, r]));
  const now = new Date();
  const npNote = (note || '').trim().slice(0, 1000) || 'Enrolled via one-form intake (done-for-you)';
  let enrolled = 0; let locked = 0; let kept = 0;
  const events: ListingEventInput[] = [];
  for (const pub of PUBLISHERS) {
    if (paused.has(pub.slug)) continue;
    if (!isIncluded(plan, pub)) { locked++; continue; }
    const row = byPub[pub.slug];
    if (row && INCLUDED_STATUSES_KEEP.has(row.status)) { kept++; continue; }
    await prisma.listingStatus.upsert({
      where: { userId_platform: { userId, platform: pub.slug } },
      update: { status: 'assist_requested', lane: 'assisted', assistRequestedAt: now, npNote },
      create: { userId, platform: pub.slug, status: 'assist_requested', lane: 'assisted', assistRequestedAt: now, npNote },
    });
    events.push({ userId, publisher: pub.slug, kind: 'requested', actor: 'intake', actorType: 'np', fromStatus: row?.status || 'not_started', toStatus: 'assist_requested', note: note?.trim() || null });
    enrolled++;
  }
  await logListingEvents(events);
  return { enrolled, locked, kept };
}

/** ListingEvent kinds a member may see on their own listings page. 'note' (internal rep notes) and 'assigned' are admin-only. */
export const MEMBER_VISIBLE_EVENT_KINDS = ['requested', 'cancelled', 'status', 'np_update', 'live_url', 'live', 'verified', 'drift', 'handover'];
export type MemberHistoryRow = { id: string; publisher: string; kind: string; fromStatus: string | null; toStatus: string | null; actorType: string; note: string | null; createdAt: Date };

/**
 * Member opened their listings page: stamp lastSeenAt on every request our team is
 * working (or waiting on them for). Admin drawer shows this as "seen by member".
 * Best-effort; never blocks the page.
 */
export async function markListingsSeen(userId: string) {
  try {
    await prisma.listingStatus.updateMany({ where: { userId, status: { in: ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted'] } }, data: { lastSeenAt: new Date() } });
  } catch (e) {
    console.error('[listings] markListingsSeen failed', e);
  }
}

export function trackedLink(origin: string, slug: string, publisher: string): string {
  return `${origin}/l/${slug}/${publisher}`;
}

/** Zero-state profile for the admin "New Free User" preview (no DB reads). */
function emptyMasterProfile(): { mp: MasterProfile; raw: Record<string, any>; plan: Plan; slug: string } {
  const mp: MasterProfile = {
    displayName: 'Provider',
    credential: 'PMHNP-BC',
    practiceName: undefined,
    states: [],
    city: null,
    specialties: [],
    insurancePanels: [],
    feeModels: [],
    yearsExperience: undefined,
    bio: undefined,
    tagline: undefined,
    phone: undefined,
    website: undefined,
    bookingLink: undefined,
    telehealth: true,
  };
  const raw = {
    practiceName: '',
    phone: '',
    website: '',
    insurancePanels: [],
    displayName: 'Provider',
    credential: 'PMHNP-BC',
    npi: '',
    city: '',
    feeModels: [],
    yearsExperience: null,
    tagline: '',
    intakeAt: null,
    intakeNote: '',
    address: '',
    zip: '',
    ptProfileUrl: '',
  };
  return { mp, raw, plan: 'free' as Plan, slug: 'practice' };
}

/** Full state for the NP /listings page. */
export async function buildListingsState(userId: string, origin: string, opts?: { empty?: boolean }) {
  // Admin "New Free User" preview: present a brand-new member's zero state
  // (empty profile, no saved listings) WITHOUT reading or mutating real data.
  const empty = !!opts?.empty;
  const { mp, raw, plan, slug } = empty ? emptyMasterProfile() : await loadMasterProfile(userId);
  const [rows, packRow, clicks, attributed, lastAudit, pausedCfg, eventRows] = empty
    ? [[], null, [], [] as { channel: string; channelDetail: string | null }[], null, await prisma.adminConfig.findUnique({ where: { key: 'listings_paused' } }).catch(() => null), [] as MemberHistoryRow[]] as const
    : await Promise.all([
    prisma.listingStatus.findMany({ where: { userId } }),
    prisma.listingCopyPack.findUnique({ where: { userId } }),
    prisma.listingClick.groupBy({ by: ['publisher'], where: { userId }, _count: { _all: true } }),
    prisma.patientAttribution.findMany({ where: { userId, channel: { in: ['directory', 'listing', 'psychology_today', 'google', 'healthgrades'] } }, select: { channel: true, channelDetail: true } }).catch(() => [] as { channel: string; channelDetail: string | null }[]),
    prisma.visibilityAudit.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    prisma.adminConfig.findUnique({ where: { key: 'listings_paused' } }).catch(() => null),
    // Member-facing history (§3.1): only kinds that are safe to show. Internal rep notes ('note') and assignee changes ('assigned') stay private.
    prisma.listingEvent.findMany({ where: { userId, kind: { in: MEMBER_VISIBLE_EVENT_KINDS } }, orderBy: { createdAt: 'desc' }, take: 300, select: { id: true, publisher: true, kind: true, fromStatus: true, toStatus: true, actorType: true, note: true, createdAt: true } }).catch(() => [] as MemberHistoryRow[]),
  ]);
  const paused = new Set<string>(Array.isArray(pausedCfg?.value) ? (pausedCfg!.value as string[]) : []);
  const pack = (packRow?.pack as unknown as CopyPack) || null;
  const historyByPub = new Map<string, MemberHistoryRow[]>();
  for (const e of eventRows) {
    const list = historyByPub.get(e.publisher) || [];
    if (list.length < 20) list.push(e);
    historyByPub.set(e.publisher, list);
  }
  const hash = profileHash(mp);
  const stale = packRow ? packRow.profileHash !== hash : false;
  const publisherCopy = readPublisherCopyMap(packRow?.publisherCopy);
  const byPub = Object.fromEntries(rows.map((r) => [r.platform, r]));
  const clickMap = Object.fromEntries(clicks.map((c) => [c.publisher, c._count._all]));
  const patientMap: Record<string, number> = {};
  for (const a of attributed) {
    const key = (a.channelDetail || a.channel || '').toLowerCase().replace(/[^a-z]/g, '');
    const pub = PUBLISHERS.find((p) => key.includes(p.slug.replace(/[^a-z]/g, '')) || key.includes(p.name.toLowerCase().replace(/[^a-z]/g, '')));
    if (pub) patientMap[pub.slug] = (patientMap[pub.slug] || 0) + 1;
  }

  const publishers = PUBLISHERS.filter((p) => !paused.has(p.slug)).map((pub) => {
    const row = byPub[pub.slug];
    const link = trackedLink(origin, slug, pub.slug);
    return {
      ...pub,
      status: row?.status || 'not_started',
      lane: row?.lane || 'self',
      profileUrl: row?.profileUrl || null,
      npNote: row?.npNote || null,
      // NP-visible progress update written by the rep (internal notes stay private).
      assistNotes: row?.npUpdate || null,
      markedLiveAt: row?.markedLiveAt || null,
      assistRequestedAt: row?.assistRequestedAt || null,
      lastAuditFound: row?.lastAuditFound ?? null,
      verifiedAt: row?.verifiedAt || null,
      verifiedBy: row?.verifiedBy || null,
      napScore: row?.napScore ?? null,
      tailoredCopy: !!publisherCopy[pub.slug] && publisherCopy[pub.slug].profileHash === hash,
      history: historyByPub.get(pub.slug) || [],
      canSelfServe: canSelfServe(plan, pub),
      canRequestAssist: canRequestAssist(plan, pub),
      trackedLink: link,
      fields: resolveFields(pub, mergePack(pack, publisherCopy[pub.slug]), raw, link),
      clicks: clickMap[pub.slug] || 0,
      patients: patientMap[pub.slug] || 0,
    };
  });

  const live = publishers.filter((p) => p.status === 'live').length;
  const wave1 = publishers.filter((p) => p.wave === 1);
  const liveWave1 = wave1.filter((p) => p.status === 'live');
  const coverage = wave1.length ? Math.round((liveWave1.reduce((s, p) => s + p.trafficWeight, 0) / wave1.reduce((s, p) => s + p.trafficWeight, 0)) * 100) : 0;

  const included = publishers.filter((p) => p.canSelfServe || p.canRequestAssist).length;
  const handled = publishers.filter((p) => ['assist_requested', 'assist_in_progress', 'submitted'].includes(p.status)).length;
  const needsNp = publishers.filter((p) => p.status === 'needs_np_action').length;

  return {
    plan,
    slug,
    profile: { ...raw, states: mp.states, specialties: mp.specialties, bio: mp.bio, bookingLink: mp.bookingLink },
    profileComplete: !!(mp.bio && mp.specialties.length && mp.states.length),
    pack,
    packStale: stale,
    packVersion: packRow?.version || 0,
    publishers,
    summary: { live, total: publishers.length, included, handled, needsNp, locked: publishers.length - included, coverage, clicks: Object.values(clickMap).reduce((a, b) => a + b, 0), patients: Object.values(patientMap).reduce((a, b) => a + b, 0) },
    lastAudit: lastAudit ? { at: lastAudit.createdAt, score: lastAudit.score, results: lastAudit.results } : null,
    searchConfigured: true, // the key-less direct engine always runs; Serper is used when its key is present
  };
}
