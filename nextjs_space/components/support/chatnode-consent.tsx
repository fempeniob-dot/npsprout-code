'use client';

import { useEffect, useState } from 'react';

export function useSupportProvider(active = true) {
  const [provider, setProvider] = useState<'builtin' | 'chatnode' | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    setError(false);
    fetch('/api/support/provider', { cache: 'no-store' })
      .then(async (r) => { if (!r.ok) throw new Error('Support configuration unavailable'); return r.json(); })
      .then((data) => { if (!cancelled) setProvider(data.provider === 'chatnode' ? 'chatnode' : 'builtin'); })
      .catch(() => { console.error('[support] Could not load answer provider'); if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [active, attempt]);
  return { provider, consent, setConsent, error, retry: () => setAttempt((n) => n + 1), canSend: !!provider && (provider !== 'chatnode' || consent) };
}

export function ChatnodeConsent({ state }: { state: ReturnType<typeof useSupportProvider> }) {
  if (state.error) return <p className="px-4 py-2 text-xs text-red-700">Could not load support settings. <button type="button" onClick={state.retry} className="underline">Retry</button></p>;
  if (state.provider !== 'chatnode') return null;
  return (
    <label className="flex items-start gap-2 border-t border-border bg-white px-4 py-2 text-xs leading-relaxed text-slate-700">
      <input type="checkbox" checked={state.consent} onChange={(e) => state.setConsent(e.target.checked)} className="mt-0.5 shrink-0" />
      <span>I agree to send new product-help questions to ChatNode. No patient, medical, payment, or other sensitive information. Existing chats and account details are not uploaded.</span>
    </label>
  );
}
