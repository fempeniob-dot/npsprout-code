'use client';

import { useEffect, useState } from 'react';

const API = '/api/admin/support/chatnode';
type Status = { provider: 'builtin' | 'chatnode'; selected: boolean; configured: boolean };

export function ChatnodePanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState('');
  const [question, setQuestion] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState('');
  async function load() {
    setError('');
    try {
      const r = await fetch(API, { cache: 'no-store' });
      if (!r.ok) throw new Error('Could not load ChatNode settings.');
      setStatus(await r.json());
    } catch { console.error('[support] ChatNode settings unavailable'); setError('Could not load ChatNode settings.'); }
  }
  useEffect(() => { void load(); }, []);
  async function test() {
    setBusy(true); setError(''); setAnswer('');
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, chatnodeConsent: consent }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'ChatNode test failed.');
      setAnswer(data.answer);
    } catch (e) { console.error('[support] ChatNode test failed'); setError(e instanceof Error ? e.message : 'ChatNode test failed.'); }
    finally { setBusy(false); }
  }
  return (
    <section className="space-y-3 rounded-xl border border-border bg-white p-4 text-sm text-slate-800 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">ChatNode knowledge answers</h2>
        <button type="button" onClick={load} className="text-xs underline">Refresh status</button>
      </div>
      <p>{!status ? 'Loading connection settings…' : status.provider === 'chatnode' ? 'ChatNode is selected for visitor and member support. Credentials are present; use Test answer to verify the connection.' : !status.configured ? 'Setup pending: the ChatNode API key and agent ID are required. Existing support remains active.' : 'ChatNode credentials are present, but the built-in provider is selected.'}</p>
      <p className="text-xs leading-relaxed text-slate-600">Manage training in ChatNode. Existing articles and uploaded sources stay here; there is no automatic synchronization. Upload only reviewed NP Sprout product-help content, never patient information or private member records. Human handoff stays with our support team.</p>
      <div className="flex flex-wrap gap-4 text-xs underline">
        <a href="https://app.chatnode.ai" target="_blank" rel="noopener noreferrer">Open ChatNode</a>
        <a href={`${API}?export=articles`} download="np-sprout-chatnode-help.txt">Export published all-audience articles</a>
        <a href="https://docs.chatnode.ai/docs/developer-guides/api/quick-start" target="_blank" rel="noopener noreferrer">API setup instructions</a>
      </div>
      <p className="text-xs text-slate-600">In ChatNode, create a support agent, upload the reviewed export under Data → Files, and generate a key under Team Settings → API Access. Configure CHATNODE_API_KEY and CHATNODE_BOT_ID in the app environment; SUPPORT_AI_PROVIDER=chatnode selects it. Changes to credentials require a new deployment for published sites.</p>
      <label className="block text-xs font-medium">Test a product-help question
        <input value={question} maxLength={1000} onChange={(e) => setQuestion(e.target.value)} className="mt-1 block w-full rounded-lg border border-border px-3 py-2 text-sm" placeholder="How do I build my practice website?" />
      </label>
      <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>This test sends a new question to ChatNode and uses its allowance. It contains no personal, patient, medical or financial information.</span></label>
      <button type="button" onClick={test} disabled={busy || !status?.configured || !consent || !question.trim()} className="rounded-full border border-border px-3 py-1.5 text-xs disabled:opacity-50">{busy ? 'Testing…' : 'Test answer'}</button>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {answer && <p className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{answer}</p>}
    </section>
  );
}
