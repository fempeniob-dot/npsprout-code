import { siteHost } from '@/lib/site-url';
import type { Metadata } from 'next';
import { CourseMarketingPageClient } from './course-landing-client';
import { headers } from 'next/headers';
import { safeJsonLd } from '@/lib/safe-json-ld';

export const dynamic = 'force-dynamic';

const COURSE_META: Record<string, { title: string; description: string; keywords: string[] }> = {
  'referral-relationships': {
    title: 'Referral Relationships That Last — The Seven Touches Method',
    description:
      '73% of new psychiatric patients come from provider referrals. Learn the exact outreach system that turns cold contacts into consistent referral sources — free course for PMHNPs.',
    keywords: ['PMHNP referral building', 'provider referral network', 'Seven Touches method', 'psychiatric nurse practitioner referrals', 'therapist referral relationships'],
  },
  'getting-reviews': {
    title: 'Getting Reviews That Convert — The Ethical Ask Framework',
    description:
      '84% of patients trust online reviews as much as referrals. Learn the HIPAA-safe system that turns happy patients into authentic reviews — free course for PMHNPs.',
    keywords: ['PMHNP patient reviews', 'HIPAA compliant review requests', 'psychiatric practice online reviews', 'Google reviews mental health', 'therapist review generation'],
  },
  'psychology-today': {
    title: 'Psychology Today Mastery — The Profile That Gets Clicks',
    description:
      'Most Psychology Today profiles convert at 2-3%. Optimized ones hit 8-12%. Learn the exact framework to write bios that make patients click Contact — free course for PMHNPs.',
    keywords: ['Psychology Today profile optimization', 'PMHNP Psychology Today', 'therapist profile tips', 'Psychology Today bio writing', 'mental health provider directory'],
  },
  'community-groups': {
    title: 'Community Groups Strategy — Finding Your Local Network',
    description:
      'Practices engaged in local groups report 40% higher growth. Learn NAMI chapters, therapist meetups, and provider networking strategies — free course for PMHNPs.',
    keywords: ['PMHNP community networking', 'NAMI chapter engagement', 'mental health provider groups', 'psychiatric NP local marketing', 'therapist networking strategy'],
  },
  'building-your-brand': {
    title: 'Building Your Professional Brand — Stand Out in Your Market',
    description:
      'Practices with clear brand positioning receive 2.7× more inquiries. Learn positioning frameworks adapted for psychiatric nurse practitioners — free course for PMHNPs.',
    keywords: ['PMHNP branding', 'psychiatric practice brand identity', 'mental health provider positioning', 'NP practice differentiation', 'healthcare personal brand'],
  },
  'practice-website': {
    title: 'Your Practice Website Blueprint — 5 Pages That Convert',
    description:
      'SEO-optimized sites drive 3× more organic leads. Learn the 5 essential pages that turn visitors into booked patients — free website course for PMHNPs.',
    keywords: ['PMHNP practice website', 'therapist website design', 'mental health practice SEO', 'psychiatric NP website', 'healthcare website conversion'],
  },
  'analytics-for-clinicians': {
    title: 'Analytics for Clinicians — Know What\'s Working',
    description:
      'Data-driven practices grow 2.5× faster. Learn to track what matters in just 15 minutes a week — no data science required. Free analytics course for PMHNPs.',
    keywords: ['PMHNP marketing analytics', 'practice growth metrics', 'mental health practice data', 'psychiatric NP marketing ROI', 'healthcare practice analytics'],
  },
  'telehealth-marketing': {
    title: 'Telehealth Marketing Mastery — Fill Your Virtual Caseload',
    description:
      '40% of psychiatric visits are now virtual. Learn telehealth-specific SEO, multi-state marketing, and how to rank for "online psychiatrist" keywords. Free course for PMHNPs.',
    keywords: ['PMHNP telehealth marketing', 'online psychiatrist SEO', 'virtual psychiatric care marketing', 'telehealth practice growth', 'multi-state PMHNP practice'],
  },
  'insurance-credentialing': {
    title: 'Insurance Credentialing as Marketing — Turn Panels Into Patients',
    description:
      'Credentialed providers get 3x more PCP referrals. Learn CAQH setup, payer applications, and how to turn insurance panels into a marketing advantage. Free course for PMHNPs.',
    keywords: ['PMHNP insurance credentialing', 'CAQH setup guide', 'psychiatric NP insurance panels', 'provider credentialing marketing', 'payer enrollment PMHNP'],
  },
  'patient-experience': {
    title: 'Patient Experience Optimization — Patients as Your Marketing Engine',
    description:
      'Reduce no-shows by 40% and turn every appointment into word-of-mouth marketing. Learn patient experience systems built for psychiatric practices. Free course for PMHNPs.',
    keywords: ['PMHNP patient experience', 'psychiatric practice no-show reduction', 'patient retention mental health', 'word of mouth marketing psychiatry', 'patient satisfaction PMHNP'],
  },
};

export async function generateMetadata({ params }: { params: Promise<{ courseSlug: string }> }): Promise<Metadata> {
  const { courseSlug } = await params;
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
  const meta = COURSE_META[courseSlug];

  if (!meta) {
    return { title: 'Course Not Found' };
  }

  return {
    title: meta.title,
    description: meta.description,
    keywords: meta.keywords,
    openGraph: {
      type: 'website',
      locale: 'en_US',
      siteName: 'NP Sprout',
      title: `${meta.title} | NP Marketing Academy`,
      description: meta.description,
      images: [
        {
          url: `${baseUrl}/api/og/course/${courseSlug}`,
          width: 1200,
          height: 630,
          alt: meta.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: meta.title,
      description: meta.description,
      images: [`${baseUrl}/api/og/course/${courseSlug}`],
    },
  };
}

// Schema.org Course structured data for SEO
const COURSE_SCHEMA: Record<string, { lessonCount: number; duration: string; category: string }> = {
  'referral-relationships': { lessonCount: 5, duration: 'PT25M', category: 'Healthcare Marketing' },
  'getting-reviews': { lessonCount: 4, duration: 'PT20M', category: 'Online Reputation' },
  'psychology-today': { lessonCount: 5, duration: 'PT20M', category: 'Directory Optimization' },
  'community-groups': { lessonCount: 4, duration: 'PT20M', category: 'Community Engagement' },
  'building-your-brand': { lessonCount: 4, duration: 'PT25M', category: 'Professional Branding' },
  'practice-website': { lessonCount: 5, duration: 'PT25M', category: 'Website Development' },
  'analytics-for-clinicians': { lessonCount: 4, duration: 'PT20M', category: 'Marketing Analytics' },
  'telehealth-marketing': { lessonCount: 4, duration: 'PT20M', category: 'Telehealth Marketing' },
  'insurance-credentialing': { lessonCount: 4, duration: 'PT20M', category: 'Insurance Credentialing' },
  'patient-experience': { lessonCount: 4, duration: 'PT20M', category: 'Patient Experience' },
};

export default async function CourseMarketingPage({ params }: { params: Promise<{ courseSlug: string }> }) {
  const { courseSlug } = await params;
  const meta = COURSE_META[courseSlug];
  const schema = COURSE_SCHEMA[courseSlug];
  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host') || hdrs.get('host') || siteHost();
  const protocol = hdrs.get('x-forwarded-proto') || 'https';
  const baseUrl = `${protocol}://${host}`;

  const jsonLd = meta && schema ? {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: meta.title,
    description: meta.description,
    provider: {
      '@type': 'Organization',
      name: 'NP Sprout',
      url: baseUrl,
    },
    educationalLevel: 'Professional Development',
    courseCode: courseSlug,
    numberOfCredits: 0,
    isAccessibleForFree: true,
    inLanguage: 'en',
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      courseWorkload: schema.duration,
    },
    about: schema.category,
    audience: {
      '@type': 'EducationalAudience',
      educationalRole: 'Psychiatric-Mental Health Nurse Practitioner',
    },
    url: `${baseUrl}/academy/${courseSlug}`,
    image: `${baseUrl}/api/og/course/${courseSlug}`,
  } : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
        />
      )}
      <CourseMarketingPageClient />
    </>
  );
}
