'use client';

import { Badge } from '@/components/ui/badge';
import { when, type EventRow } from './api';

const ACTION_TONE: Record<string, string> = {
  urgent: 'bg-red-100 text-red-800', handoff: 'bg-amber-100 text-amber-900', reply: 'bg-emerald-100 text-emerald-800',
  disclose: 'bg-sky-100 text-sky-800', silent: 'bg-slate-100 text-slate-700',
};

/** The decision log: every inbound message's routing, with why, confidence and model. No message text is stored here. */
export function ActivityTab({ events }: { events: EventRow[] }) {
  if (events.length === 0) {
    return <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">No decisions yet. They appear here as messages arrive.</div>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2">When</th>
            <th className="px-4 py-2">Decision</th>
            <th className="px-4 py-2">Safety</th>
            <th className="px-4 py-2">Why</th>
            <th className="px-4 py-2">Confidence</th>
            <th className="px-4 py-2">Model / time</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id} className="border-t align-top">
              <td className="whitespace-nowrap px-4 py-2 text-slate-600">{when(e.createdAt)}</td>
              <td className="px-4 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ACTION_TONE[e.action] || 'bg-slate-100'}`}>{e.action}</span></td>
              <td className="px-4 py-2"><Badge variant={e.category === 'ok' ? 'outline' : 'secondary'}>{e.category || '—'}</Badge></td>
              <td className="max-w-md px-4 py-2 text-slate-700">{e.reason}</td>
              <td className="px-4 py-2 text-slate-600">{e.confidence ?? '—'}</td>
              <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-500">{e.model || 'rules'}{e.latencyMs != null ? ` · ${e.latencyMs} ms` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
