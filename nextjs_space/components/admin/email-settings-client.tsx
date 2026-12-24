'use client';

/**
 * Admin → Email Settings. One home for both email systems, replacing the two
 * separate nav entries. A top toggle switches between:
 *  - Inbound: the Mailgun inbound webhook monitor (receiving).
 *  - Outreach: the multi-domain outreach mailbox provisioning / routing console.
 * Both panes are the existing, unchanged clients — only the shell is new.
 */
import { useState } from 'react';
import { Inbox, AtSign } from 'lucide-react';
import MailgunInboundClient from '@/components/admin/mailgun-inbound-client';
import OutreachAdminClient from '@/components/admin/outreach-admin-client';

const ACCENT = '#23864f';

type View = 'inbound' | 'outreach';

export default function EmailSettingsClient({ initialView = 'inbound' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const tabs: { key: View; label: string; icon: typeof Inbox }[] = [
    { key: 'inbound', label: 'Inbound Email', icon: Inbox },
    { key: 'outreach', label: 'Outreach Email', icon: AtSign },
  ];
  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
          <span className="mr-1 text-sm font-semibold text-slate-500">Email Settings</span>
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            {tabs.map((t) => {
              const active = view === t.key;
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setView(t.key)}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition"
                  style={active ? { background: '#fff', color: ACCENT, boxShadow: '0 1px 2px rgba(0,0,0,0.06)' } : { color: '#64748b' }}
                >
                  <Icon className="h-4 w-4" /> {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {view === 'inbound' ? <MailgunInboundClient /> : <OutreachAdminClient />}
    </div>
  );
}
