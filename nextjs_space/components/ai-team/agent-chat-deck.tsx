'use client';
import { useEffect, useState, type ComponentProps } from 'react';
import AgentChat, { type BuilderChat } from './agent-chat';
import { getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
/** Keep in-flight replies and drafts alive while the member switches agents. */
export default function AgentChatDeck({ tabbed = false, builderFor, ...props }: Omit<ComponentProps<typeof AgentChat>, 'builder'> & { tabbed?: boolean; builderFor?: (id: AiAgent['id']) => BuilderChat }) {
  const [visited, setVisited] = useState<AiAgent['id'][]>([props.agent.id]);
  useEffect(() => { setVisited(ids => ids.includes(props.agent.id) ? ids : [...ids, props.agent.id]); }, [props.agent.id]);
  const ids = visited.includes(props.agent.id) ? visited : [...visited, props.agent.id];
  return <div className={`flex min-h-0 flex-col ${props.className || ''}`}>{ids.map(id => <div key={`${props.userId}:${id}`} data-agent-chat-pane={id} id={`agent-chat-pane-${id}`} role={tabbed ? 'tabpanel' : undefined} aria-labelledby={tabbed && id === props.agent.id ? `agent-chat-tab-${id}` : undefined} hidden={id !== props.agent.id} className={id === props.agent.id ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
    <AgentChat {...props} agent={getAiAgent(id)} builder={builderFor?.(id)} visible={id === props.agent.id && props.visible !== false} draft={id === props.agent.id ? props.draft : null} className="min-h-0 flex-1" />
  </div>)}</div>;
}
