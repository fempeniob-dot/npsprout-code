'use client';
import { Share2 } from 'lucide-react';
import { AI_AGENTS, type AiAgent } from '@/lib/ai-team/agents';
export default function ShareMessage({ source, text, onShare }: { source: AiAgent['id']; text: string; onShare?: (target: AiAgent['id'], text: string) => void }) {
  if (!onShare || !text.trim()) return null;
  return <details className="mt-2 text-[11px]">
    <summary className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-1 focus-visible:outline focus-visible:outline-2"><Share2 size={12} />Share text with a teammate</summary>
    <div className="mt-1 rounded-xl bg-white p-2 text-[#14362a] shadow-sm">
      <p className="mb-2 text-[#4a5a52]">Only this text is copied. Review it before sending; files are not shared.</p>
      <div className="flex flex-wrap gap-2">{AI_AGENTS.filter(a => a.id !== source && a.available && !a.standby).map(a => <button key={a.id} type="button" className="min-h-9 rounded-full bg-[#eef6f0] px-3 hover:bg-[#dcebdd]" onClick={e => { onShare(a.id, text); e.currentTarget.closest('details')?.removeAttribute('open'); }}>Review with {a.name}</button>)}</div>
    </div>
  </details>;
}
