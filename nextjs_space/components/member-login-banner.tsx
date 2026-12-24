'use client';

import { useEffect, useRef, useState } from 'react';
import { signIn, signOut, useSession } from 'next-auth/react';
import { Shield, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { prepareMemberLogin } from '@/app/actions/member-login';
import { restoreMemberPreview } from '@/lib/member-login-browser';

export function MemberLoginBanner() {
  const { data: session, status, update } = useSession() || {};
  const context = session?.user?.impersonation;
  const [busy, setBusy] = useState(false);
  const wasActive = useRef(false);
  useEffect(() => {
    if (context) wasActive.current = true;
    else if (wasActive.current && status === 'authenticated' && session?.user?.role === 'admin') {
      restoreMemberPreview();
      window.location.assign('/admin/people?tab=health');
    }
  }, [context, status, session?.user?.role]);
  useEffect(() => {
    if (!context || !update) return;
    const timer = window.setInterval(() => { update().catch(() => console.error('[member login] Session refresh failed')); }, 60_000);
    return () => window.clearInterval(timer);
  }, [context, update]);
  const back = async () => {
    setBusy(true);
    try {
      const result = await prepareMemberLogin();
      if (!result.ticket) throw new Error(result.error || 'Could not return to admin.');
      const signed = await signIn('credentials', { memberLoginTicket: result.ticket, redirect: false });
      if (!signed || signed.error) throw new Error('Could not restore your admin session. Please try again.');
      restoreMemberPreview();
      window.location.assign(`/admin/people?tab=health&user=${encodeURIComponent(context?.memberId || '')}`);
    } catch (error) {
      console.error('[member login] Return failed');
      toast.error(error instanceof Error ? error.message : 'Could not return to admin.');
      setBusy(false);
    }
  };
  if (!context) return null;
  return <aside aria-label="Member account login" className="fixed bottom-3 left-1/2 z-[200] w-[calc(100%-1.5rem)] max-w-3xl -translate-x-1/2 rounded-xl border border-primary/30 bg-background p-3 text-foreground shadow-xl">
    <div className="flex flex-wrap items-center gap-3">
      <Shield className="h-5 w-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1"><p className="text-sm font-semibold">You’re logged in as {session?.user?.name || 'this member'}</p><p className="text-xs text-muted-foreground">Real account · changes affect this member · access is logged</p></div>
      <Button disabled={busy} onClick={back} className="min-h-11 gap-2"><Undo2 className="h-4 w-4" />{busy ? 'Returning…' : 'Return to admin'}</Button>
      <Button variant="ghost" disabled={busy} onClick={() => signOut({ callbackUrl: '/' })}>Sign out</Button>
    </div>
  </aside>;
}
