'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Trophy, UserCheck, MessageSquare, Send } from 'lucide-react';

interface Partner {
  contactId: string;
  name: string;
  practiceName: string | null;
  stage: string;
  referrals: number;
  replies: number;
  touches: number;
  score: number;
}

/** Ranks referral sources by what they have done: referrals, then replies, then touches. */
export function TopPartnersCard({ onOpenContact, limit = 5 }: { onOpenContact?: (contactId: string) => void; limit?: number }) {
  const [partners, setPartners] = useState<Partner[] | null>(null);
  const [totals, setTotals] = useState<{ referrals: number; activeReferrers: number } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/referral-contacts/top-partners?limit=${limit}`, { cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d?.error || 'failed');
        setPartners(d.partners || []);
        setTotals(d.totals || null);
      })
      .catch((e) => { console.error('top partners', e); setError(true); });
  }, [limit]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" /> Top referral partners
          </CardTitle>
          {totals && totals.referrals > 0 && (
            <Badge variant="secondary" className="text-[10px]">
              {totals.referrals} referral{totals.referrals === 1 ? '' : 's'} · {totals.activeReferrers} partner{totals.activeReferrers === 1 ? '' : 's'}
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Ranked by referrals received, then replies, then outreach touches.</p>
      </CardHeader>
      <CardContent className="pt-0">
        {error ? (
          <p className="text-sm text-muted-foreground">Could not load partner rankings.</p>
        ) : partners === null ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-lg bg-muted animate-pulse" />)}</div>
        ) : partners.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No partner activity yet. When someone sends you a patient, open their card and tap <strong>Log a referral received</strong> — they will rise to the top here.
          </p>
        ) : (
          <ol className="space-y-1.5">
            {partners.map((p, i) => (
              <li key={p.contactId}>
                <Button
                  variant="ghost"
                  className="w-full h-auto justify-start gap-3 px-2 py-2 text-left"
                  onClick={() => onOpenContact?.(p.contactId)}
                  disabled={!onOpenContact}
                >
                  <span className="w-5 text-center text-xs font-semibold text-muted-foreground">{i + 1}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    {p.practiceName && <span className="block truncate text-xs text-muted-foreground">{p.practiceName}</span>}
                  </span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                    <span className="flex items-center gap-0.5" title="Referrals received"><UserCheck className="w-3 h-3 text-emerald-600" />{p.referrals}</span>
                    <span className="flex items-center gap-0.5" title="Replies"><MessageSquare className="w-3 h-3" />{p.replies}</span>
                    <span className="flex items-center gap-0.5" title="Outreach touches"><Send className="w-3 h-3" />{p.touches}</span>
                  </span>
                </Button>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
