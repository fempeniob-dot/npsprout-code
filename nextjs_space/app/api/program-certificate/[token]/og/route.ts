export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

const TIER_COLORS: Record<string, { primary: string; secondary: string; accent: string }> = {
  foundation: { primary: '#059669', secondary: '#10b981', accent: '#d1fae5' },
  specialist: { primary: '#2563eb', secondary: '#3b82f6', accent: '#dbeafe' },
  mastery: { primary: '#d97706', secondary: '#f59e0b', accent: '#fef3c7' },
};

const TIER_LABELS: Record<string, string> = {
  foundation: 'FOUNDATION',
  specialist: 'SPECIALIST',
  mastery: 'MASTERY',
};

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const cert = await prisma.programCertificate.findUnique({
      where: { shareToken: (await params).token },
      include: { user: { select: { name: true } } },
    });

    if (!cert) return new NextResponse('Not found', { status: 404 });

    const name = cert.user.name || 'Healthcare Professional';
    const colors = TIER_COLORS[cert.badgeTier] || TIER_COLORS.foundation;
    const tierLabel = TIER_LABELS[cert.badgeTier] || 'CERTIFICATE';
    const dateStr = new Date(cert.issuedAt).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    });

    const svg = `<svg width="1200" height="630" xmlns="https://placehold.co/1200x600/e2e8f0/1e293b?text=A_1200x630_pixel_SVG_graphic_with_a_linear_gradien">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${colors.primary};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${colors.secondary};stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" rx="0"/>
  <rect x="40" y="40" width="1120" height="550" rx="16" fill="white" opacity="0.97"/>
  <rect x="48" y="48" width="1104" height="534" rx="12" fill="none" stroke="${colors.primary}" stroke-width="1" opacity="0.2"/>
  <!-- Tier badge -->
  <rect x="460" y="70" width="280" height="32" rx="16" fill="${colors.accent}"/>
  <text x="600" y="92" text-anchor="middle" fill="${colors.primary}" font-family="Inter, sans-serif" font-size="13" font-weight="700" letter-spacing="3">${tierLabel} PROGRAM</text>
  <!-- Academy -->
  <text x="600" y="140" text-anchor="middle" fill="${colors.primary}" font-family="Inter, sans-serif" font-size="13" font-weight="600" letter-spacing="3">NP MARKETING ACADEMY</text>
  <!-- Title -->
  <text x="600" y="185" text-anchor="middle" fill="#111827" font-family="Georgia, serif" font-size="36" font-weight="700">Program Certificate</text>
  <!-- Presented to -->
  <text x="600" y="230" text-anchor="middle" fill="#9ca3af" font-family="Inter, sans-serif" font-size="12" letter-spacing="2">PRESENTED TO</text>
  <!-- Name -->
  <text x="600" y="280" text-anchor="middle" fill="#111827" font-family="Georgia, serif" font-size="38" font-weight="700">${escapeXml(name)}</text>
  <!-- Line -->
  <line x1="300" y1="300" x2="900" y2="300" stroke="${colors.primary}" stroke-width="1" opacity="0.2"/>
  <!-- For completing -->
  <text x="600" y="340" text-anchor="middle" fill="#9ca3af" font-family="Inter, sans-serif" font-size="12" letter-spacing="2">FOR EARNING THE CREDENTIAL</text>
  <!-- Certificate title -->
  <text x="600" y="385" text-anchor="middle" fill="${colors.primary}" font-family="Georgia, serif" font-size="28" font-weight="700">${escapeXml(cert.certificateTitle)}</text>
  <!-- Program name -->
  <text x="600" y="420" text-anchor="middle" fill="#6b7280" font-family="Inter, sans-serif" font-size="16">${escapeXml(cert.programName)} · ${cert.coursesCompleted} courses · ${cert.totalMinutes} min</text>
  <!-- Footer -->
  <line x1="100" y1="480" x2="1100" y2="480" stroke="#e5e7eb" stroke-width="1"/>
  <text x="200" y="515" text-anchor="middle" fill="#9ca3af" font-family="Inter, sans-serif" font-size="11" letter-spacing="1">CERTIFICATE</text>
  <text x="200" y="540" text-anchor="middle" fill="#374151" font-family="Inter, sans-serif" font-size="14" font-weight="500">${escapeXml(cert.certificateNumber)}</text>
  <text x="600" y="515" text-anchor="middle" fill="#9ca3af" font-family="Inter, sans-serif" font-size="11" letter-spacing="1">DATE ISSUED</text>
  <text x="600" y="540" text-anchor="middle" fill="#374151" font-family="Inter, sans-serif" font-size="14" font-weight="500">${dateStr}</text>
  <text x="1000" y="515" text-anchor="middle" fill="#9ca3af" font-family="Inter, sans-serif" font-size="11" letter-spacing="1">ISSUED BY</text>
  <text x="1000" y="540" text-anchor="middle" fill="#374151" font-family="Inter, sans-serif" font-size="14" font-weight="500">NP Sprout</text>
</svg>`;

    return new NextResponse(svg, {
      headers: {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (error) {
    console.error('Error generating program OG image:', error);
    return new NextResponse('Error', { status: 500 });
  }
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
