'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { Copy, ExternalLink, Eye, EyeOff, Inbox, KeyRound, Lock, Mail, RefreshCw, Send, Smartphone } from 'lucide-react';
import { CopyButton, fmtDateTime } from './shared';
import { WrapEmail } from '@/components/wrap-email';

type MailMsg = {
  id: string; from: string; fromName: string | null; subject: string; snippet: string; body: string; codes: string[]; links: { label: string; url: string }[];
  receivedAt: string; readAt: string | null; source: string; forThis: boolean; trusted: boolean;
};
type Account = {
  userId: string; address: string; inboundLive: boolean; accountEmail: string; usingDesignated: boolean; canEdit: boolean; passwordSet: boolean; passwordUnreadable: boolean;
  passwordSetAt: string | null; messages: MailMsg[]; password?: string; // only on password actions
  accountModel?: 'email' | 'agency_transfer' | 'self_serve'; handoverEligible?: boolean; handoverReadyAt?: string | null; handedOverAt?: string | null;
  handoverUrl?: string; handoverSent?: boolean; // only returned by the handover action
};

const API = '/api/fulfillment/account';

/** Directory login for one request: designated sign-up email, encrypted password, and the inbox where verification codes land. */
export function DirectoryLoginCard({ rowId, publisherName, claimed }: { rowId: string; publisherName: string; memberEmail?: string; claimed: boolean }) {
  const [acct, setAcct] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const [pw, setPw] = useState<string | null>(null); // fetched on demand, never with the inbox poll
  const [ownPw, setOwnPw] = useState('');
  const [ownOpen, setOwnOpen] = useState(false);
  const [handoverUrl, setHandoverUrl] = useState<string | null>(null);
  const [openBody, setOpenBody] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const accept = useCallback((a: Account, announce: boolean) => {
    if (!alive.current) return;
    if (seen.current && announce) {
      const fresh = a.messages.filter((m) => !seen.current!.has(m.id));
      for (const m of fresh.slice(0, 2)) toast.success(`New email from ${m.fromName || m.from}${m.codes[0] ? ` · code ${m.codes[0]}` : ''}`);
    }
    seen.current = new Set(a.messages.map((m) => m.id));
    if (a.password) setPw(a.password);
    else if (!a.canEdit || !a.passwordSet) setPw(null);
    setAcct(a);
  }, []);

  const load = useCallback(async (silent = false) => {
    try {
      const res = await fetch(`${API}?id=${encodeURIComponent(rowId)}`, { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not load the directory login');
      accept(j, true);
    } catch (e: any) {
      console.error('[directory-login] load failed', e);
      if (!silent) toast.error(e?.message || 'Could not load the directory login');
    } finally { if (alive.current) setLoading(false); }
  }, [rowId, accept]);

  // Re-check the inbox every 15s while the task is open so codes appear without a refresh.
  useEffect(() => {
    void load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, 15000);
    return () => clearInterval(t);
  }, [load, claimed]); // claiming flips the card from read-only to editable

  const act = async (action: string, extra: Record<string, unknown> = {}, ok?: string) => {
    setBusy(action);
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: rowId, action, ...extra }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Something went wrong');
      accept(j, action === 'demo_email');
      if (ok) toast.success(ok);
      return true;
    } catch (e: any) {
      console.error('[directory-login] action failed', action, e);
      toast.error(e?.message || 'Something went wrong');
      return false;
    } finally { if (alive.current) setBusy(null); }
  };

  /** Fetch the password once per open card (each reveal is logged on the timeline). */
  const getPassword = async () => {
    if (pw) return pw;
    setBusy('reveal_password');
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: rowId, action: 'reveal_password' }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j?.password) throw new Error(j?.error || 'Could not read the password');
      accept(j, false);
      return j.password as string;
    } catch (e: any) {
      console.error('[directory-login] reveal failed', e);
      toast.error(e?.message || 'Could not read the password');
      return null;
    } finally { if (alive.current) setBusy(null); }
  };

  /** Securely hand the account to the member: emails them a one-time 48h link and nulls our stored password on consume. */
  const sendHandover = async () => {
    setBusy('handover');
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: rowId, action: 'handover' }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not start the handover');
      accept(j, false);
      if (j.handoverUrl) setHandoverUrl(j.handoverUrl as string);
      toast.success(j.handoverSent ? 'Secure handover link emailed to the member' : 'Handover link ready — email could not be sent, copy it below');
      return true;
    } catch (e: any) {
      console.error('[directory-login] handover failed', e);
      toast.error(e?.message || 'Could not start the handover');
      return false;
    } finally { if (alive.current) setBusy(null); }
  };

  const copy = async (value: string, msgId?: string) => {
    try { await navigator.clipboard.writeText(value); toast.success('Copied'); } catch { toast.error('Copy failed'); return; }
    const m = msgId && acct?.messages.find((x) => x.id === msgId);
    if (m && !m.readAt && acct?.canEdit) void act('mark_read', { messageIds: [m.id] });
  };

  if (loading && !acct) return <div className="rounded-lg border border-[#181e25]/10 bg-white p-4"><Skeleton className="h-5 w-40" /><Skeleton className="mt-3 h-9 w-full" /><Skeleton className="mt-2 h-9 w-full" /></div>;
  if (!acct) return null;

  const editable = acct.canEdit;
  const agency = acct.accountModel === 'agency_transfer';
  const handedOver = !!acct.handedOverAt;

  return (
    <section className="overflow-hidden rounded-lg border border-[#23864f]/25 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#23864f]/15 bg-[#23864f]/[0.06] px-4 py-2.5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#181e25]"><KeyRound className="h-4 w-4 text-[#23864f]" /> Directory login</h3>
        <span className="inline-flex items-center gap-1 text-[11px] text-[#181e25]/55"><Lock className="h-3 w-3" /> Team only · never shown to the practice</span>
      </div>

      <div className="space-y-4 p-4">
        {!acct.inboundLive && (
          <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
            This address can&apos;t receive mail yet — don&apos;t use it for directory sign-ups. Verification codes would be lost until incoming mail is set up.
          </p>
        )}
        {!editable && <p className="rounded-md bg-[#f6f3ee] px-3 py-2 text-xs text-[#181e25]/70">Claim this request to see the password and use the inbox.</p>}

        {handedOver && (
          <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-950">
            Handed over to the member{acct.handedOverAt ? ` · ${fmtDateTime(acct.handedOverAt)}` : ''}. They now hold the login, our stored password was cleared, and new mail to {acct.address} forwards to them.
          </p>
        )}
        {agency && !handedOver && (
          <p className="rounded-md border border-[#23864f]/20 bg-[#23864f]/[0.06] px-3 py-2 text-xs text-[#181e25]/80">
            <span className="font-semibold text-[#181e25]">Partner / agency-managed.</span> {publisherName} is claimed through our partner access, so there is no password to store or hand over here — transfer primary ownership inside {publisherName} when the member asks, then mark it handed over below.
          </p>
        )}

        {/* Sign-up email */}
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#181e25]/70"><Mail className="h-3.5 w-3.5" /> Sign-up email for {publisherName}</div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 [overflow-wrap:anywhere] rounded-md bg-[#f6f3ee] px-3 py-2 font-mono text-sm text-[#181e25]"><WrapEmail value={acct.accountEmail} /></code>
            <CopyButton value={acct.accountEmail} className="h-9" />
          </div>
          {acct.usingDesignated ? (
            <p className="mt-1 text-[11px] text-[#181e25]/55">This member&apos;s designated listings address. Use it for every directory — never the member&apos;s own email.</p>
          ) : (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900">
              Handed over to the member. New verification emails go to them, not this inbox.
              {editable && <button type="button" className="font-medium underline" disabled={!!busy} onClick={() => act('set_email', { email: acct.address }, 'Back on the designated address')}>Switch back to {acct.address}</button>}
            </div>
          )}
        </div>

        {!agency && (
        <>
        {/* Password */}
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#181e25]/70"><Lock className="h-3.5 w-3.5" /> Password</div>
          {editable && acct.passwordSet && !acct.passwordUnreadable ? (
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-md bg-[#f6f3ee] px-3 py-2 font-mono text-sm tracking-wide text-[#181e25]">{reveal && pw ? pw : '•'.repeat(16)}</code>
              <Button type="button" variant="outline" size="sm" disabled={busy === 'reveal_password'} className="h-9 gap-1 border-[#181e25]/15 text-xs" onClick={() => { if (reveal) { setReveal(false); return; } void getPassword().then((p) => { if (p) setReveal(true); }); }} aria-label={reveal ? 'Hide password' : 'Show password'}>
                {reveal ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {reveal ? 'Hide' : 'Show'}
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={busy === 'reveal_password'} className="h-9 gap-1 border-[#181e25]/15 text-xs" onClick={() => { void getPassword().then((p) => { if (p) void copy(p); }); }}><Copy className="h-3 w-3" /> Copy</Button>
            </div>
          ) : (
            <p className="rounded-md border border-dashed border-[#181e25]/15 px-3 py-2 text-xs text-[#181e25]/60">
              {acct.passwordUnreadable ? 'A password was saved but can no longer be read (the vault key changed). Generate a new one and update it on the directory.' : acct.passwordSet ? 'A password is saved. Claim the request to see it.' : 'No password yet — generate one before you create the account.'}
            </p>
          )}
          {editable && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" disabled={!!busy} className="h-8 gap-1.5 bg-[#23864f] text-xs hover:bg-[#1c6d41]" onClick={() => { if (acct.passwordSet && !window.confirm(`Replace the saved password? Only do this if you are also changing it on ${publisherName}.`)) return; void act('generate_password', {}, 'Strong password generated and saved').then((ok) => { if (ok) setReveal(true); }); }}>
                <KeyRound className="h-3.5 w-3.5" /> {acct.passwordSet ? 'Generate new password' : 'Generate password'}
              </Button>
              <button type="button" className="text-xs text-[#23864f] underline-offset-2 hover:underline" onClick={() => setOwnOpen((o) => !o)}>{ownOpen ? 'Cancel' : 'Save one I typed instead'}</button>
              {acct.passwordSetAt && <span className="text-[11px] text-[#181e25]/45">Saved {fmtDateTime(acct.passwordSetAt)}</span>}
            </div>
          )}
          {editable && ownOpen && (
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void act('set_password', { password: ownPw }, 'Password saved').then((ok) => { if (ok) { setOwnPw(''); setOwnOpen(false); } }); }}>
              <Input type="password" autoComplete="new-password" value={ownPw} onChange={(e) => setOwnPw(e.target.value)} placeholder="Password used on the directory" className="h-8 text-sm" />
              <Button type="submit" size="sm" variant="outline" disabled={!!busy || ownPw.length < 6} className="h-8 border-[#181e25]/15 text-xs">Save</Button>
            </form>
          )}
          <p className="mt-1 text-[11px] text-[#181e25]/45">Stored encrypted. Every change and every view is logged on the timeline (the password itself never is).</p>
        </div>
        </>
        )}

        {/* Inbox — moved to the full Gmail-style reader; admins open it and find the verification email themselves. */}
        <a
          href={`/admin/email/inbox/${acct.userId}`}
          className="flex items-center justify-between gap-3 rounded-lg border border-[#23864f]/25 bg-[#23864f]/[0.05] px-4 py-3 transition hover:bg-[#23864f]/[0.1]"
        >
          <span className="flex items-center gap-2.5">
            <Inbox className="h-4 w-4 text-[#23864f]" />
            <span>
              <span className="block text-sm font-semibold text-[#181e25]">Open the full inbox</span>
              <span className="block text-[11px] text-[#181e25]/55">Verification codes and all incoming mail for this member open in the email reader.</span>
            </span>
          </span>
          <ExternalLink className="h-4 w-4 shrink-0 text-[#23864f]" />
        </a>

        {/* Edge cases */}
        <div className="space-y-2 text-[11px] text-[#181e25]/60">
          <p className="flex gap-1.5"><Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Some directories verify by phone call, text or postcard. Those go to the practice — set the status to “Needs NP action” and tell them what to expect.</p>
          {editable && !agency && !handedOver && (
            <div className="rounded-md border border-[#23864f]/20 bg-white p-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#181e25]"><Send className="h-3.5 w-3.5 text-[#23864f]" /> Hand this account over to the member</div>
              {acct.handoverEligible ? (
                <>
                  <p className="mt-1">Emails the member a secure one-time link (valid 48 hours) that reveals this login and password once. On open, our stored password is cleared and new mail to {acct.address} forwards to them. The account stays in the member&apos;s name.</p>
                  <Button type="button" size="sm" disabled={!!busy} className="mt-2 h-8 gap-1.5 bg-[#23864f] text-xs hover:bg-[#1c6d41]" onClick={() => { if (!window.confirm('Email the member a one-time link to claim this account? This cannot be undone once they open it.')) return; void sendHandover(); }}>
                    <Send className="h-3.5 w-3.5" /> {acct.handoverReadyAt ? 'Resend handover link' : 'Send handover link'}
                  </Button>
                  {acct.handoverReadyAt && <span className="ml-2 text-[11px] text-[#181e25]/45">Offered {fmtDateTime(acct.handoverReadyAt)}</span>}
                  {handoverUrl && (
                    <div className="mt-2 rounded-md bg-[#f6f3ee] p-2">
                      <div className="mb-1 text-[11px] font-medium text-[#181e25]/60">If the email didn&apos;t arrive, share this link with the member directly:</div>
                      <div className="flex items-center gap-2">
                        <code className="min-w-0 flex-1 truncate rounded bg-white px-2 py-1 font-mono text-[11px] text-[#181e25]">{handoverUrl}</code>
                        <Button type="button" size="sm" variant="outline" className="h-7 gap-1 border-[#181e25]/15 text-[11px]" onClick={() => void copy(handoverUrl)}><Copy className="h-3 w-3" /> Copy</Button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-1 text-[#181e25]/55">Available once the listing is <span className="font-medium">live and verified</span> and a readable password is saved. Finish those first, then the send button appears here.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
