'use client';

import { useState } from 'react';

/**
 * Atelier contact form. Posts to the existing /api/website-contact endpoint
 * (same payload as the v1 site), so lead capture, notifications and the
 * dashboard inbox keep working unchanged. No PHI fields by design.
 */
export function SiteContactForm({ slug, preview = false }: { slug: string; preview?: boolean }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', honeypot: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  const inputCls = 'w-full rounded-xl px-4 py-3 text-[0.95rem] outline-none transition focus:ring-2';
  const inputStyle = { backgroundColor: 'var(--at-surface)', border: '1px solid var(--at-line)', color: 'var(--at-ink)' } as const;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (preview) {
      setState('sent');
      return;
    }
    setState('sending');
    setError('');
    try {
      const res = await fetch('/api/website-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, ...form }),
      });
      if (res.ok) {
        setState('sent');
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Something went wrong. Please try again.');
        setState('error');
      }
    } catch (err) {
      console.error('[site-contact-form] submit failed', err);
      setError('Unable to send right now. Please call or email instead.');
      setState('error');
    }
  }

  if (state === 'sent') {
    return (
      <div className="rounded-[1.5rem] p-8" style={{ backgroundColor: 'var(--at-surface)', border: '1px solid var(--at-line)' }}>
        <p className="text-xl" style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-ink)' }}>Thank you — your message was sent.</p>
        <p className="mt-2 text-sm" style={{ color: 'var(--at-muted)' }}>We will reply within one to two business days.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-[1.5rem] p-6 sm:p-8" style={{ backgroundColor: 'var(--at-surface)', border: '1px solid var(--at-line)' }} noValidate={false}>
      <input type="text" name="website" value={form.honeypot} onChange={(e) => setForm((f) => ({ ...f, honeypot: e.target.value }))} style={{ position: 'absolute', left: '-9999px', opacity: 0, height: 0 }} tabIndex={-1} autoComplete="off" aria-hidden />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium" style={{ color: 'var(--at-ink)' }}>Name</span>
          <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={inputCls} style={inputStyle} autoComplete="name" />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium" style={{ color: 'var(--at-ink)' }}>Email</span>
          <input required type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={inputCls} style={inputStyle} autoComplete="email" />
        </label>
      </div>
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium" style={{ color: 'var(--at-ink)' }}>Phone <span style={{ color: 'var(--at-muted)' }}>(optional)</span></span>
        <input type="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className={inputCls} style={inputStyle} autoComplete="tel" />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium" style={{ color: 'var(--at-ink)' }}>How can we help with scheduling?</span>
        <textarea required rows={4} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} className={inputCls} style={inputStyle} placeholder="Best days and times, whether you are a new patient, and how you would like us to reach you." />
      </label>
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      <button type="submit" disabled={state === 'sending'} className="inline-flex items-center rounded-full px-6 py-3 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-60" style={{ backgroundColor: 'var(--at-accent)', color: 'var(--at-accent-ink)' }}>
        {state === 'sending' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
