export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';

export async function GET() {
  const svg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#065f46;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#059669;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <!-- Decorative circles -->
  <circle cx="1100" cy="100" r="200" fill="white" opacity="0.03"/>
  <circle cx="100" cy="530" r="150" fill="white" opacity="0.03"/>
  <!-- Badge -->
  <rect x="60" y="60" width="280" height="36" rx="18" fill="white" opacity="0.15"/>
  <text x="200" y="84" text-anchor="middle" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" letter-spacing="1">RESEARCH-BACKED DESIGN</text>
  <!-- Main title -->
  <text x="60" y="170" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="46" font-weight="800" letter-spacing="-1">Every Course Built on</text>
  <text x="60" y="230" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="46" font-weight="800" letter-spacing="-1">Clinical Evidence &amp;</text>
  <text x="60" y="290" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="46" font-weight="800" letter-spacing="-1">Learning Science</text>
  <!-- Description -->
  <text x="60" y="345" fill="white" opacity="0.7" font-family="system-ui, sans-serif" font-size="20">The research, pedagogical methods, and design principles</text>
  <text x="60" y="375" fill="white" opacity="0.7" font-family="system-ui, sans-serif" font-size="20">behind the NP Marketing Academy curriculum.</text>
  <!-- Stat pills -->
  <rect x="60" y="420" width="170" height="70" rx="14" fill="white" opacity="0.1"/>
  <text x="145" y="452" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="28" font-weight="800">6</text>
  <text x="145" y="475" text-anchor="middle" fill="white" opacity="0.6" font-family="system-ui, sans-serif" font-size="11" font-weight="500" letter-spacing="0.5">RESEARCH AREAS</text>
  <rect x="250" y="420" width="170" height="70" rx="14" fill="white" opacity="0.1"/>
  <text x="335" y="452" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="28" font-weight="800">6</text>
  <text x="335" y="475" text-anchor="middle" fill="white" opacity="0.6" font-family="system-ui, sans-serif" font-size="11" font-weight="500" letter-spacing="0.5">TEACHING METHODS</text>
  <rect x="440" y="420" width="170" height="70" rx="14" fill="white" opacity="0.1"/>
  <text x="525" y="452" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="28" font-weight="800">20+</text>
  <text x="525" y="475" text-anchor="middle" fill="white" opacity="0.6" font-family="system-ui, sans-serif" font-size="11" font-weight="500" letter-spacing="0.5">CITATIONS</text>
  <!-- CTA -->
  <rect x="60" y="520" width="260" height="50" rx="25" fill="white"/>
  <text x="190" y="551" text-anchor="middle" fill="#065f46" font-family="system-ui, sans-serif" font-size="17" font-weight="700">See the Research \u2192</text>
  <!-- Bottom brand -->
  <text x="60" y="600" fill="white" opacity="0.4" font-family="system-ui, sans-serif" font-size="13" font-weight="500">NP Sprout \u2014 Evidence-Based Education for PMHNPs</text>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  });
}
