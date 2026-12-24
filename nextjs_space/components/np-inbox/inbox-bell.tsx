'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Mail, Inbox as InboxIcon, MessageSquare } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ACCENT, INK, fmt } from './types';

type RecentItem = {
  kind: 'email' | 'inquiry' | 'text';
  id: string;
  title: string;
  subtitle: string;
  at: string;
};

type BellData = { emails: number; inquiries: number; total: number; recent: RecentItem[] };

export function InboxBell() {
  const router = useRouter();
  const [data, setData] = useState<BellData>({ emails: 0, inquiries: 0, total: 0, recent: [] });
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = async () => {
    try {
      const res = await fetch('/api/np-inbox/unread-count', { cache: 'no-store' });
      if (!res.ok) return;
      const d = await res.json();
      setData({ emails: d.emails || 0, inquiries: d.inquiries || 0, total: d.total || 0, recent: d.recent || [] });
    } catch {
      /* silent — the bell is non-critical */
    }
  };

  useEffect(() => {
    load();
    timer.current = setInterval(load, 60000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const go = (item: RecentItem) => {
    setOpen(false);
    if (item.kind === 'email') router.push(`/inbox?msg=${item.id}`);
    else if (item.kind === 'text') router.push(`/inbox?tab=messages&thread=${item.id}`);
    else router.push(`/inbox?tab=inquiries&inquiry=${item.id}`);
  };

  const count = data.total;

  return (
    <DropdownMenu open={open} onOpenChange={(o) => { setOpen(o); if (o) load(); }}>
      <DropdownMenuTrigger asChild>
        <button
          aria-label="Notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card transition-all hover:border-primary/40 hover:shadow-sm"
        >
          <Bell className="h-4 w-4 text-foreground" />
          {count > 0 && (
            <span
              className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
              style={{ background: ACCENT }}
            >
              {count > 9 ? '9+' : count}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <span className="text-sm font-semibold" style={{ color: INK }}>
            Notifications
          </span>
          {count > 0 && (
            <span className="text-xs text-muted-foreground">
              {data.emails > 0 && `${data.emails} email${data.emails > 1 ? 's' : ''}`}
              {data.emails > 0 && data.inquiries > 0 && ' · '}
              {data.inquiries > 0 && `${data.inquiries} inquir${data.inquiries > 1 ? 'ies' : 'y'}`}
            </span>
          )}
        </div>
        <div className="max-h-[360px] overflow-y-auto">
          {data.recent.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
              <Bell className="mb-2 h-6 w-6 text-muted-foreground" />
              <p className="text-sm font-medium" style={{ color: INK }}>
                You’re all caught up
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">New emails and inquiries will show up here.</p>
            </div>
          ) : (
            <ul className="divide-y">
              {data.recent.map((item) => (
                <li key={`${item.kind}-${item.id}`}>
                  <button
                    onClick={() => go(item)}
                    className="flex w-full items-start gap-3 px-3 py-3 text-left transition hover:bg-muted/50"
                  >
                    <div
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                      style={{ background: item.kind === 'email' ? ACCENT : '#0ea5a4' }}
                    >
                      {item.kind === 'email' ? <Mail className="h-4 w-4" /> : item.kind === 'text' ? <MessageSquare className="h-4 w-4" /> : <InboxIcon className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium" style={{ color: INK }}>
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">{fmt(item.at)}</span>
                      </div>
                      <div className="truncate text-xs text-muted-foreground">{item.subtitle}</div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          onClick={() => {
            setOpen(false);
            router.push('/inbox');
          }}
          className="block w-full border-t px-3 py-2.5 text-center text-sm font-medium transition hover:bg-muted/50"
          style={{ color: ACCENT }}
        >
          Open Inbox
        </button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
