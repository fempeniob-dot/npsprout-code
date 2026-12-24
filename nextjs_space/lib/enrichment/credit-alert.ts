/**
 * Admin email when the monthly web-search (Serper) budget runs low.
 * Sent at most ONCE per month per threshold (warning % and 100%), claimed via a
 * unique AdminConfig key so parallel searches can't send duplicates. Never throws.
 */
import { prisma } from '@/lib/db';
import { SERPER_COST_PER_SEARCH } from './config';
import { monthKey } from './spend';

const OWNER_FALLBACK_EMAIL = 'fane.empenio@npcollaborator.com';

export function creditsLeft(capUsd: number, spentUsd: number): number {
  return Math.max(0, Math.floor((capUsd - spentUsd + 1e-9) / SERPER_COST_PER_SEARCH));
}

function appOrigin() {
  return (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
}

function hostSender(): string | undefined {
  try {
    const host = appOrigin() ? new URL(appOrigin()).hostname : '';
    if (host && host.includes('.') && host !== 'localhost') return `noreply@${host}`;
  } catch { /* platform default sender */ }
  return undefined;
}

// Keys already claimed by this process — skips a DB round-trip on every later search.
const claimedHere = new Set<string>();

async function claim(key: string): Promise<boolean> {
  if (claimedHere.has(key)) return false;
  claimedHere.add(key);
  try {
    await prisma.adminConfig.create({ data: { key, value: new Date().toISOString(), category: 'enrichment_alerts', label: 'Search credit alert sent' } });
    return true;
  } catch (e: any) {
    if (e?.code === 'P2002') return false; // already sent this month
    throw e;
  }
}

export async function notifySearchCredits(input: { provider: string; thresholdPct: number; spentUsd: number; capUsd: number }): Promise<void> {
  const notificationId = process.env.NOTIF_ID_SEARCH_CREDITS_RUNNING_LOW;
  if (!notificationId || !process.env.ABACUSAI_API_KEY) return;
  const month = monthKey();
  const key = `${input.provider}_credit_alert_${month}_${input.thresholdPct}`;
  try {
    if (!(await claim(key))) return;
    const left = creditsLeft(input.capUsd, input.spentUsd);
    const remainingUsd = Math.max(0, input.capUsd - input.spentUsd);
    const atCap = input.thresholdPct >= 100;
    const subject = atCap
      ? `Web-search credits used up for ${month} — lead enrichment searches paused`
      : `Web-search credits at ${input.thresholdPct}% for ${month} — ${left.toLocaleString('en-US')} searches left`;
    const settingsUrl = `${appOrigin()}/admin/config`;
    const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#181e25">
<h2 style="margin:0 0 12px;border-bottom:2px solid ${atCap ? '#dc2626' : '#d97706'};padding-bottom:8px">${atCap ? 'Monthly search cap reached' : 'Search credits running low'}</h2>
<div style="background:#f9fafb;padding:16px 20px;border-radius:8px;margin:16px 0">
<p style="margin:6px 0"><strong>Month:</strong> ${month}</p>
<p style="margin:6px 0"><strong>Spent:</strong> $${input.spentUsd.toFixed(2)} of the $${input.capUsd.toFixed(2)} monthly cap</p>
<p style="margin:6px 0"><strong>Credits left this month:</strong> ${left.toLocaleString('en-US')} searches (about $${remainingUsd.toFixed(2)})</p>
</div>
<p style="font-size:14px;line-height:1.5">${atCap
      ? 'New web searches for contact enrichment and Discover pre-enrichment are skipped until the 1st of next month. Practice-website crawls and NPI checks keep running at no cost.'
      : 'Searches continue until the cap is reached. After that, only free website crawls and NPI checks run until next month.'}</p>
<p style="font-size:14px;line-height:1.5">To change the cap, open <a href="${settingsUrl}" style="color:#23864f">Admin → Settings → Contact enrichment</a>.</p>
<p style="font-size:12px;color:#666">You'll get at most one of these per threshold each month.</p>
</div>`;

    const admins = await prisma.user.findMany({ where: { role: 'admin' }, select: { email: true } });
    const recipients = Array.from(new Set(admins.map((a) => a.email).filter((e): e is string => Boolean(e))));
    if (!recipients.length) recipients.push(OWNER_FALLBACK_EMAIL);

    const results = await Promise.all(recipients.map(async (recipient) => {
      const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
        body: JSON.stringify({
          app_id: process.env.WEB_APP_ID,
          notification_id: notificationId,
          subject, body: html, is_html: true,
          recipient_email: recipient,
          sender_email: hostSender(),
          sender_alias: 'NP Sprout',
        }),
      });
      const json = await res.json().catch(() => ({}));
      return Boolean(json?.success || json?.notification_disabled);
    }));
    // Nothing delivered (API down) → release the claim so the next search retries.
    if (!results.some(Boolean)) {
      claimedHere.delete(key);
      await prisma.adminConfig.delete({ where: { key } }).catch(() => {});
    }
  } catch (e) {
    console.error('[enrichment] credit alert failed', e instanceof Error ? e.message : e);
    claimedHere.delete(key);
    await prisma.adminConfig.delete({ where: { key } }).catch(() => {});
  }
}
