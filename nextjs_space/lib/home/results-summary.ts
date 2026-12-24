import { prisma } from '@/lib/db';

const BUCKET_ORDER = ['0', '1-2', '3-5', '6-10', '11-20', '20+'];

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(d: Date) {
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/**
 * Computes a 0-100 "Profile Strength" score from how complete the practice
 * profile is plus key activation milestones. Deterministic, no LLM.
 */
function computeProfileStrength(profile: any, milestones: Set<string>): number {
  if (!profile) return 0;
  let score = 0;
  // Core profile fields (60 pts)
  const fieldChecks: [boolean, number][] = [
    [!!profile.practiceName, 6],
    [(profile.specialties || []).length > 0, 8],
    [!!profile.zipCode, 6],
    [(profile.states || []).length > 0, 5],
    [(profile.insurances || []).length > 0, 6],
    [!!profile.bio && profile.bio.length > 80, 10],
    [!!profile.tagline, 4],
    [!!profile.phone, 3],
    [!!profile.website, 4],
    [(profile.topSpecialties || []).length >= 3, 4],
    [!!profile.listingArea1Zip || !!profile.listingArea2Zip, 4],
    [profile.hasHeadshot, 5],
    [profile.hasVideo, 5],
  ];
  for (const [ok, pts] of fieldChecks) if (ok) score += pts;
  // Activation milestones (40 pts)
  const milestoneChecks: [string, number][] = [
    ['first_bio_generated', 8],
    ['pt_profile_optimized', 10],
    ['website_published', 10],
    ['first_gbp_post', 6],
    ['first_referral_added', 6],
  ];
  for (const [key, pts] of milestoneChecks) if (milestones.has(key)) score += pts;
  return Math.min(100, Math.round(score));
}

// Core of the Home results card. Shared by /api/results-summary and the /api/home aggregate.
// Returns null when the user row is missing.
export async function computeResultsSummary(userId: string, opts?: { empty?: boolean }) {
  if (opts?.empty) {
    const nowE = new Date();
    const monthNameE = nowE.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
    return {
      month: monthLabel(nowE),
      thisMonth: { patients: 0, estValue: 0, actions: 0, inquiryBucket: null as string | null },
      lastMonth: { patients: 0, estValue: 0, actions: 0, inquiryBucket: null as string | null },
      deltas: { patients: 0, estValue: 0, actions: 0 },
      inquiryTrend: 'flat' as const,
      referringCount: 0,
      totalContacts: 0,
      profileStrength: 0,
      story: `It's early in ${monthNameE} — take your first action to start building momentum. Your profile strength is 0/100.`,
    };
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { practiceProfile: true },
  });
  if (!user) return null;


  const now = new Date();
  const startThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const thisKey = monthKey(now);
  const lastKey = monthKey(startLastMonth);

  // --- Patient attributions (this & last month) ---
  const attributions = await prisma.patientAttribution.findMany({
    where: { userId: user.id, convertedAt: { gte: startLastMonth } },
    select: { convertedAt: true, estimatedValue: true },
  });
  let patientsThis = 0, patientsLast = 0, valueThis = 0, valueLast = 0;
  for (const a of attributions) {
    if (a.convertedAt >= startThisMonth) {
      patientsThis++; valueThis += a.estimatedValue || 0;
    } else {
      patientsLast++; valueLast += a.estimatedValue || 0;
    }
  }

  // --- Actions completed (this & last month) ---
  const actionLogs = await prisma.actionLog.findMany({
    where: { userId: user.id, completed: true, completedAt: { gte: startLastMonth } },
    select: { completedAt: true },
  });
  let actionsThis = 0, actionsLast = 0;
  for (const l of actionLogs) {
    if (l.completedAt && l.completedAt >= startThisMonth) actionsThis++;
    else actionsLast++;
  }

  // --- Inquiry pulse (this & last month) ---
  const pulses = await prisma.inquiryPulse.findMany({
    where: { userId: user.id, month: { in: [thisKey, lastKey] } },
    select: { month: true, inquiryBucket: true },
  });
  const thisPulse = pulses.find((p) => p.month === thisKey)?.inquiryBucket || null;
  const lastPulse = pulses.find((p) => p.month === lastKey)?.inquiryBucket || null;
  let inquiryTrend: 'up' | 'down' | 'flat' | 'none' = 'none';
  if (thisPulse && lastPulse) {
    const a = BUCKET_ORDER.indexOf(thisPulse);
    const b = BUCKET_ORDER.indexOf(lastPulse);
    inquiryTrend = a > b ? 'up' : a < b ? 'down' : 'flat';
  } else if (thisPulse) {
    inquiryTrend = 'flat';
  }

  // --- Referring partners ---
  const referringCount = await prisma.referralContact.count({
    where: { userId: user.id, stage: { in: ['referring', 'converted'] } },
  });
  const totalContacts = await prisma.referralContact.count({ where: { userId: user.id } });

  // --- Profile strength ---
  const milestoneRows = await prisma.userMilestone.findMany({
    where: { userId: user.id },
    select: { milestone: true },
  });
  const milestones = new Set(milestoneRows.map((m) => m.milestone));
  const profileStrength = computeProfileStrength(user.practiceProfile, milestones);

  const pct = (cur: number, prev: number) => {
    if (prev === 0) return cur > 0 ? 100 : 0;
    return Math.round(((cur - prev) / prev) * 100);
  };

  // --- Growth Story (deterministic) ---
  const monthName = now.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
  const storyParts: string[] = [];
  storyParts.push(
    actionsThis > 0
      ? `In ${monthName} you completed ${actionsThis} growth action${actionsThis === 1 ? '' : 's'}.`
      : `It's early in ${monthName} — take your first action to start building momentum.`
  );
  storyParts.push(`Your profile strength is ${profileStrength}/100.`);
  if (referringCount > 0) {
    storyParts.push(`You have ${referringCount} active referring partner${referringCount === 1 ? '' : 's'}.`);
  } else if (totalContacts > 0) {
    storyParts.push(`You're nurturing ${totalContacts} referral contact${totalContacts === 1 ? '' : 's'} — keep following up to turn them into referrers.`);
  }
  if (patientsThis > 0) {
    storyParts.push(
      `You logged ${patientsThis} new patient${patientsThis === 1 ? '' : 's'} this month${valueThis > 0 ? ` (~$${valueThis.toLocaleString()} estimated value)` : ''}.`
    );
  }
  if (inquiryTrend === 'up') storyParts.push('Your inquiries are trending up — nice work.');
  else if (inquiryTrend === 'down') storyParts.push('Inquiries dipped vs last month — a profile refresh can help.');
  const story = storyParts.join(' ');

  return {
    month: monthLabel(now),
    thisMonth: {
      patients: patientsThis,
      estValue: Math.round(valueThis),
      actions: actionsThis,
      inquiryBucket: thisPulse,
    },
    lastMonth: {
      patients: patientsLast,
      estValue: Math.round(valueLast),
      actions: actionsLast,
      inquiryBucket: lastPulse,
    },
    deltas: {
      patients: pct(patientsThis, patientsLast),
      estValue: pct(valueThis, valueLast),
      actions: pct(actionsThis, actionsLast),
    },
    inquiryTrend,
    referringCount,
    totalContacts,
    profileStrength,
    story,
  };
}
