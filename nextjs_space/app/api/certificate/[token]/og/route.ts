export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// Generates a certificate OG image as SVG → converted to PNG-like display
// Returns an HTML page that renders as a social preview card image
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const certificate = await prisma.certificate.findUnique({
      where: { shareToken: (await params).token },
      include: {
        user: { select: { name: true } },
        course: { select: { title: true, certificateTitle: true } },
      },
    });

    if (!certificate) {
      return new NextResponse('Not found', { status: 404 });
    }

    const name = certificate.user.name || 'Healthcare Professional';
    const courseTitle = certificate.course.certificateTitle;
    const certNumber = certificate.certificateNumber;
    const dateStr = new Date(certificate.completedAt).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    });

    // Return SVG as image
    const svg = `<svg width="1200" height="630" xmlns="https://media.easy-peasy.ai/64f0f361-2b69-4e18-8757-faa138cf1d72/a0b35bd0-3f5e-46b0-af72-4e48b9b42a3c.png">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#074469;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#0a5a8a;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" rx="0"/>
  <!-- Inner card -->
  <rect x="40" y="40" width="1120" height="550" rx="16" fill="white" opacity="0.97"/>
  <rect x="48" y="48" width="1104" height="534" rx="12" fill="none" stroke="#074469" stroke-width="1" opacity="0.2"/>
  <!-- Top banner -->
  <rect x="40" y="40" width="1120" height="80" rx="16" fill="#074469"/>
  <rect x="40" y="100" width="1120" height="20" fill="#074469"/>
  <!-- Academy name -->
  <text x="600" y="90" text-anchor="middle" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="18" font-weight="600" letter-spacing="3">NP MARKETING ACADEMY</text>
  <!-- Certificate title -->
  <text x="600" y="175" text-anchor="middle" fill="#074469" font-family="Georgia, serif" font-size="32" font-weight="700">Certificate of Completion</text>
  <!-- Divider -->
  <line x1="450" y1="200" x2="750" y2="200" stroke="#074469" stroke-width="1" opacity="0.3"/>
  <!-- Presented to -->
  <text x="600" y="240" text-anchor="middle" fill="#9ca3af" font-family="system-ui, sans-serif" font-size="14" letter-spacing="2">PRESENTED TO</text>
  <!-- Name -->
  <text x="600" y="285" text-anchor="middle" fill="#111827" font-family="Georgia, serif" font-size="36" font-weight="700">${escapeXml(name)}</text>
  <!-- Course label -->
  <text x="600" y="330" text-anchor="middle" fill="#9ca3af" font-family="system-ui, sans-serif" font-size="14" letter-spacing="2">FOR COMPLETING</text>
  <!-- Course title -->
  <text x="600" y="370" text-anchor="middle" fill="#074469" font-family="system-ui, sans-serif" font-size="22" font-weight="600">${escapeXml(courseTitle)}</text>
  <!-- Bottom info -->
  <line x1="100" y1="440" x2="1100" y2="440" stroke="#e5e7eb" stroke-width="1"/>
  <text x="250" y="475" text-anchor="middle" fill="#9ca3af" font-family="system-ui, sans-serif" font-size="11" letter-spacing="1">CERTIFICATE</text>
  <text x="250" y="500" text-anchor="middle" fill="#374151" font-family="system-ui, sans-serif" font-size="14" font-weight="500">${escapeXml(certNumber)}</text>
  <text x="600" y="475" text-anchor="middle" fill="#9ca3af" font-family="system-ui, sans-serif" font-size="11" letter-spacing="1">COMPLETED</text>
  <text x="600" y="500" text-anchor="middle" fill="#374151" font-family="system-ui, sans-serif" font-size="14" font-weight="500">${escapeXml(dateStr)}</text>
  <text x="950" y="475" text-anchor="middle" fill="#9ca3af" font-family="system-ui, sans-serif" font-size="11" letter-spacing="1">ISSUED BY</text>
  <text x="950" y="500" text-anchor="middle" fill="#374151" font-family="system-ui, sans-serif" font-size="14" font-weight="500">NP Sprout</text>
  <!-- CTA banner -->
  <rect x="300" y="530" width="600" height="40" rx="20" fill="#074469" opacity="0.9"/>
  <text x="600" y="556" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="15" font-weight="600">🎓 Get Certified Free → NP Marketing Academy</text>
</svg>`;

    return new NextResponse(svg, {
      headers: {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
      },
    });
  } catch (error) {
    console.error('Error generating OG image:', error);
    return new NextResponse('Error', { status: 500 });
  }
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
