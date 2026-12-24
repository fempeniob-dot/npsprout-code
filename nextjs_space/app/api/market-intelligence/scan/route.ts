export const dynamic = 'force-dynamic';

import { siteUrl } from '@/lib/site-url';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

/**
 * POST /api/market-intelligence/scan
 * Called by scheduled task weekly. Scans each user's local market for changes.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body?.authToken !== process.env.ABACUSAI_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const googleApiKey = process.env.GOOGLE_PLACES_API_KEY;
    if (!googleApiKey) {
      return NextResponse.json({ error: 'Google Places API key not configured' }, { status: 500 });
    }

    // Get users with a ZIP code in their practice profile
    const targetUserId = body?.userId;
    const profiles = targetUserId
      ? await prisma.practiceProfile.findMany({ where: { userId: targetUserId, zipCode: { not: null } } })
      : await prisma.practiceProfile.findMany({ where: { zipCode: { not: null } } });

    const results: Array<{ userId: string; zip: string; alerts: number; error?: string }> = [];

    for (const profile of profiles) {
      if (!profile.zipCode) continue;

      try {
        // Check notification preferences
        const pref = await prisma.notificationPreference.findUnique({
          where: { userId: profile.userId },
        });
        if (pref && !pref.marketAlerts) continue;

        // Get the last snapshot for comparison
        const lastSnapshot = await prisma.marketSnapshot.findFirst({
          where: { userId: profile.userId, zipCode: profile.zipCode },
          orderBy: { scannedAt: 'desc' },
        });

        // Search Google Places for mental health providers
        const geoRes = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?address=${profile.zipCode}&key=${googleApiKey}`
        );
        const geoData = await geoRes.json();
        const location = geoData?.results?.[0]?.geometry?.location;

        if (!location) {
          results.push({ userId: profile.userId, zip: profile.zipCode, alerts: 0, error: 'Geocode failed' });
          continue;
        }

        // Search for mental health practitioners nearby
        const placesRes = await fetch(
          `https://maps.googleapis.com/maps/api/place/nearbysearch/json?` +
          `location=${location.lat},${location.lng}&radius=16093&type=doctor` +
          `&keyword=psychiatrist+therapist+mental+health+counselor&key=${googleApiKey}`
        );
        const placesData = await placesRes.json();
        const providers = placesData?.results || [];
        const providerNames = providers.map((p: any) => p.name).slice(0, 50);
        const providerCount = providers.length;

        // Save new snapshot
        await prisma.marketSnapshot.create({
          data: {
            userId: profile.userId,
            zipCode: profile.zipCode,
            providerCount,
            providerNames: providerNames,
            scannedAt: new Date(),
          },
        });

        // Compare with last snapshot to generate alerts
        const alerts: Array<{ type: string; title: string; description: string; severity: string }> = [];

        if (lastSnapshot) {
          const prevNames = Array.isArray(lastSnapshot.providerNames) ? lastSnapshot.providerNames as string[] : [];
          const newProviders = providerNames.filter((n: string) => !prevNames.includes(n));
          const closedProviders = prevNames.filter((n: string) => !providerNames.includes(n));
          const countDiff = providerCount - lastSnapshot.providerCount;

          if (newProviders.length > 0) {
            alerts.push({
              type: 'new_provider',
              title: `${newProviders.length} new provider${newProviders.length > 1 ? 's' : ''} near ${profile.zipCode}`,
              description: `New: ${newProviders.slice(0, 3).join(', ')}${newProviders.length > 3 ? ` and ${newProviders.length - 3} more` : ''}`,
              severity: 'warning',
            });
          }

          if (closedProviders.length > 0) {
            alerts.push({
              type: 'provider_closed',
              title: `${closedProviders.length} provider${closedProviders.length > 1 ? 's' : ''} may have closed near ${profile.zipCode}`,
              description: `No longer found: ${closedProviders.slice(0, 3).join(', ')}. This could be an opportunity to fill the gap.`,
              severity: 'info',
            });
          }

          if (Math.abs(countDiff) >= 3 && !newProviders.length && !closedProviders.length) {
            alerts.push({
              type: 'density_change',
              title: `Provider density ${countDiff > 0 ? 'increased' : 'decreased'} near ${profile.zipCode}`,
              description: `Provider count changed from ${lastSnapshot.providerCount} to ${providerCount} (${countDiff > 0 ? '+' : ''}${countDiff}).`,
              severity: countDiff < 0 ? 'info' : 'warning',
            });
          }
        } else {
          // First scan — just record baseline
          alerts.push({
            type: 'baseline',
            title: `Market baseline established for ${profile.zipCode}`,
            description: `Found ${providerCount} mental health providers near your practice. We'll track changes weekly.`,
            severity: 'info',
          });
        }

        // Store alerts
        for (const alert of alerts) {
          await prisma.marketAlert.create({
            data: {
              userId: profile.userId,
              type: alert.type,
              title: alert.title,
              description: alert.description,
              zipCode: profile.zipCode,
              severity: alert.severity,
            },
          });
        }

        // Send email notification for high-severity alerts
        const highAlerts = alerts.filter(a => a.severity === 'warning');
        if (highAlerts.length > 0 && process.env.NOTIF_ID_MARKET_INTELLIGENCE_ALERT) {
          const user = await prisma.user.findUnique({ where: { id: profile.userId }, select: { email: true, name: true } });
          if (user?.email) {
            const appUrl = siteUrl();
            const alertHtml = highAlerts.map(a => `<li><strong>${a.title}</strong><br/>${a.description}</li>`).join('');
            await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                deployment_token: process.env.ABACUSAI_API_KEY,
                app_id: process.env.WEB_APP_ID,
                notification_id: process.env.NOTIF_ID_MARKET_INTELLIGENCE_ALERT,
                subject: `Market Alert: ${highAlerts[0].title}`,
                body: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
                  <h2 style="color:#074469;">Market Intelligence Alert</h2>
                  <p>Hi ${user.name?.split(' ')[0] || 'there'},</p>
                  <p>Our weekly market scan detected changes near your practice:</p>
                  <ul style="margin:16px 0;">${alertHtml}</ul>
                  <p style="text-align:center;margin:24px 0;"><a href="${appUrl}/market-intelligence" style="display:inline-block;padding:12px 28px;background:#074469;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">View Market Intelligence</a></p>
                </div>`,
                is_html: true,
                recipient_email: user.email,
                sender_email: `noreply@${new URL(appUrl).hostname}`,
                sender_alias: 'NP Sprout',
              }),
            }).catch(() => {});
          }
        }

        results.push({ userId: profile.userId, zip: profile.zipCode, alerts: alerts.length });
      } catch (err) {
        results.push({ userId: profile.userId, zip: profile.zipCode, alerts: 0, error: String(err) });
      }
    }

    return NextResponse.json({ success: true, scanned: results.length, results });
  } catch (error) {
    console.error('Market scan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
