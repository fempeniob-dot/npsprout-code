'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Copy, KeyRound, Lock, Mail, ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';

type Creds = { email: string; password: string | null; platformName: string; passwordUnreadable: boolean };

const REASON_COPY: Record<string, { title: string; body: string }> = {
  not_found: { title: 'This link isn’t valid', body: 'We couldn’t find this handover link. It may have been mistyped or already replaced by a newer one.' },
  expired: { title: 'This link has expired', body: 'Handover links are valid for 48 hours. Ask our team to send a fresh one from your listing.' },
  consumed: { title: 'This link was already used', body: 'For your security the credentials can only be revealed once. If you didn’t save them, contact our team to re-issue the account.' },
  wrong_user: { title: 'This link isn’t for this account', body: 'You’re signed in with a different account than the one this handover was sent to. Sign in with the email that received the link.' },
};

export function HandoverReveal({ token, valid, reason, platformName }: { token: string; valid: boolean; reason?: string; platformName?: string }) {
  const [creds, setCreds] = useState<Creds | null>(null);
  const [busy, setBusy] = useState(false);
  const [dead, setDead] = useState<string | null>(null);

  const reveal = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/directory/handover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j?.ok) { setDead(j?.reason || 'not_found'); return; }
      setCreds({ email: j.email, password: j.password, platformName: j.platformName, passwordUnreadable: !!j.passwordUnreadable });
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally { setBusy(false); }
  };

  const copy = async (v: string) => {
    try { await navigator.clipboard.writeText(v); toast.success('Copied'); } catch { toast.error('Copy failed'); }
  };

  // Error / dead-link states
  const errReason = !valid ? reason : dead;
  if (errReason && !creds) {
    const c = REASON_COPY[errReason] || REASON_COPY.not_found;
    return (
      <div className="rounded-2xl border border-[#181e25]/10 bg-white p-7 text-center shadow-sm">
        <AlertTriangle className="mx-auto h-9 w-9 text-amber-500" />
        <h1 className="mt-3 text-lg font-semibold text-[#181e25]">{c.title}</h1>
        <p className="mt-2 text-sm text-[#181e25]/70">{c.body}</p>
        <Link href="/listings" className="mt-5 inline-block text-sm font-semibold text-[#23864f] hover:underline">Back to my listings</Link>
      </div>
    );
  }

  // Revealed credentials (one time)
  if (creds) {
    return (
      <div className="rounded-2xl border border-[#23864f]/25 bg-white p-7 shadow-sm">
        <CheckCircle2 className="h-9 w-9 text-[#23864f]" />
        <h1 className="mt-3 text-lg font-semibold text-[#181e25]">Your {creds.platformName} account is yours</h1>
        <p className="mt-2 text-sm text-[#181e25]/70">Save these somewhere safe now — this page won’t show them again. We’ve removed our copy of the password.</p>

        <div className="mt-5 space-y-3">
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#181e25]/70"><Mail className="h-3.5 w-3.5" /> Sign-in email</div>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 [overflow-wrap:anywhere] rounded-md bg-[#f6f3ee] px-3 py-2 font-mono text-sm">{creds.email || '—'}</code>
              {creds.email && <Button type="button" variant="outline" size="sm" className="h-9 gap-1 border-[#181e25]/15 text-xs" onClick={() => copy(creds.email)}><Copy className="h-3 w-3" /> Copy</Button>}
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#181e25]/70"><Lock className="h-3.5 w-3.5" /> Password</div>
            {creds.password ? (
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 [overflow-wrap:anywhere] rounded-md bg-[#f6f3ee] px-3 py-2 font-mono text-sm tracking-wide">{creds.password}</code>
                <Button type="button" variant="outline" size="sm" className="h-9 gap-1 border-[#181e25]/15 text-xs" onClick={() => copy(creds.password!)}><Copy className="h-3 w-3" /> Copy</Button>
              </div>
            ) : (
              <p className="rounded-md border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">The saved password couldn’t be read. Use “Forgot password” on {creds.platformName} with the sign-in email above to set your own.</p>
            )}
          </div>
        </div>

        <div className="mt-5 rounded-lg bg-[#f6f3ee] px-4 py-3 text-xs text-[#181e25]/70">
          <p className="font-semibold text-[#181e25]">What happens next</p>
          <p className="mt-1">Any future verification emails sent to your old listings address are now forwarded to your own inbox. We recommend changing the password after you sign in.</p>
        </div>
        <Link href="/listings" className="mt-5 inline-block text-sm font-semibold text-[#23864f] hover:underline">Back to my listings</Link>
      </div>
    );
  }

  // Valid, not yet revealed
  return (
    <div className="rounded-2xl border border-[#23864f]/25 bg-white p-7 text-center shadow-sm">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#23864f]/10"><KeyRound className="h-6 w-6 text-[#23864f]" /></div>
      <h1 className="mt-3 text-lg font-semibold text-[#181e25]">Retrieve your {platformName || 'directory'} account</h1>
      <p className="mt-2 text-sm text-[#181e25]/70">This shows the sign-in email and password for the account we set up for you. For your security it can be opened <strong>once</strong>, so have somewhere ready to save it.</p>
      <Button type="button" disabled={busy} className="mt-5 h-11 w-full gap-2 bg-[#23864f] text-sm font-semibold hover:bg-[#1c6d41]" onClick={reveal}>
        <ShieldCheck className="h-4 w-4" /> {busy ? 'Revealing…' : 'Reveal my account login'}
      </Button>
      <p className="mt-3 flex items-center justify-center gap-1 text-[11px] text-[#181e25]/50"><Lock className="h-3 w-3" /> Only you can see this. It won’t be shown again.</p>
    </div>
  );
}
