export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';
import { logAdminAction } from '@/lib/admin/audit';
import { inboundMailLive } from '@/lib/outreach/reply-address';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const configs = await prisma.adminConfig.findMany({ orderBy: { category: 'asc' } });

    // Group by category
    const grouped: Record<string, Array<{ key: string; value: any; label: string | null }>> = {};
    configs.forEach(c => {
      if (!grouped[c.category]) grouped[c.category] = [];
      grouped[c.category].push({ key: c.key, value: c.value, label: c.label });
    });

    // Seed defaults if empty
    if (configs.length === 0) {
      const defaults = [
        { key: 'reengagement_enabled', value: true, category: 'reengagement', label: 'Enable Re-engagement Emails' },
        { key: 'reengagement_day_triggers', value: [3, 7, 14, 30, 60], category: 'reengagement', label: 'Day Triggers' },
        { key: 'market_scan_enabled', value: true, category: 'market_scan', label: 'Enable Weekly Market Scan' },
        { key: 'market_scan_radius_miles', value: 25, category: 'market_scan', label: 'Scan Radius (miles)' },
        { key: 'pt_freshness_reminder_days', value: 30, category: 'pt_freshness', label: 'PT Reminder Interval (days)' },
        { key: 'pt_freshness_enabled', value: true, category: 'pt_freshness', label: 'Enable PT Freshness Reminders' },
        { key: 'gbp_default_tone', value: 'professional', category: 'gbp_posts', label: 'Default GBP Post Tone' },
        { key: 'gbp_posts_enabled', value: true, category: 'gbp_posts', label: 'Enable GBP Post Generator' },
        { key: 'thanksio_enabled', value: false, category: 'thanksio', label: 'Enable Thanks.io Mail' },
        { key: 'thanksio_default_template', value: 'professional_intro', category: 'thanksio', label: 'Default Letter Template' },
        { key: 'apify_enabled', value: false, category: 'apify', label: 'Enable Apify Scraping' },
        { key: 'apify_scrape_radius', value: 30, category: 'apify', label: 'Competitor Scrape Radius (miles)' },
        { key: 'free_contact_limit', value: 15, category: 'limits', label: 'Free Plan Contact Limit' },
        { key: 'free_bio_limit', value: 5, category: 'limits', label: 'Free Plan Bio Generations/Month' },
      ];
      for (const d of defaults) {
        await prisma.adminConfig.upsert({
          where: { key: d.key },
          update: {},
          create: { key: d.key, value: d.value as any, category: d.category, label: d.label },
        });
        if (!grouped[d.category]) grouped[d.category] = [];
        grouped[d.category].push({ key: d.key, value: d.value, label: d.label });
      }
    }

    // API key status
    const apiStatus = {
      thanksio: !!process.env.THANKSIO_API_KEY,
      apify: !!process.env.APIFY_API_TOKEN,
      googlePlaces: !!process.env.GOOGLE_PLACES_API_KEY,
      abacusAi: !!process.env.ABACUSAI_API_KEY,
      serper: !!process.env.SERPER_API_KEY,
      handwrite: !!process.env.HANDWRITE_API_KEY,
      inboundMail: !!process.env.LISTING_MAIL_DOMAIN && (!!process.env.LISTING_MAIL_SECRET || !!process.env.FORWARD_EMAIL_API_TOKEN),
      forwardEmail: !!process.env.FORWARD_EMAIL_API_TOKEN,
      inboundMailLive: await inboundMailLive(),
    };

    // Notification types summary
    const notifEnvVars = Object.entries(process.env)
      .filter(([k]) => k.startsWith('NOTIF_ID_'))
      .map(([k, v]) => ({ key: k, id: v }));

    return NextResponse.json({ configs: grouped, apiStatus, notifications: notifEnvVars });
  } catch (error) {
    console.error('Admin config error:', error);
    return NextResponse.json({ error: 'Failed to fetch config' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { key, value } = await req.json();
    if (!key) return NextResponse.json({ error: 'key required' }, { status: 400 });

    const before = await prisma.adminConfig.findUnique({ where: { key }, select: { value: true, label: true } });
    const updated = await prisma.adminConfig.update({
      where: { key },
      data: { value: value as any },
    });
    if (JSON.stringify(before?.value) !== JSON.stringify(value)) {
      await logAdminAction({ id: admin.id, email: admin.email, name: admin.name }, {
        action: 'config.update', targetType: 'config', targetId: key,
        summary: `Changed setting “${before?.label || key}”`,
        meta: { key, from: before?.value ?? null, to: value ?? null },
      });
    }

    return NextResponse.json({ success: true, config: updated });
  } catch (error) {
    console.error('Admin config update error:', error);
    return NextResponse.json({ error: 'Failed to update config' }, { status: 500 });
  }
}
