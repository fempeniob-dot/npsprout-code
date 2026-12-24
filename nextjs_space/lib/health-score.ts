// User Health Score Calculator
// Weighted composite score (0-100) based on behavioral signals

export interface HealthScoreBreakdown {
  total: number;
  loginRecency: number;     // 0-20 (20% weight)
  streakStrength: number;   // 0-15 (15% weight)
  courseVelocity: number;   // 0-15 (15% weight)
  referralActivity: number; // 0-15 (15% weight)
  featureBreadth: number;   // 0-15 (15% weight)
  contentGeneration: number;// 0-10 (10% weight)
  profileCompleteness: number; // 0-10 (10% weight)
  lifecycle: 'activated' | 'engaged' | 'cooling' | 'at_risk' | 'churned' | 'new';
}

export function computeHealthScore(data: {
  lastActiveAt: Date | null;
  createdAt: Date;
  streakDays: number;
  coursesCompleted: number;
  totalCourses: number;
  referralContacts: number;
  contactActivities: number;
  distinctFeatures: number;
  contentGenerated: number;
  profileFields: number;
  totalProfileFields: number;
}): HealthScoreBreakdown {
  const now = new Date();

  // 1. Login Recency (0-20)
  let loginRecency = 0;
  if (data.lastActiveAt) {
    const daysSince = Math.floor((now.getTime() - data.lastActiveAt.getTime()) / (1000 * 60 * 60 * 24));
    if (daysSince <= 1) loginRecency = 20;
    else if (daysSince <= 3) loginRecency = 17;
    else if (daysSince <= 7) loginRecency = 14;
    else if (daysSince <= 14) loginRecency = 10;
    else if (daysSince <= 30) loginRecency = 5;
    else loginRecency = 0;
  }

  // 2. Streak Strength (0-15)
  let streakStrength = 0;
  if (data.streakDays >= 14) streakStrength = 15;
  else if (data.streakDays >= 7) streakStrength = 12;
  else if (data.streakDays >= 3) streakStrength = 9;
  else if (data.streakDays >= 1) streakStrength = 5;

  // 3. Course Velocity (0-15)
  const accountAgeDays = Math.max(1, Math.floor((now.getTime() - data.createdAt.getTime()) / (1000 * 60 * 60 * 24)));
  const courseRatio = data.totalCourses > 0 ? data.coursesCompleted / data.totalCourses : 0;
  const expectedByNow = Math.min(data.totalCourses, accountAgeDays / 7); // ~1 per week
  const velocityRatio = expectedByNow > 0 ? data.coursesCompleted / expectedByNow : (data.coursesCompleted > 0 ? 1 : 0);
  const courseVelocity = Math.min(15, Math.round(courseRatio * 10 + Math.min(velocityRatio, 1) * 5));

  // 4. Referral Activity (0-15)
  let referralActivity = 0;
  if (data.referralContacts >= 10) referralActivity += 8;
  else if (data.referralContacts >= 5) referralActivity += 6;
  else if (data.referralContacts >= 1) referralActivity += 3;
  if (data.contactActivities >= 20) referralActivity += 7;
  else if (data.contactActivities >= 10) referralActivity += 5;
  else if (data.contactActivities >= 3) referralActivity += 3;
  referralActivity = Math.min(15, referralActivity);

  // 5. Feature Breadth (0-15) — how many distinct feature categories used
  const maxFeatures = 8; // dashboard, referrals, bio, website, reviews, community, pt, market-intel
  const featureBreadth = Math.min(15, Math.round((data.distinctFeatures / maxFeatures) * 15));

  // 6. Content Generation (0-10)
  let contentGeneration = 0;
  if (data.contentGenerated >= 10) contentGeneration = 10;
  else if (data.contentGenerated >= 5) contentGeneration = 8;
  else if (data.contentGenerated >= 2) contentGeneration = 5;
  else if (data.contentGenerated >= 1) contentGeneration = 3;

  // 7. Profile Completeness (0-10)
  const profileRatio = data.totalProfileFields > 0 ? data.profileFields / data.totalProfileFields : 0;
  const profileCompleteness = Math.round(profileRatio * 10);

  const total = loginRecency + streakStrength + courseVelocity + referralActivity + featureBreadth + contentGeneration + profileCompleteness;

  // Lifecycle stage (single source of truth shared with admin analytics)
  const lifecycle = classifyLifecycle({
    lastActiveAt: data.lastActiveAt,
    createdAt: data.createdAt,
    coursesCompleted: data.coursesCompleted,
    streakDays: data.streakDays,
    distinctFeatures: data.distinctFeatures,
  }, now);

  return {
    total,
    loginRecency,
    streakStrength,
    courseVelocity,
    referralActivity,
    featureBreadth,
    contentGeneration,
    profileCompleteness,
    lifecycle,
  };
}

export const LIFECYCLE_CONFIG = {
  activated: { label: 'Activated', color: '#22c55e', bg: '#f0fdf4', icon: '🟢' },
  engaged:   { label: 'Engaged',   color: '#3b82f6', bg: '#eff6ff', icon: '🔵' },
  cooling:   { label: 'Cooling',   color: '#eab308', bg: '#fefce8', icon: '🟡' },
  at_risk:   { label: 'At Risk',   color: '#f97316', bg: '#fff7ed', icon: '🟠' },
  churned:   { label: 'Churned',   color: '#ef4444', bg: '#fef2f2', icon: '🔴' },
  new:       { label: 'New',       color: '#4bb27a', bg: '#f3faf6', icon: '🟣' },
} as const;

/**
 * The ONE lifecycle classifier. Every admin surface (People → Health list, People → Engagement
 * "Lifecycle Distribution", overview tiles) must call this so the same member never lands in
 * different buckets on different tabs.
 */
export function classifyLifecycle(data: {
  lastActiveAt: Date | null;
  createdAt: Date;
  coursesCompleted: number;
  streakDays: number;
  distinctFeatures: number;
}, now: Date = new Date()): HealthScoreBreakdown['lifecycle'] {
  const day = 1000 * 60 * 60 * 24;
  const daysSinceActive = data.lastActiveAt ? Math.floor((now.getTime() - data.lastActiveAt.getTime()) / day) : 999;
  const daysSinceSignup = Math.floor((now.getTime() - data.createdAt.getTime()) / day);
  if (daysSinceActive > 30) return 'churned';
  if (daysSinceActive > 14) return 'at_risk';
  if (daysSinceActive > 7) return 'cooling';
  if (data.coursesCompleted >= 1 && data.streakDays >= 1 && data.distinctFeatures >= 3) return 'engaged';
  if (data.coursesCompleted >= 1 || (daysSinceSignup <= 7 && daysSinceActive <= 3)) return 'activated';
  return 'new';
}

/** Current daily streak from completed-action dates (newest first), as used by the People → Health list. */
export function streakFromActionDates(createdAts: Date[], now: Date = new Date()): number {
  if (createdAts.length === 0) return 0;
  const dates = [...new Set(createdAts.map((d) => d.toISOString().split('T')[0]))];
  const today = now.toISOString().split('T')[0];
  const yesterday = new Date(now.getTime() - 86400000).toISOString().split('T')[0];
  if (dates[0] !== today && dates[0] !== yesterday) return 0;
  let streak = 1;
  for (let i = 1; i < dates.length; i++) {
    const d1 = new Date(dates[i - 1]).getTime();
    const d2 = new Date(dates[i]).getTime();
    if (d1 - d2 <= 86400000 * 1.5) streak++;
    else break;
  }
  return streak;
}
