export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

// Simulated handwriting styles (would come from real APIs)
const HANDWRITING_STYLES = {
  handwrite_io: [
    { id: 'hw_elegant', name: 'Elegant Script', preview: '/images/handwriting-elegant.svg' },
    { id: 'hw_casual', name: 'Casual Friendly', preview: '/images/handwriting-casual.svg' },
    { id: 'hw_professional', name: 'Professional Print', preview: '/images/handwriting-professional.svg' },
    { id: 'hw_classic', name: 'Classic Cursive', preview: '/images/handwriting-classic.svg' },
  ],
  thanks_io: [
    { id: 'th_warm', name: 'Warm & Personal', preview: '/images/handwriting-warm.svg' },
    { id: 'th_bold', name: 'Bold & Confident', preview: '/images/handwriting-bold.svg' },
    { id: 'th_neat', name: 'Neat Handwriting', preview: '/images/handwriting-neat.svg' },
    { id: 'th_natural', name: 'Natural Flow', preview: '/images/handwriting-natural.svg' },
  ],
};

const STATIONERY_OPTIONS = {
  handwrite_io: [
    { id: 'st_classic_white', name: 'Classic White', description: 'Clean, professional white card stock' },
    { id: 'st_cream_linen', name: 'Cream Linen', description: 'Warm cream with subtle linen texture' },
    { id: 'st_blue_border', name: 'Blue Border', description: 'White card with elegant blue border' },
    { id: 'st_botanical', name: 'Botanical', description: 'Soft floral accents on ivory' },
  ],
  thanks_io: [
    { id: 'st_th_white', name: 'Clean White', description: 'Simple, professional notecard' },
    { id: 'st_th_kraft', name: 'Kraft Natural', description: 'Natural kraft paper feel' },
    { id: 'st_th_modern', name: 'Modern Minimal', description: 'Sleek modern design' },
    { id: 'st_th_warm', name: 'Warm Greeting', description: 'Friendly, inviting design' },
  ],
};

// GET: Fetch handwriting styles + stationery options
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const service = searchParams.get('service') || 'handwrite_io';

    return NextResponse.json({
      styles: HANDWRITING_STYLES[service as keyof typeof HANDWRITING_STYLES] || [],
      stationery: STATIONERY_OPTIONS[service as keyof typeof STATIONERY_OPTIONS] || [],
    });
  } catch (error) {
    console.error('Error fetching handwriting options:', error);
    return NextResponse.json({ error: 'Failed to fetch options' }, { status: 500 });
  }
}

// Legacy simulator cannot consume real mail credits. Historical orders remain readable.
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ error: 'Use Send mail → Handwritten mail to review and submit a real introduction. This legacy simulator no longer charges credits.', href: '/referrals?tab=postcards' }, { status: 410 });
}
