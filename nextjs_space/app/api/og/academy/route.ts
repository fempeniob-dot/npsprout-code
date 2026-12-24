export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';

export async function GET() {
  const svg = `<svg width="1200" height="630" xmlns="https://placehold.co/1200x600/e2e8f0/1e293b?text=An_SVG_image_with_a_linear_gradient_background_tra">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#074469;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#0a5a8a;stop-opacity:1" />
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#22c55e;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#059669;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <!-- Decorative circles -->
  <circle cx="1100" cy="100" r="200" fill="white" opacity="0.03"/>
  <circle cx="100" cy="530" r="150" fill="white" opacity="0.03"/>
  <!-- Badge -->
  <rect x="60" y="60" width="220" height="36" rx="18" fill="white" opacity="0.15"/>
  <text x="170" y="84" text-anchor="middle" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" letter-spacing="1">NP MARKETING ACADEMY</text>
  <!-- Main title -->
  <text x="60" y="170" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="48" font-weight="800" letter-spacing="-1">Free Marketing Courses</text>
  <text x="60" y="230" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="48" font-weight="800" letter-spacing="-1">Built for PMHNPs</text>
  <!-- Description -->
  <text x="60" y="290" fill="white" opacity="0.7" font-family="system-ui, sans-serif" font-size="20">10 courses. 40 lessons. Real scripts and strategies.</text>
  <text x="60" y="320" fill="white" opacity="0.7" font-family="system-ui, sans-serif" font-size="20">Grow your private practice in 15 minutes a day.</text>
  <!-- Course pills -->
  <rect x="60" y="370" width="180" height="32" rx="16" fill="white" opacity="0.12"/>
  <text x="150" y="391" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="12" font-weight="500">Referral Relationships</text>
  <rect x="255" y="370" width="150" height="32" rx="16" fill="white" opacity="0.12"/>
  <text x="330" y="391" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="12" font-weight="500">Getting Reviews</text>
  <rect x="420" y="370" width="175" height="32" rx="16" fill="white" opacity="0.12"/>
  <text x="507" y="391" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="12" font-weight="500">Psychology Today</text>
  <rect x="610" y="370" width="165" height="32" rx="16" fill="white" opacity="0.12"/>
  <text x="692" y="391" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="12" font-weight="500">Community Groups</text>
  <rect x="60" y="415" width="190" height="32" rx="16" fill="white" opacity="0.12"/>
  <text x="155" y="436" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="12" font-weight="500">Building Your Brand</text>
  <rect x="265" y="415" width="165" height="32" rx="16" fill="white" opacity="0.12"/>
  <text x="347" y="436" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="12" font-weight="500">Practice Website</text>
  <rect x="445" y="415" width="195" height="32" rx="16" fill="white" opacity="0.12"/>
  <text x="542" y="436" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="12" font-weight="500">Analytics for Clinicians</text>
  <!-- CTA -->
  <rect x="60" y="490" width="260" height="50" rx="25" fill="url(#accent)"/>
  <text x="190" y="521" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="17" font-weight="700">Start Learning Free →</text>
  <!-- Bottom brand -->
  <text x="60" y="600" fill="white" opacity="0.4" font-family="system-ui, sans-serif" font-size="13" font-weight="500">NP Sprout — Practice Growth for PMHNPs</text>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  });
}
