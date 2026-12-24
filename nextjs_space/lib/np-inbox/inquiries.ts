import { prisma } from '@/lib/db';

/**
 * Website inquiries = leads captured by the "Contact us" form on a member's
 * generated website (Lead.type = 'form', source = 'website'). The NP works them
 * as a small kanban: New → Contacted → Scheduled → Closed, with an Archived lane.
 * Replies are sent through the provisioned-mailbox email system.
 */

export const INQUIRY_STAGES = ['new', 'contacted', 'scheduled', 'closed', 'archived'] as const;
export type InquiryStage = (typeof INQUIRY_STAGES)[number];

export const STAGE_LABEL: Record<InquiryStage, string> = {
  new: 'New',
  contacted: 'Contacted',
  scheduled: 'Scheduled',
  closed: 'Closed',
  archived: 'Archived',
};

export function asStage(v: unknown): InquiryStage {
  const s = String(v || '').toLowerCase();
  return (INQUIRY_STAGES as readonly string[]).includes(s) ? (s as InquiryStage) : 'new';
}

export interface InquiryItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  stage: InquiryStage;
  source: string | null;
  sourceDetail: string | null;
  notes: string | null;
  lastContactedAt: string | null;
  createdAt: string;
}

const SELECT = {
  id: true, name: true, email: true, phone: true, message: true, stage: true,
  source: true, sourceDetail: true, notes: true, lastContactedAt: true, createdAt: true,
} as const;

function toItem(l: {
  id: string; name: string | null; email: string | null; phone: string | null; message: string | null;
  stage: string; source: string | null; sourceDetail: string | null; notes: string | null;
  lastContactedAt: Date | null; createdAt: Date;
}): InquiryItem {
  return {
    id: l.id,
    name: l.name || 'Website visitor',
    email: l.email,
    phone: l.phone,
    message: l.message,
    stage: asStage(l.stage),
    source: l.source,
    sourceDetail: l.sourceDetail,
    notes: l.notes,
    lastContactedAt: l.lastContactedAt ? l.lastContactedAt.toISOString() : null,
    createdAt: l.createdAt.toISOString(),
  };
}

/** All website inquiries for a user, grouped by stage. */
export async function listInquiries(userId: string): Promise<{ items: InquiryItem[]; counts: Record<InquiryStage, number> }> {
  const rows = await prisma.lead.findMany({
    where: { userId, source: 'website' },
    orderBy: { createdAt: 'desc' },
    take: 500,
    select: SELECT,
  });
  const items = rows.map(toItem);
  const counts = { new: 0, contacted: 0, scheduled: 0, closed: 0, archived: 0 } as Record<InquiryStage, number>;
  for (const i of items) counts[i.stage]++;
  return { items, counts };
}

export async function getInquiry(userId: string, id: string): Promise<InquiryItem | null> {
  const row = await prisma.lead.findFirst({ where: { id, userId, source: 'website' }, select: SELECT });
  return row ? toItem(row) : null;
}

/** Count brand-new (unworked) inquiries, for the notification bell. */
export async function newInquiryCount(userId: string): Promise<number> {
  return prisma.lead.count({ where: { userId, source: 'website', stage: 'new' } });
}
