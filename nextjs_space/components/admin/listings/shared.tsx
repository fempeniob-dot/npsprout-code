'use client';

import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Copy } from 'lucide-react';
import type { SubmissionPacket } from '@/lib/listings/submission-packet';

export type QueueRow = {
  packet?: SubmissionPacket; accountEmail?: string | null;
  id: string; userId: string; publisher: string; publisherName: string; tier: string | null; estMinutes: number | null; status: string; lane: string;
  assistRequestedAt: string | null; assistAssignee: string | null; assistNotes: string | null; npUpdate: string | null; npNote: string | null;
  profileUrl: string | null; markedLiveAt: string | null; updatedAt: string; lastSeenAt: string | null; ageDays: number | null; overdue: boolean; publisherPaused: boolean;
  np: { name: string; email: string; provisionedEmail?: string | null; provisionedEmailActive?: boolean; plan: string; memberSince: string; practiceName?: string | null; phone?: string | null; website?: string | null; bookingLink?: string | null; city?: string | null; states: string[]; completeness: number; hasHeadshot: boolean };
  trackedLink: string | null;
  assigneeUserId?: string | null; assignedAt?: string | null; mine?: boolean;
  /** Unread mail in the member's designated listings inbox for this directory (rep workspace only). */
  newMail?: number;
};
export type TeamRow = { id: string; name: string; email: string; active: boolean; eligible?: boolean; open: number };
export type AutoAssign = { enabled: boolean; delayHours: number };
export type ChecklistItem = {
  id: string; title: string; owner: string; blocks: string; estimate: string; steps: string[];
  links?: { label: string; href: string }[]; autoKey?: string; done: boolean; auto?: boolean; tickedButMissing?: boolean; note: string; at: string | null; by: string | null;
};
export type RegistryRow = { slug: string; name: string; tier: string; wave: number; lane: string; minPlan: string; cost: string; estMinutes: number; tosNote?: string; live: number };
export type AuditRow = { id: string; userId: string | null; email: string | null; name: string; credential: string | null; city: string | null; state: string | null; score: number; queries: number; createdAt: string; user?: { email: string; name: string | null } | null };
export type EventRow = { id: string; userId: string; publisher: string; publisherName: string; kind: string; fromStatus: string | null; toStatus: string | null; actor: string; actorType: string; note: string | null; createdAt: string; npName: string };
export type Blocker = { id: string; title: string; blocks: string; publishers: string[]; affectedPublishers: string[]; affectedRequests: number };
export type PublisherStat = { slug: string; name: string; tier: string; lane: string; paused: boolean; queued: number; inProgress: number; submitted: number; needsNp: number; live: number; overdue: number; medianDaysToLive: number | null };
export type RepStat = { name: string; open: number; inProgress: number; overdue: number; needsNp: number };
export type RepEvidence = {
  checked: boolean; found: boolean; foundUrl?: string; foundName?: string; foundPhone?: string; foundAddress?: string; snapshotAt: string;
  method: string; nameMatch: string; phoneMatch: string; addressMatch: string; napScore?: number; note?: string; error?: string;
};
export type RepCopyMeta = { source?: string; tailored: boolean; generatedAt: string | null; model: string | null; postFixes: string[]; retries: number; stale: boolean; error?: string };
export type RepView = {
  packet?: SubmissionPacket;
  fields: { label: string; value: string; limit?: number; hint?: string; over: boolean }[]; steps: string[]; claimUrl: string; profile: Record<string, any>;
  timeline: { id: string; kind: string; fromStatus: string | null; toStatus: string | null; actor: string; actorType: string; note: string | null; createdAt: string }[];
  evidence: RepEvidence | null; verifiedAt: string | null; verifiedBy: string | null; napScore: number | null; lastAuditFound: boolean | null; profileUrl: string | null;
  copyMeta: RepCopyMeta;
};
export type Stats = {
  open: number; queued: number; inProgress: number; submitted: number; needsNp: number; overdue: number; unassigned: number; oldestOpenDays: number | null;
  liveTotal: number; liveAssisted: number; live30d: number; liveThisMonth: number; liveLastMonth: number; medianDaysToLive: number | null; npsServed: number; audits: number; publicAudits: number;
};
export type Data = {
  sla: number; reps: string[]; queue: QueueRow[]; events: EventRow[]; checklist: ChecklistItem[]; blockers: Blocker[]; registry: RegistryRow[]; paused: string[]; audits: AuditRow[];
  publisherStats: PublisherStat[]; repStats: RepStat[]; series: { weekStart: string; live: number }[]; stats: Stats;
  repNames?: string[]; team?: TeamRow[]; autoAssign?: AutoAssign;
};

export const OPEN_STATUSES = ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted'];

export const STATUS_OPTIONS: { value: string; label: string; short: string }[] = [
  { value: 'assist_requested', label: 'Queued', short: 'Queued' },
  { value: 'submitted', label: 'Submitted — awaiting directory', short: 'Submitted' },
  { value: 'assist_in_progress', label: 'In progress', short: 'In progress' },
  { value: 'needs_np_action', label: 'Needs NP action', short: 'Needs NP' },
  { value: 'live', label: 'Live', short: 'Live' },
  { value: 'paused', label: 'Paused', short: 'Paused' },
  { value: 'not_started', label: 'Not started (reset)', short: 'Reset' },
];

export const STATUS_STYLE: Record<string, string> = {
  assist_requested: 'bg-[#23864f] text-white',
  assist_in_progress: 'bg-[#23864f]/10 text-[#23864f]',
  needs_np_action: 'bg-amber-100 text-amber-900',
  submitted: 'bg-amber-100 text-amber-900',
  live: 'bg-emerald-100 text-emerald-800',
  paused: 'bg-[#181e25]/5 text-[#181e25]/60',
  not_started: 'bg-[#181e25]/5 text-[#181e25]/60',
  in_progress: 'bg-[#181e25]/5 text-[#181e25]/60',
};

export const PLAN_LABEL: Record<string, string> = { free: 'Free', starter: 'Starter', pro: 'Pro', trial: 'Trial' };

export function statusLabel(status: string) {
  return STATUS_OPTIONS.find((s) => s.value === status)?.label || status.replace(/_/g, ' ');
}

export function fmtDate(d: string | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
}

export function fmtDateTime(d: string | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
}

export function fmtAge(days: number | null | undefined) {
  if (days == null) return '—';
  if (days < 1) return `${Math.max(1, Math.round(days * 24))}h`;
  return `${Math.floor(days)}d`;
}

/** Aging bucket relative to SLA: fresh (<2d), aging (2d..SLA), overdue (>SLA). */
export function ageBucket(row: QueueRow, sla: number): 'fresh' | 'aging' | 'overdue' | 'none' {
  if (!OPEN_STATUSES.includes(row.status) || row.ageDays == null) return 'none';
  if (row.ageDays > sla) return 'overdue';
  if (row.ageDays >= 2) return 'aging';
  return 'fresh';
}

export function StatusChip({ status, className = '' }: { status: string; className?: string }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status] || 'bg-[#181e25]/5 text-[#181e25]/60'} ${className}`}>{statusLabel(status)}</span>;
}

export function AgeChip({ row, sla }: { row: QueueRow; sla: number }) {
  const bucket = ageBucket(row, sla);
  if (bucket === 'none') return null;
  const style = bucket === 'overdue' ? 'bg-red-100 text-red-800' : bucket === 'aging' ? 'bg-amber-50 text-amber-800' : 'bg-[#f6f3ee] text-[#181e25]/70';
  const label = bucket === 'overdue' ? `Overdue · ${fmtAge(row.ageDays)}` : bucket === 'aging' ? `Aging · ${fmtAge(row.ageDays)}` : `New · ${fmtAge(row.ageDays)}`;
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${style}`}>{label}</span>;
}

export function CopyButton({ value, label = 'Copy', className = '' }: { value: string; label?: string; className?: string }) {
  return (
    <Button
      type="button" variant="outline" size="sm" className={`h-7 gap-1 border-[#181e25]/15 text-xs ${className}`}
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); toast.success('Copied'); } catch { toast.error('Copy failed'); }
      }}
    >
      <Copy className="h-3 w-3" /> {label}
    </Button>
  );
}

export async function patchListings(body: Record<string, unknown>, api = '/api/admin/listings') {
  const res = await fetch(api, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) {
    let msg = 'Request failed';
    try { const j = await res.json(); msg = j?.error || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return res.json();
}

export const EVENT_LABEL: Record<string, string> = {
  requested: 'requested help',
  cancelled: 'withdrew the request',
  status: 'changed status',
  assigned: 'assigned',
  note: 'added an internal note',
  np_update: 'sent an update to the NP',
  live_url: 'recorded the live URL',
  self_live: 'marked live themselves',
  self_start: 'started self-serve',
  reset: 'reset the directory',
  verified: 'verified the live listing',
  override: 'marked live without a URL (override)',
  drift: 'found the listing missing during the weekly check',
  copy_regenerated: 'regenerated the tailored copy',
  account: 'updated the directory login',
};

export function describeEvent(e: { kind: string; fromStatus: string | null; toStatus: string | null; note: string | null }) {
  if (e.kind === 'status' && e.toStatus) return `moved ${e.fromStatus ? statusLabel(e.fromStatus) + ' → ' : ''}${statusLabel(e.toStatus)}`;
  if (e.kind === 'assigned') return e.note && e.note !== 'Unassigned' ? `assigned to ${e.note}` : 'unassigned';
  return EVENT_LABEL[e.kind] || e.kind;
}
