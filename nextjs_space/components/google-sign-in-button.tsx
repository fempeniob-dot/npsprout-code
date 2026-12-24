'use client';

import { useEffect, useId, useState } from 'react';
import { getProviders, signIn } from 'next-auth/react';

interface Props {
  mode?: 'signup' | 'signin';
  className?: string;
  provider?: 'google' | 'apple' | 'microsoft-entra-id';
  compact?: boolean;
}
const names = { google: 'Google', apple: 'Apple', 'microsoft-entra-id': 'Microsoft' };

/** Shared provider control; the original export stays compatible with Google-only consumers. */
export function GoogleSignInButton({ mode = 'signin', className = '', provider = 'google', compact = false }: Props) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable' | 'error'>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hintId = useId();
  const name = names[provider];
  const label = `${mode === 'signup' ? 'Sign up' : 'Sign in'} with ${name}`;

  useEffect(() => {
    let cancelled = false;
    getProviders().then(providers => {
      if (cancelled) return;
      if (!providers) {
        console.error('[Account authentication] Unable to load sign-in providers.');
        setStatus('error');
      } else setStatus(provider in providers ? 'ready' : 'unavailable');
    }).catch(() => {
      console.error('[Account authentication] Unable to load sign-in providers.');
      if (!cancelled) setStatus('error');
    });
    const resetBusy = () => setBusy(false);
    window.addEventListener('pageshow', resetBusy);
    return () => { cancelled = true; window.removeEventListener('pageshow', resetBusy); };
  }, [provider]);

  const hint = status === 'loading' ? 'Checking availability…'
    : status === 'unavailable' ? `${name} is awaiting setup. Use email below.`
    : status === 'error' ? `${name} is temporarily unavailable. Please use email below.`
    : `Use your ${name} account. No new password needed.`;

  async function continueWithProvider() {
    if (status !== 'ready' || busy) return;
    setError(''); setBusy(true);
    try {
      await signIn(provider, { redirect: true, callbackUrl: '/dashboard' });
    } catch {
      console.error('[Account authentication] Could not start provider sign-in.');
      setError(`Could not open ${name}. Please try again or use email below.`);
      setBusy(false);
    }
  }

  return <div className={className}>
    <button type="button" disabled={busy || status !== 'ready'} aria-describedby={hintId}
      aria-busy={busy || status === 'loading'} onClick={continueWithProvider}
      className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
      {provider === 'google' ? <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.25 1.4-1.6 4.1-5.5 4.1-3.3 0-6-2.75-6-6.1s2.7-6.1 6-6.1c1.9 0 3.15.8 3.85 1.5l2.65-2.55C16.8 3.35 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.55 0 9.2-3.9 9.2-9.4 0-.65-.05-1.1-.15-1.6H12z" /></svg>
      : provider === 'microsoft-entra-id' ? <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4"><path fill="#f25022" d="M1 1h10v10H1z"/><path fill="#7fba00" d="M13 1h10v10H13z"/><path fill="#00a4ef" d="M1 13h10v10H1z"/><path fill="#ffb900" d="M13 13h10v10H13z"/></svg>
      : <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d="M17.05 12.56c.03 3.24 2.84 4.32 2.87 4.34-.02.08-.45 1.54-1.48 3.05-.89 1.3-1.81 2.6-3.27 2.63-1.44.03-1.9-.85-3.55-.85-1.65 0-2.17.82-3.54.88-1.41.05-2.49-1.41-3.39-2.71-1.83-2.65-3.23-7.5-1.35-10.77a5.27 5.27 0 0 1 4.47-2.71c1.4-.03 2.72.94 3.55.94.82 0 2.37-1.16 3.99-.99.68.03 2.61.27 3.85 2.09-.1.06-2.3 1.34-2.27 4.1ZM14.34 4.6c.75-.91 1.26-2.17 1.12-3.43-1.08.04-2.39.72-3.17 1.63-.69.8-1.3 2.08-1.14 3.3 1.2.09 2.42-.61 3.19-1.5Z"/></svg>}
      {busy ? 'Redirecting…' : label}
    </button>
    <p id={hintId} role="status" className={`${compact ? 'mt-1 text-[11px]' : 'mt-2 text-xs'} text-center text-gray-600`}>{hint}</p>
    {error && <p role="alert" className="mt-2 text-center text-sm text-red-700">{error}</p>}
    {!compact && <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wide text-gray-600"><span className="h-px flex-1 bg-gray-200"/>or use email<span className="h-px flex-1 bg-gray-200"/></div>}
  </div>;
}
