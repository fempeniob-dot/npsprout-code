'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Mail, KeyRound, Link2, Loader2 } from 'lucide-react';
import { sendEmailAccess, prepareEmailLink } from '@/app/auth/email/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Method = 'link' | 'code';
export function EmailAccessForm({ initialMethod, available, connectMicrosoft = false }: { initialMethod: Method; available: boolean; connectMicrosoft?: boolean }) {
  const router = useRouter();
  const [method, setMethod] = useState<Method>(initialMethod);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [magic, setMagic] = useState<{ id: string; secret: string; email: string } | null>(null);
  const [connectReady, setConnectReady] = useState(false);

  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    if (!fragment) return;
    // Remove the proof from browser history immediately; never store it or send it in a query.
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    if (!/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(fragment)) { setError('This link is incomplete. Request a new link below.'); return; }
    const [id, secret] = fragment.split('.');
    setBusy(true);
    prepareEmailLink(id, secret).then(result => {
      if (result.ok) setMagic({ id, secret, email: result.email });
      else setError(result.error);
    }).catch(() => {
      console.error('[Email authentication] Link check failed.');
      setError('Unable to check this link. Please request a new one.');
    }).finally(() => setBusy(false));
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function send() {
    setBusy(true); setError('');
    try {
      const result = await sendEmailAccess(email, method);
      if (!result.ok) { setError(result.error); return; }
      setChallenge(result.challengeId); setSent(true); setCode(''); setCooldown(60);
    } catch {
      console.error('[Email authentication] Request could not be completed.');
      setError('We could not send the email. Please try again later.');
    } finally { setBusy(false); }
  }

  async function verify(id: string, proof: string) {
    setBusy(true); setError('');
    try {
      // Account creation stays on the existing signup endpoint, after email ownership is proven.
      const response = await fetch('/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: 'email-verification', challengeId: id, proof }),
      });
      const result = await response.json();
      if (!response.ok || !result.ticket) { setError(result.error || 'Verification failed. Please request a new email.'); return; }
      const session = await signIn('email-verification', { ticket: result.ticket, redirect: false, callbackUrl: '/dashboard' });
      if (!session?.ok || session.error) { setError('Email verified, but sign-in did not finish. Please request a new email and try again.'); return; }
      if (connectMicrosoft) setConnectReady(true);
      else router.replace('/dashboard');
    } catch {
      console.error('[Email authentication] Verification could not be completed.');
      setError('Could not finish sign-in. Please request a new email and try again.');
    } finally { setBusy(false); }
  }

  function reset() { setMagic(null); setSent(false); setChallenge(''); setCode(''); setError(''); }

  return <section className="mx-auto max-w-md rounded-2xl bg-white p-6 text-slate-900 shadow-lg sm:p-8">
    <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-800"><Mail className="h-5 w-5" /></div>
    <h1 className="text-2xl font-semibold tracking-tight">{connectReady ? 'Email verified' : connectMicrosoft ? 'Verify your Microsoft email' : magic ? 'Confirm your sign-in' : 'No password needed'}</h1>
    <p className="mt-2 text-sm leading-6 text-slate-600">{connectReady ? 'Continue with the Microsoft account that uses this exact email address. Future Microsoft sign-ins won’t need this extra step.' : connectMicrosoft ? 'For your first Microsoft sign-in, verify the same email address here. This protects existing accounts from being linked without permission.' : magic ? 'Continue only if you requested access to this account.' : 'Create your account or sign back in with a secure email link or a one-time code.'}</p>
    {!available && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Email links and codes are awaiting setup. Email/password is still available.</p>}
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {connectReady ? <div className="mt-6 space-y-4">
      <Button disabled={busy} className="w-full bg-blue-800 text-white hover:bg-blue-900" onClick={async () => {
        setBusy(true);
        try { await signIn('microsoft-entra-id', { redirect: true, callbackUrl: '/dashboard' }); }
        catch { console.error('[Microsoft authentication] Could not start connection.'); setError('Could not open Microsoft. Please try again.'); setBusy(false); }
      }}>{busy ? 'Redirecting…' : 'Continue with Microsoft'}</Button>
      <Link href="/dashboard" className="block text-center text-sm text-blue-800 underline">Skip connecting and continue to my account</Link>
    </div> : magic ? <div className="mt-6 space-y-4">
      <p className="break-all rounded-lg bg-slate-50 p-3 text-sm">Signing in as <span className="font-semibold" suppressHydrationWarning>{magic.email}</span></p>
      <Button disabled={busy || !available} onClick={() => verify(magic.id, magic.secret)} className="w-full bg-blue-800 text-white hover:bg-blue-900">{busy ? 'Signing in…' : 'Confirm and sign in'}</Button>
      <button type="button" disabled={busy} onClick={reset} className="w-full text-sm text-blue-800 underline">This isn’t my account</button>
    </div> : <>
      {!connectMicrosoft && <fieldset className="mt-6 grid grid-cols-2 gap-2">
        <legend className="sr-only">Email access method</legend>
        {(['link', 'code'] as Method[]).map(item => <label key={item}
          className={`relative inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-3 text-sm font-medium focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-2 ${method === item ? 'bg-blue-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
          <input className="sr-only" type="radio" name="email-access-method" value={item} checked={method === item} disabled={busy} onChange={() => { setMethod(item); reset(); }} />
          {item === 'link' ? <Link2 className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}{item === 'link' ? 'Magic link' : 'Email code'}
        </label>)}
      </fieldset>}
      {!sent ? <form className="mt-5 space-y-4" onSubmit={event => { event.preventDefault(); void send(); }}>
        <div className="space-y-2"><Label htmlFor="email-access-address">Email address</Label><Input id="email-access-address" type="email" autoComplete="email" maxLength={254} required value={email} onChange={event => setEmail(event.target.value)} disabled={busy} className="bg-white text-slate-900" /></div>
        <Button type="submit" disabled={busy || !available || cooldown > 0} className="w-full bg-blue-800 text-white hover:bg-blue-900">{busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending…</> : cooldown > 0 ? `Try again in ${cooldown}s` : method === 'link' ? 'Send magic link' : 'Send email code'}</Button>
      </form> : <div className="mt-5 space-y-4">
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Email sent to <span suppressHydrationWarning>{email.trim()}</span>. {method === 'link' ? 'Open the link in your inbox and confirm your sign-in.' : 'Enter the six-digit code below.'} It expires in 10 minutes. Check spam if needed.</p>
        {method === 'code' && <form className="space-y-4" onSubmit={event => { event.preventDefault(); void verify(challenge, code); }}>
          <div className="space-y-2"><Label htmlFor="email-access-code">Six-digit code</Label><Input id="email-access-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/[^0-9]/g, ''))} className="bg-white text-center text-xl tracking-[0.35em] text-slate-900" /></div>
          <Button type="submit" disabled={busy || code.length !== 6} className="w-full bg-blue-800 text-white hover:bg-blue-900">{busy ? 'Verifying…' : 'Verify and continue'}</Button>
        </form>}
        <div className="flex flex-wrap justify-between gap-3 text-sm text-blue-800">
          <button type="button" disabled={busy || cooldown > 0} onClick={send} className="underline disabled:text-slate-500 disabled:no-underline">{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend email'}</button>
          <button type="button" disabled={busy} onClick={reset} className="underline">Change email</button>
        </div>
      </div>}
    </>}
    <p className="mt-6 text-xs leading-5 text-slate-500">Only verify an email you control. Never share your code or sign-in link.</p>
    <Link href="/?getstarted=1" className="mt-5 block text-center text-sm font-medium text-blue-800 underline underline-offset-4">Back to email/password and other options</Link>
  </section>;
}
