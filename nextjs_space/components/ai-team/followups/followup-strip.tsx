'use client';
// The one line shown while the member is with another agent. The person and the clinic only:
// never the reply's words or subject, because a partner may mention a patient.
import type { FollowupStatus } from '@/lib/outreach/followups';
import { PILL_QUIET } from '../change-card';
import { APPROVED } from './words';

export function FollowupStrip({ run, onOpen }: { run: FollowupStatus; onOpen: () => void }) {
  if (run.seen || (run.reason !== 'replied' && run.reason !== 'opted_out')) return null;
  const who = run.practiceName ? `${run.contactName} at ${run.practiceName}` : run.contactName;
  return <div role="status" className="flex items-center gap-2.5 rounded-[14px] border border-[#e7e1d6] bg-white py-2 pl-3.5 pr-2 text-[15px] text-[#2b2824]">
    <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">{run.reason === 'replied' ? APPROVED.stripReplied(who) : APPROVED.stripOptedOut(who)}</p>
    <button type="button" onClick={onOpen} className={PILL_QUIET}>{APPROVED.seeIt}</button>
  </div>;
}
