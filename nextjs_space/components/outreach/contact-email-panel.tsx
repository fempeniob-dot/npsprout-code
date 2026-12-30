'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Loader2, Mail, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SafeDate } from '@/components/safe-format';
import { AllowAgainDialog } from './allow-again/allow-again-dialog';
import { TierChip, EmailStatusChip, savePrimaryEmail } from './contact-handoff';
import type { EmailOption } from '@/lib/lead-search/found-contacts';

interface HistoryItem {
  id: string; subject: string; recipientEmail: string; outcome: string; at: string | null; bounceReason: string | null; openCount: number;
}
interface PanelData {
  email: string | null;
  optedOut: boolean;
  emailOptions: EmailOption[];
  lastEmailedAt: string | null;
  lastEmailStatus: string | null;
  emailCount: number;
  history: HistoryItem[];
}

const SOURCE_TEXT: Record<string, string> = {
  lead_search: 'from the search card',
  user: 'typed by you',
  npi_registry: 'NPI registry',
  serper: 'web search',
  website: 'practice website',
  website_crawl: 'practice website',
  llm: 'web search',
};

/**
 * Contact detail → every known email address (tier, where it came from, in use, bounced) with a
 * one-click switch of the address in use, plus the contact's email history from OutreachEmail.
 */
export function ContactEmailPanel({ contactId, isSample, onChanged }: { contactId: string; isSample?: boolean; onChanged?: () => void }) {
  const [data, setData] = useState<PanelData | null>(null);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/referral-contacts/${contactId}/emails`);
      if (res.ok) setData(await res.json());
    } catch { /* panel is informational */ }
    finally { setLoading(false); }
  }, [contactId]);

  useEffect(() => { if (!isSample) void load(); }, [load, isSample]);

  const useAddress = async (email: string) => {
    setSwitching(email);
    const patch = await savePrimaryEmail(contactId, email);
    setSwitching(null);
    if (!patch) return;
    toast.success(`Now using ${email}. Nothing was sent.`);
    await load();
    onChanged?.();
  };

  if (isSample) return null;
  const options = data?.emailOptions ?? [];
  const history = data?.history ?? [];

  return (
    <div className="space-y-4">
      {data?.optedOut && (
        // data-agent-private: only the member opens this, never an agent.
        <div data-agent-private className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-line bg-white px-3 py-2 text-sm dark:bg-background">
          <span>Opted out of your emails</span>
          <Button size="sm" variant="outline" className="min-h-[44px] rounded-full px-4" onClick={() => setAsking(true)}>Allow emails again</Button>
        </div>
      )}
      {/* Outside the box above: it stays on its last screen after the opt-out is lifted. */}
      <AllowAgainDialog contactId={contactId} open={asking} onClose={() => setAsking(false)} onAllowed={() => { void load(); onChanged?.(); }} />
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Email addresses</h4>
          <button type="button" onClick={() => void load()} className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1" aria-label="Refresh addresses">
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
          </button>
        </div>
        {!data && loading && <p className="text-xs text-muted-foreground">Loading…</p>}
        {data && options.length === 0 && (
          <p className="text-xs text-muted-foreground italic">{data.email ? `Using ${data.email}.` : 'No email address on file yet — use Find Contact Details below or type one when you email.'}</p>
        )}
        {options.length > 0 && (
          <ul className="divide-y rounded-[14px] border border-line bg-white dark:bg-background">
            {options.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                <Mail className={`h-3.5 w-3.5 flex-shrink-0 ${o.inUse ? 'text-[#23864f]' : 'text-muted-foreground'}`} />
                <span className={`truncate ${o.bounced ? 'line-through text-muted-foreground' : ''}`}>{o.email}</span>
                <TierChip tier={o.tier} />
                {o.inUse && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"><CheckCircle2 className="h-3 w-3" /> In use</span>}
                {o.bounced && <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-800 dark:bg-red-950/40 dark:text-red-200">Bounced</span>}
                <span className="text-[11px] text-muted-foreground">{SOURCE_TEXT[o.source] ?? o.source.replace(/_/g, ' ')}{o.label ? ` · ${o.label}` : ''}</span>
                {!o.inUse && !o.bounced && (
                  <Button size="sm" variant="ghost" className="ml-auto h-7 rounded-full px-2.5 text-[11px] text-[#23864f]" disabled={switching === o.email} onClick={() => void useAddress(o.email)}>
                    {switching === o.email ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Use this'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {options.length > 0 && !options.some((o) => o.inUse) && (
          <p className="mt-1.5 text-[11px] text-muted-foreground">None of these was confident enough to use automatically — pick one, or type a different address when you email.</p>
        )}
      </div>

      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Email history</h4>
        {data && history.length === 0 && <p className="text-xs text-muted-foreground italic">No emails sent to this contact yet.</p>}
        {history.length > 0 && (
          <ul className="space-y-1.5">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-2 rounded-[14px] border border-line bg-white px-3 py-2 text-xs dark:bg-background">
                <EmailStatusChip lastEmailedAt={h.at} lastEmailStatus={h.outcome} />
                <span className="min-w-0 flex-1 truncate font-medium">{h.subject}</span>
                <span className="text-muted-foreground truncate">{h.recipientEmail}</span>
                {h.at && <span className="text-muted-foreground"><SafeDate date={h.at} options={{ month: 'short', day: 'numeric' }} /></span>}
                {h.outcome === 'bounced' && h.bounceReason && <span className="basis-full text-[11px] text-red-700 dark:text-red-300">{h.bounceReason}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
