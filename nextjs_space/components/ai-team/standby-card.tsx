'use client';

import { DEFAULT_AGENT_ID, getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { StatusPill } from './primitives';
import AgentCharacter from './agent-character';

/** Presentation only. Deliberately mounts no chat, uploads, knowledge, or execution hooks. */
export default function StandbyCard({ onSwitchAgent, className = '' }: { onSwitchAgent?: (id: AiAgent['id']) => void; className?: string }) {
  return (
    <section data-agent-standby="ava" aria-label="Ava is on standby" className={`flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto bg-[#faf8f4] px-6 py-8 text-center ${className}`}>
      <AgentCharacter agent={getAiAgent('ava')} size={132} mood="standby" gaze={false} />
      <h2 className="mt-4 text-xl font-semibold tracking-tight text-[#14362a]">Ava</h2>
      <div className="mt-2"><StatusPill status="standby" /></div>
      <p className="mt-4 max-w-[260px] text-sm leading-relaxed text-[#65527a]">Ava looks after your Inbox.</p>
      <p className="mt-2 max-w-[260px] text-xs leading-relaxed text-[#4a5a52]">Ava does not chat here. Open your Inbox to read messages and check the replies Ava writes for you.</p>
      {onSwitchAgent && <button type="button" onClick={() => onSwitchAgent(DEFAULT_AGENT_ID)} className="mt-6 min-h-[44px] rounded-full bg-[#14362a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1d4636] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23864f]">Talk to Sprout</button>}
    </section>
  );
}
