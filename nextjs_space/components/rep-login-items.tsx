'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { toast } from 'sonner';
import { ClipboardCheck } from 'lucide-react';
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';

type RepLogin = { id: string; name: string; email: string; active: boolean; open: number };

const TEAM_API = '/api/admin/fulfillment-team';

/**
 * Admin account menu: one-click "Sign in as <rep>" for testing the fulfillment workspace.
 * Mounted only while the menu is open, so the list is fresh each time.
 */
export function RepLoginItems() {
  const [reps, setReps] = useState<RepLogin[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let off = false;
    fetch(TEAM_API, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (!off) setReps(((j?.team || []) as RepLogin[]).filter((m) => m.active)); })
      .catch((e) => { console.error('[rep logins] load failed', e); if (!off) setReps([]); });
    return () => { off = true; };
  }, []);

  const signInAs = async (rep: RepLogin) => {
    if (busy) return;
    setBusy(rep.id);
    try {
      const res = await fetch(TEAM_API, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: rep.id, action: 'sign_in_as' }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j?.switchToken) throw new Error(j?.error || 'Could not switch to this login');
      // Leave any "Preview app as" mode behind; the admin comes back to their real account.
      try { localStorage.removeItem('actor_preview'); localStorage.removeItem('actor_preview_restore'); } catch { /* ignore */ }
      const r = await signIn('credentials', { switchToken: j.switchToken, redirect: false });
      if (!r || r.error) throw new Error('Could not sign in as this rep');
      window.location.assign('/fulfillment');
    } catch (e: any) {
      console.error('[rep logins] sign in as failed', e);
      toast.error(e?.message || 'Could not switch to this login');
      setBusy(null);
    }
  };

  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuLabel className="flex items-center gap-2 text-xs text-muted-foreground">
        <ClipboardCheck className="w-3.5 h-3.5" /> Rep logins
      </DropdownMenuLabel>
      {reps === null ? (
        <div className="px-2 py-1.5 text-xs text-muted-foreground">Loading…</div>
      ) : reps.length === 0 ? (
        <DropdownMenuItem asChild>
          <Link href="/admin/listings" className="text-xs text-muted-foreground">No rep logins yet — add one in Listings Ops</Link>
        </DropdownMenuItem>
      ) : (
        reps.map((rep) => (
          <DropdownMenuItem
            key={rep.id}
            disabled={!!busy}
            onSelect={(e) => { e.preventDefault(); void signInAs(rep); }}
            className="flex flex-col items-start gap-0"
          >
            <span className="text-sm">{busy === rep.id ? 'Signing in…' : `Sign in as ${rep.name}`}</span>
            <span className="max-w-full truncate text-[11px] text-muted-foreground">{rep.open} open task{rep.open === 1 ? '' : 's'} · {rep.email}</span>
          </DropdownMenuItem>
        ))
      )}
    </>
  );
}
