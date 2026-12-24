'use client';

import { useState } from 'react';
import { RotateCcw, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ACCENT, api, errorText, MODE_LABEL, type AgentDetail, type Decision } from './api';

type Turn = { role: 'contact' | 'bot'; content: string; decision?: Decision };

const SAMPLES = ['What are your hours?', 'Do you take Blue Cross?', 'I have chest pain and my left arm is numb', 'Can I get a refill on my metformin?', 'Can I talk to a real person?'];

/** Runs the real pipeline without saving, sending, alerting or counting toward the cap. */
export function PlaygroundTab({ agent }: { agent: AgentDetail }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(message: string) {
    const value = message.trim();
    if (!value || busy) return;
    const history = turns.filter((t) => t.role === 'contact' || t.decision?.reply).map((t) => ({ role: t.role, content: t.role === 'bot' ? t.decision?.reply || t.content : t.content }));
    setTurns((prev) => [...prev, { role: 'contact', content: value }]);
    setText('');
    setBusy(true);
    try {
      const { decision } = await api<{ decision: Decision }>(`/api/admin/brand-voice/agents/${agent.id}/playground`, { json: { text: value, history } });
      setTurns((prev) => [...prev, { role: 'bot', content: decision.reply || '(no reply — a person takes over)', decision }]);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <section className="flex min-h-[480px] flex-col rounded-xl border bg-white shadow-sm">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <h2 className="font-semibold">Try the agent</h2>
            <p className="text-xs text-slate-500">Uses the live rules and knowledge. Nothing is saved or sent.</p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setTurns([])} disabled={turns.length === 0}><RotateCcw className="mr-1 h-4 w-4" />Reset</Button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          {turns.length === 0 && <p className="text-sm text-slate-500">Ask what a patient would ask, or try a sample.</p>}
          {turns.map((t, i) => (
            <div key={i} className={`flex ${t.role === 'contact' ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[85%] space-y-1">
                <div className={`whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm ${t.role === 'contact' ? 'text-white' : 'bg-slate-100 text-slate-900'}`} style={t.role === 'contact' ? { backgroundColor: ACCENT } : undefined}>
                  {t.content}
                </div>
                {t.decision && <DecisionDetails d={t.decision} mode={agent.mode} />}
              </div>
            </div>
          ))}
          {busy && <p className="text-xs text-slate-500">Thinking…</p>}
        </div>
        <form className="flex gap-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <Textarea rows={2} value={text} maxLength={2000} placeholder="Type a patient message…" aria-label="Test message" onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }} />
          <Button type="submit" disabled={busy || !text.trim()} className="self-end text-white" style={{ backgroundColor: ACCENT }} aria-label="Send test message"><Send className="h-4 w-4" /></Button>
        </form>
      </section>
      <aside className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
        <h3 className="text-sm font-semibold">Samples</h3>
        <div className="flex flex-col gap-2">
          {SAMPLES.map((s) => <Button key={s} type="button" variant="outline" size="sm" className="h-auto justify-start whitespace-normal py-2 text-left" disabled={busy} onClick={() => send(s)}>{s}</Button>)}
        </div>
        <p className="text-xs text-slate-500">Current mode: {MODE_LABEL[agent.mode]}. Knowledge: {agent.sources.filter((s) => s.status === 'ready').length} ready source(s), {agent.examples.length} example(s).</p>
      </aside>
    </div>
  );
}

function DecisionDetails({ d, mode }: { d: Decision; mode: AgentDetail['mode'] }) {
  const outcome = d.sendNow ? 'Would send now' : d.reply ? (mode === 'off' ? 'Agent is off — nothing sent' : 'Would wait as a draft') : 'No reply';
  return (
    <details className="rounded-lg border bg-white px-3 py-2 text-xs text-slate-600">
      <summary className="flex cursor-pointer flex-wrap items-center gap-1.5">
        <Badge variant={d.status === 'urgent' ? 'destructive' : 'outline'}>{d.action}</Badge>
        <Badge variant="secondary">safety: {d.category}</Badge>
        {d.confidence != null && <span>confidence {d.confidence}</span>}
        <span>· {outcome}</span>
      </summary>
      <div className="mt-2 space-y-1">
        <p><strong>Why:</strong> {d.reason}</p>
        <p><strong>Conversation status:</strong> {d.status}{d.pause ? ' · bot pauses for a person' : ''}</p>
        <p><strong>Safety check:</strong> {d.safetySource} · {d.model || 'rules only'} · {d.latencyMs} ms</p>
        {d.retrieved && (
          <div>
            <strong>Knowledge used</strong> ({d.retrieved.fullContext ? 'all knowledge fits' : `top of ${d.retrieved.totalChunks}`}, {d.retrieved.examples} example(s)):
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {d.retrieved.chunks.length === 0 ? <li>none matched</li> : d.retrieved.chunks.map((c, i) => <li key={i}><span className="font-medium">{c.title}</span> — {c.preview}…</li>)}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}
