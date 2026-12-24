/**
 * Badge System — Digital credentials for course completion
 * Based on Open Badges standard concepts
 */

export interface CourseBadge {
  courseSlug: string;
  name: string;
  shortName: string;
  description: string;
  /** Badge tier color */
  color: string;
  /** Background gradient */
  gradient: string;
  /** Icon emoji for visual distinction */
  emoji: string;
  /** Criteria text */
  criteria: string;
}

export interface MasterBadge {
  name: string;
  shortName: string;
  description: string;
  criteria: string;
  coursesRequired: number;
}

export const COURSE_BADGES: CourseBadge[] = [
  {
    courseSlug: 'referral-relationships',
    name: 'Referral Architect',
    shortName: 'Referrals',
    description: 'Mastered the art of building lasting referral relationships with the Seven Touches method.',
    color: '#23864f',
    gradient: 'from-[#23864f] to-[#0a6999]',
    emoji: '🤝',
    criteria: 'Completed all lessons and passed the final quiz in Referral Relationships That Last.',
  },
  {
    courseSlug: 'getting-reviews',
    name: 'Reputation Builder',
    shortName: 'Reviews',
    description: 'Learned HIPAA-safe strategies for building a powerful online review presence.',
    color: '#0E7C4A',
    gradient: 'from-[#0E7C4A] to-[#15a366]',
    emoji: '⭐',
    criteria: 'Completed all lessons and passed the final quiz in Getting Reviews Without Feeling Awkward.',
  },
  {
    courseSlug: 'psychology-today',
    name: 'Profile Optimizer',
    shortName: 'Psych Today',
    description: 'Mastered Psychology Today profile optimization for maximum visibility and inquiries.',
    color: '#23864f',
    gradient: 'from-[#23864f] to-[#2f9a62]',
    emoji: '🔍',
    criteria: 'Completed all lessons and passed the final quiz in Psychology Today: Your Hidden Goldmine.',
  },
  {
    courseSlug: 'community-groups',
    name: 'Community Connector',
    shortName: 'Community',
    description: 'Learned to leverage community groups for visibility and referral building.',
    color: '#D97706',
    gradient: 'from-[#D97706] to-[#f59e0b]',
    emoji: '👥',
    criteria: 'Completed all lessons and passed the final quiz in Community Groups That Drive Referrals.',
  },
  {
    courseSlug: 'building-your-brand',
    name: 'Brand Strategist',
    shortName: 'Brand',
    description: 'Built a cohesive personal brand identity for your practice.',
    color: '#DC2626',
    gradient: 'from-[#DC2626] to-[#ef4444]',
    emoji: '🎨',
    criteria: 'Completed all lessons and passed the final quiz in Building Your Brand.',
  },
  {
    courseSlug: 'practice-website',
    name: 'Digital Presence Pro',
    shortName: 'Website',
    description: 'Mastered the essentials of building an effective practice website.',
    color: '#0891B2',
    gradient: 'from-[#0891B2] to-[#22d3ee]',
    emoji: '🌐',
    criteria: 'Completed all lessons and passed the final quiz in Your Practice Website.',
  },
  {
    courseSlug: 'analytics-for-clinicians',
    name: 'Data-Driven Marketer',
    shortName: 'Analytics',
    description: 'Learned to use data and analytics to make smarter marketing decisions.',
    color: '#4F46E5',
    gradient: 'from-[#4F46E5] to-[#6366f1]',
    emoji: '📊',
    criteria: 'Completed all lessons and passed the final quiz in Analytics for Clinicians.',
  },
  {
    courseSlug: 'telehealth-marketing',
    name: 'Telehealth Trailblazer',
    shortName: 'Telehealth',
    description: 'Mastered marketing strategies specific to telehealth practice growth.',
    color: '#059669',
    gradient: 'from-[#059669] to-[#10b981]',
    emoji: '💻',
    criteria: 'Completed all lessons and passed the final quiz in Telehealth Marketing.',
  },
  {
    courseSlug: 'insurance-credentialing',
    name: 'Credentialing Navigator',
    shortName: 'Insurance',
    description: 'Navigated the insurance credentialing process for practice growth.',
    color: '#23864f',
    gradient: 'from-[#23864f] to-[#4bb27a]',
    emoji: '📋',
    criteria: 'Completed all lessons and passed the final quiz in Insurance Credentialing.',
  },
  {
    courseSlug: 'patient-experience',
    name: 'Patient Experience Champion',
    shortName: 'Experience',
    description: 'Learned to create exceptional patient experiences that drive retention and referrals.',
    color: '#E11D48',
    gradient: 'from-[#E11D48] to-[#f43f5e]',
    emoji: '💝',
    criteria: 'Completed all lessons and passed the final quiz in Patient Experience.',
  },
];

export const MASTER_BADGE: MasterBadge = {
  name: 'NP Marketing Specialist',
  shortName: 'Specialist',
  description: 'Earned by completing ALL courses in the NP Marketing Academy. This designation recognizes comprehensive mastery of marketing strategy for psychiatric nurse practitioners in private practice.',
  criteria: 'Complete all 10 courses and pass every final quiz to earn this elite designation.',
  coursesRequired: 10,
};

export function getBadgeForCourse(courseSlug: string): CourseBadge | undefined {
  return COURSE_BADGES.find(b => b.courseSlug === courseSlug);
}
