export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';

const COURSE_DATA: Record<string, { title: string; subtitle: string; stat: string; statLabel: string; color1: string; color2: string; lessonCount: number; duration: string; tagline: string }> = {
  'referral-relationships': {
    title: 'Referral Relationships',
    subtitle: 'The Seven Touches Method',
    stat: '73%',
    statLabel: 'of patients come from referrals',
    color1: '#2563eb',
    color2: '#1d4ed8',
    lessonCount: 5,
    duration: '25 min',
    tagline: 'Turn cold contacts into consistent referral sources',
  },
  'getting-reviews': {
    title: 'Getting Reviews',
    subtitle: 'The Ethical Ask Framework',
    stat: '84%',
    statLabel: 'of patients trust reviews like referrals',
    color1: '#059669',
    color2: '#047857',
    lessonCount: 4,
    duration: '20 min',
    tagline: 'The HIPAA-safe system for authentic patient reviews',
  },
  'psychology-today': {
    title: 'Psychology Today Mastery',
    subtitle: 'The Profile That Gets Clicks',
    stat: '5',
    statLabel: 'PT ranking factors mastered',
    color1: '#d97706',
    color2: '#b45309',
    lessonCount: 5,
    duration: '20 min',
    tagline: 'Write bios that make patients click Contact',
  },
  'community-groups': {
    title: 'Community Groups',
    subtitle: 'Finding Your Local Network',
    stat: '40%',
    statLabel: 'higher growth from community engagement',
    color1: '#7c3aed',
    color2: '#6d28d9',
    lessonCount: 4,
    duration: '20 min',
    tagline: 'Show up as the go-to prescriber in local groups',
  },
  'building-your-brand': {
    title: 'Building Your Brand',
    subtitle: 'Stand Out in Your Market',
    stat: '2.7×',
    statLabel: 'more inquiries with clear positioning',
    color1: '#db2777',
    color2: '#be185d',
    lessonCount: 4,
    duration: '25 min',
    tagline: 'Position yourself as THE provider in your market',
  },
  'practice-website': {
    title: 'Practice Website',
    subtitle: '5 Pages That Convert',
    stat: '3×',
    statLabel: 'more leads from optimized sites',
    color1: '#0891b2',
    color2: '#0e7490',
    lessonCount: 5,
    duration: '25 min',
    tagline: 'Turn website visitors into booked patients',
  },
  'analytics-for-clinicians': {
    title: 'Analytics for Clinicians',
    subtitle: 'Know What\'s Working',
    stat: '15 min',
    statLabel: 'per week to know your numbers',
    color1: '#4f46e5',
    color2: '#4338ca',
    lessonCount: 4,
    duration: '20 min',
    tagline: 'Stop guessing which marketing efforts work',
  },
  'telehealth-marketing': {
    title: 'Telehealth Marketing',
    subtitle: 'Fill Your Virtual Caseload',
    stat: '40%',
    statLabel: 'of psych visits are now virtual',
    color1: '#0d9488',
    color2: '#0f766e',
    lessonCount: 4,
    duration: '20 min',
    tagline: 'Rank for "online psychiatrist" and fill your virtual schedule',
  },
  'insurance-credentialing': {
    title: 'Insurance Credentialing',
    subtitle: 'Turn Panels Into Patients',
    stat: '3×',
    statLabel: 'more PCP referrals when credentialed',
    color1: '#6366f1',
    color2: '#4f46e5',
    lessonCount: 4,
    duration: '20 min',
    tagline: 'CAQH, payer apps, and credentialing as a marketing advantage',
  },
  'patient-experience': {
    title: 'Patient Experience',
    subtitle: 'Patients as Your Marketing Engine',
    stat: '40%',
    statLabel: 'no-show reduction possible',
    color1: '#e11d48',
    color2: '#be123c',
    lessonCount: 4,
    duration: '20 min',
    tagline: 'Turn every appointment into word-of-mouth marketing',
  },
};

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const course = COURSE_DATA[(await params).slug];

  if (!course) {
    return new NextResponse('Not found', { status: 404 });
  }

  const svg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${course.color1};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${course.color2};stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <!-- Decorative -->
  <circle cx="1050" cy="150" r="250" fill="white" opacity="0.04"/>
  <circle cx="150" cy="500" r="180" fill="white" opacity="0.04"/>
  <!-- Badge -->
  <rect x="60" y="55" width="260" height="36" rx="18" fill="white" opacity="0.15"/>
  <text x="190" y="79" text-anchor="middle" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" letter-spacing="1">NP MARKETING ACADEMY</text>
  <!-- Course title -->
  <text x="60" y="170" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="46" font-weight="800" letter-spacing="-1">${escapeXml(course.title)}</text>
  <text x="60" y="215" fill="white" opacity="0.8" font-family="system-ui, sans-serif" font-size="24" font-weight="500">${escapeXml(course.subtitle)}</text>
  <!-- Tagline -->
  <text x="60" y="275" fill="white" opacity="0.65" font-family="system-ui, sans-serif" font-size="19">${escapeXml(course.tagline)}</text>
  <!-- Big stat -->
  <rect x="60" y="320" width="300" height="110" rx="16" fill="white" opacity="0.1"/>
  <text x="80" y="380" fill="white" font-family="system-ui, sans-serif" font-size="48" font-weight="800">${escapeXml(course.stat)}</text>
  <text x="80" y="415" fill="white" opacity="0.7" font-family="system-ui, sans-serif" font-size="14">${escapeXml(course.statLabel)}</text>
  <!-- Course info pills -->
  <rect x="400" y="335" width="130" height="36" rx="18" fill="white" opacity="0.12"/>
  <text x="465" y="359" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="13" font-weight="500">${course.lessonCount} Lessons</text>
  <rect x="545" y="335" width="120" height="36" rx="18" fill="white" opacity="0.12"/>
  <text x="605" y="359" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="13" font-weight="500">${escapeXml(course.duration)}</text>
  <rect x="680" y="335" width="135" height="36" rx="18" fill="white" opacity="0.12"/>
  <text x="747" y="359" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="13" font-weight="500">Free Course</text>
  <!-- CTA -->
  <rect x="60" y="480" width="300" height="50" rx="25" fill="white"/>
  <text x="210" y="511" text-anchor="middle" fill="${course.color1}" font-family="system-ui, sans-serif" font-size="17" font-weight="700">Start This Course Free →</text>
  <!-- Bottom brand -->
  <text x="60" y="595" fill="white" opacity="0.35" font-family="system-ui, sans-serif" font-size="13" font-weight="500">NP Sprout — Built for PMHNPs in Private Practice</text>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  });
}