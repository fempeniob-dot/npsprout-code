/**
 * Handwrite.io helpers shared by the send route, the status-sync job and the gate.
 * Docs: https://handwrite.io/docs — `GET /v1/order/:id` returns
 * { status: processing|written|complete|problem|cancelled, environment: test|live, ... }.
 */
import { prisma } from '@/lib/db';

export const HANDWRITE_BASE = 'https://api.handwrite.io/v1';
export const HANDWRITE_RECIPIENTS_PER_ORDER = 10;

/** Stationery offered for Introductions (launch set). Calm Thank You is parked. */
export const INTRO_STATIONERY_IDS = ['5ee796dedb3dce23d4c19edf', '5dc30239bc08d20016f1ec27'];

export type HandwriteOrderStatus = 'processing' | 'written' | 'complete' | 'problem' | 'cancelled';

export interface HandwriteOrder {
  _id?: string;
  id?: string;
  status?: HandwriteOrderStatus | string;
  environment?: 'test' | 'live' | string;
  proofs?: string[];
  trackingNumber?: string;
  updatedAt?: string;
}

/** Map a Handwrite order status onto our MailCampaign.status vocabulary. */
export function mapHandwriteStatus(hw: string | undefined, environment?: string): string | null {
  switch ((hw ?? '').toLowerCase()) {
    case 'processing':
      return environment === 'test' ? 'test' : 'processing';
    case 'written':
      return 'written';
    case 'complete':
      return 'mailed';
    case 'problem':
      return 'problem';
    case 'cancelled':
      return 'cancelled';
    default:
      return null;
  }
}

export async function fetchOrder(orderId: string, apiKey: string, fetchImpl: typeof fetch = fetch): Promise<HandwriteOrder | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetchImpl(`${HANDWRITE_BASE}/order/${encodeURIComponent(orderId)}`, {
      headers: { authorization: apiKey },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as HandwriteOrder;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Sandbox flag lives in AdminConfig.mail_sandbox (default: true until staff flip it).
 * In sandbox, cards are submitted with the test key path, saved as status "test",
 * and never deduct credits.
 */
export async function isMailSandbox(): Promise<boolean> {
  try {
    const cfg = await prisma.adminConfig.findUnique({ where: { key: 'mail_sandbox' } });
    if (!cfg) return true;
    const v = cfg.value as unknown;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'string') return v !== 'false' && v !== '0';
    return Boolean(v);
  } catch {
    return true;
  }
}

/** Handwrite test keys are prefixed `test_`; a test key always means sandbox. */
export function keyIsTest(apiKey: string | undefined): boolean {
  return !apiKey || apiKey.startsWith('test_');
}

export function currentQuarter(d = new Date()): string {
  return `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
}

export function quarterRange(quarter: string): { start: Date; end: Date } {
  const [y, q] = quarter.split('-Q').map(Number);
  const start = new Date(Date.UTC(y, (q - 1) * 3, 1));
  const end = new Date(Date.UTC(y, q * 3, 1));
  return { start, end };
}
