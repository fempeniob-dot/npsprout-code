export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

// GET /api/admin/mailgun/inbound/summary — overview stats + time-series for charts.
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const since = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const [total, processed, received, failed, rejected, duplicate, today, attachmentCount, lastSuccess, lastFail, recentMessages, latencyRows] = await Promise.all([
    prisma.mailgunInboundMessage.count(),
    prisma.mailgunInboundMessage.count({ where: { processingStatus: 'processed' } }),
    prisma.mailgunInboundMessage.count({ where: { processingStatus: 'received' } }),
    prisma.mailgunInboundMessage.count({ where: { processingStatus: 'failed' } }),
    prisma.mailgunInboundEvent.count({ where: { eventType: { in: ['rejected', 'signature_failed'] } } }),
    prisma.mailgunInboundMessage.count({ where: { processingStatus: 'duplicate' } }),
    prisma.mailgunInboundMessage.count({ where: { receivedAt: { gte: startOfToday } } }),
    prisma.mailgunInboundAttachment.count(),
    prisma.mailgunInboundMessage.findFirst({ where: { processingStatus: 'processed' }, orderBy: { processedAt: 'desc' }, select: { processedAt: true } }),
    prisma.mailgunInboundEvent.findFirst({ where: { status: 'error' }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
    prisma.mailgunInboundMessage.findMany({ where: { receivedAt: { gte: since } }, select: { receivedAt: true, processingStatus: true } }),
    prisma.mailgunInboundMessage.findMany({ where: { processedAt: { not: null }, receivedAt: { gte: since } }, select: { receivedAt: true, processedAt: true }, take: 500, orderBy: { processedAt: 'desc' } }),
  ]);

  // Daily volume + failures (last 14 days).
  const byDay = new Map<string, { date: string; received: number; failed: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(startOfToday.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    byDay.set(key, { date: key, received: 0, failed: 0 });
  }
  for (const m of recentMessages) {
    const key = m.receivedAt.toISOString().slice(0, 10);
    const row = byDay.get(key);
    if (row) {
      row.received++;
      if (m.processingStatus === 'failed') row.failed++;
    }
  }

  const latencies = latencyRows
    .map((r) => (r.processedAt ? r.processedAt.getTime() - r.receivedAt.getTime() : null))
    .filter((n): n is number => n != null && n >= 0);
  const avgLatencyMs = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null;

  return NextResponse.json({
    stats: {
      total,
      processed,
      pending: received,
      failed,
      rejected,
      duplicate,
      today,
      attachmentCount,
      lastSuccessAt: lastSuccess?.processedAt ?? null,
      lastFailAt: lastFail?.createdAt ?? null,
      avgLatencyMs,
    },
    series: Array.from(byDay.values()),
  });
}
