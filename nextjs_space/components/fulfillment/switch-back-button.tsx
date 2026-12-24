'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { toast } from 'sonner';
import { Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Shown on /fulfillment only when an admin switched into this rep login from this browser. */
export function SwitchBackToAdmin() {
  const [busy, setBusy] = useState(false);
  const back = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/fulfillment/switch-back', { method: 'POST' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j?.switchToken) throw new Error(j?.error || 'Could not switch back');
      const r = await signIn('credentials', { switchToken: j.switchToken, redirect: false });
      if (!r || r.error) throw new Error('Could not sign you back in. Please sign in again.');
      window.location.href = '/admin/listings';
    } catch (e: any) {
      console.error('[switch back]', e);
      toast.error(e?.message || 'Could not switch back');
      setBusy(false);
    }
  };
  return (
    <Button type="button" size="sm" onClick={back} disabled={busy} className="gap-1.5 bg-[#23864f] text-white hover:bg-[#1c6d41]">
      <Undo2 className="h-3.5 w-3.5" /> {busy ? 'Switching…' : 'Back to my admin account'}
    </Button>
  );
}
