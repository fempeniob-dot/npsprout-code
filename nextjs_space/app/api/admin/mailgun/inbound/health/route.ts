export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { getBucketConfig } from '@/lib/aws-config';
import { mailgunConfig } from '@/lib/mailgun/inbound';

// GET /api/admin/mailgun/inbound/health — app-side diagnostics only.
// This reflects whether OUR app can receive & persist mail; it does NOT verify
// Mailgun's own delivery (that requires a real inbound test email).
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  const cfg = mailgunConfig();
  const checks: { key: string; label: string; ok: boolean; detail: string }[] = [];

  // Route availability (this route responding proves the app is up).
  checks.push({ key: 'route', label: 'Webhook route deployed', ok: true, detail: 'POST /api/webhooks/mailgun/inbound is registered.' });

  // Config.
  checks.push({ key: 'enabled', label: 'Inbound receiving enabled', ok: cfg.enabled, detail: cfg.enabled ? 'MAILGUN_INBOUND_ENABLED=true' : 'MAILGUN_INBOUND_ENABLED is not true.' });
  checks.push({ key: 'signing_key', label: 'Signing key configured', ok: cfg.signingKeyConfigured, detail: cfg.signingKeyConfigured ? 'A webhook signing key is present.' : 'MAILGUN_WEBHOOK_SIGNING_KEY is missing.' });

  // DB connectivity.
  let dbOk = false;
  let dbDetail = '';
  try {
    await prisma.mailgunInboundMessage.count();
    dbOk = true;
    dbDetail = 'Database reachable; inbound tables present.';
  } catch (e) {
    dbDetail = e instanceof Error ? e.message : 'Database error.';
  }
  checks.push({ key: 'database', label: 'Database connectivity', ok: dbOk, detail: dbDetail });

  // Storage connectivity (config presence only — no object write on a health poll).
  const { bucketName } = getBucketConfig();
  checks.push({ key: 'storage', label: 'Attachment storage configured', ok: !!bucketName, detail: bucketName ? 'Private storage bucket configured.' : 'Storage bucket is not configured.' });

  // Ingestion freshness.
  const [lastSuccess, lastFail] = await Promise.all([
    prisma.mailgunInboundMessage.findFirst({ where: { processingStatus: 'processed' }, orderBy: { processedAt: 'desc' }, select: { processedAt: true } }),
    prisma.mailgunInboundEvent.findFirst({ where: { status: 'error' }, orderBy: { createdAt: 'desc' }, select: { createdAt: true, eventType: true } }),
  ]);

  const overall = checks.every((c) => c.ok);
  return NextResponse.json({
    healthy: overall,
    maxSizeMb: cfg.maxSizeMb,
    checks,
    lastSuccessAt: lastSuccess?.processedAt ?? null,
    lastFailureAt: lastFail?.createdAt ?? null,
    note: 'This reports application health only. Confirming end-to-end delivery requires sending a real inbound test email through Mailgun.',
  });
}
