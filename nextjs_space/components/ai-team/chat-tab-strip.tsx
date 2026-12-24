'use client';

import { X } from 'lucide-react';
import { getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import type { ChatTabActivity } from '@/lib/ai-team/chat-tabs';
import { AgentAvatar } from './primitives';

type Props = { ids: AiAgent['id'][]; selected: AiAgent['id']; activity: (id: AiAgent['id']) => ChatTabActivity; onSelect: (id: AiAgent['id']) => void; onClose: (id: AiAgent['id']) => void };
const colors = { quiet: 'text-[#4a5a52]', working: 'text-[#176537]', attention: 'text-[#8d452a]', done: 'text-[#176537]' };

export default function ChatTabStrip({ ids, selected, activity, onSelect, onClose }: Props) {
  function focusTab(id: AiAgent['id']) { onSelect(id); document.getElementById(`agent-chat-tab-${id}`)?.focus(); }
  return <div className="shrink-0 border-b border-[#e7e1d6] bg-[#f2f6f2] px-2 pt-2" data-agent-chat-tabs>
    <div role="tablist" aria-label="Open agent chats" className="flex flex-wrap gap-1">
      {ids.map((id, index) => {
        const agent = getAiAgent(id), state = activity(id), active = selected === id;
        return <div key={id} className={`flex min-w-0 items-center rounded-t-xl ${active ? 'bg-white shadow-[0_-2px_8px_#14362a08]' : 'bg-transparent hover:bg-white/70'}`}>
          <button type="button" role="tab" id={`agent-chat-tab-${id}`} aria-controls={`agent-chat-pane-${id}`} aria-selected={active} tabIndex={active ? 0 : -1}
            onClick={() => onSelect(id)} onKeyDown={event => {
              let next: number | undefined;
              if (event.key === 'ArrowRight') next = (index + 1) % ids.length;
              if (event.key === 'ArrowLeft') next = (index - 1 + ids.length) % ids.length;
              if (event.key === 'Home') next = 0;
              if (event.key === 'End') next = ids.length - 1;
              if (next !== undefined) { event.preventDefault(); focusTab(ids[next]); }
              if (event.key === 'Delete') { event.preventDefault(); onClose(id); }
            }} className={`flex min-h-11 items-center gap-1.5 rounded-t-xl border-b-2 px-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#23864f] ${active ? 'border-[#23864f]' : 'border-transparent'}`}>
            <AgentAvatar agent={agent} size={26} frameless />
            <span><span className="block text-xs font-semibold text-[#14362a]">{agent.name}</span><span className={`block text-[10px] leading-4 ${colors[state.tone]}`}>{state.label}</span></span>
          </button>
          <button type="button" aria-label={`Close ${agent.name} tab`} title="Hide tab — draft and running work stay available" onClick={() => onClose(id)} className="flex h-9 w-7 shrink-0 items-center justify-center rounded-lg text-[#4a5a52] hover:bg-[#dce5dc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#23864f]"><X size={13} /></button>
        </div>;
      })}
    </div>
  </div>;
}
