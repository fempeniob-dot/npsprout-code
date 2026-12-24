'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { prepareMemberLogin } from '@/app/actions/member-login';
import { suspendMemberPreview, restoreMemberPreview } from '@/lib/member-login-browser';

export function MemberLoginButton({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const enter = async () => {
    setBusy(true);
    try {
      const result = await prepareMemberLogin(userId);
      if (!result.ticket) throw new Error(result.error || 'Could not start member login.');
      suspendMemberPreview();
      const signed = await signIn('credentials', { memberLoginTicket: result.ticket, redirect: false });
      if (!signed || signed.error) { restoreMemberPreview(); throw new Error('Could not log in as this user. Please try again.'); }
      window.location.assign('/dashboard');
    } catch (error) {
      console.error('[member login] Sign-in failed');
      toast.error(error instanceof Error ? error.message : 'Could not switch accounts.');
      setBusy(false);
    }
  };
  return <>
    <Button type="button" className="min-h-11 gap-2" onClick={() => setOpen(true)}><LogIn className="h-4 w-4" />Log in as this user</Button>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Log in as {name}?</DialogTitle><DialogDescription>You will see this member’s actual account and permissions. Changes you make affect their real account, including any sends or purchases you explicitly confirm. This is not a preview.</DialogDescription></DialogHeader>
        <p className="text-sm text-muted-foreground">This access is logged and ends after one hour. Use “Return to admin” at any time. Your existing user-type preview remains available.</p>
        <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button><Button disabled={busy} onClick={enter}>{busy ? 'Logging in…' : 'Log in as this user'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
