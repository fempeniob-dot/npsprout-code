'use client';

import { useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { CardCreator } from '@/components/card-creator';
import { CardOrdersClient } from '@/components/card-orders-client';
import { PenTool, Package, Loader2 } from 'lucide-react';

interface StudioContact {
  id: string;
  name: string;
  specialty?: string;
  stage?: string;
}

type StudioTab = 'design' | 'orders';

/**
 * One front door for cards: design first, ledger second.
 * The designer (CardCreator) needs the user's referral contacts so a card can be
 * addressed to a real person; we fetch them here so the hub stays thin.
 */
export function CardStudio({ initialTab = 'design' }: { initialTab?: StudioTab }) {
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [contacts, setContacts] = useState<StudioContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadContacts = useCallback(async () => {
    try {
      const res = await fetch('/api/referral-contacts');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data?.contacts ?? []);
        setContacts(
          list
            .filter((c: any) => !c?.isSample)
            .map((c: any) => ({ id: c.id, name: c.name, specialty: c.specialty, stage: c.stage }))
        );
      }
    } catch (err) {
      console.error('Failed to load contacts for card studio', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadContacts(); }, [loadContacts]);

  const tabs: { id: StudioTab; label: string; icon: typeof PenTool }[] = [
    { id: 'design', label: 'Design a card', icon: PenTool },
    { id: 'orders', label: 'Orders & credits', icon: Package },
  ];

  return (
    <div className="space-y-4">
      <div className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/40 p-1">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors min-h-[40px]',
                active ? 'bg-[#23864f] text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'design' ? (
        loading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground text-sm">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading your referral contacts…
          </div>
        ) : (
          <CardCreator
            contacts={contacts}
            onCardCompleted={(info) => {
              // A mailed card shows up in the ledger; refresh it so the switch feels live.
              if (info.method !== 'pdf') setRefreshKey(k => k + 1);
            }}
          />
        )
      ) : (
        <CardOrdersClient key={refreshKey} onCreateCard={() => setTab('design')} />
      )}
    </div>
  );
}
