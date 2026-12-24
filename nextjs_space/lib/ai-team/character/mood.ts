// Maps the team's real presence (jobs, visual sessions, chat activity and the
// persisted task outcome) to a character mood. Reuses chatTabActivity so the
// mascot can never look more successful than the status text next to it.
import type { AiAgent, AiAgentStatus } from '@/lib/ai-team/agents';
import { bubbleStatus } from '@/lib/ai-team/bubble-presence';
import { chatTabActivity } from '@/lib/ai-team/chat-tabs';
import type { Mood } from './controller';

type Args = Parameters<typeof chatTabActivity>;

export function characterMood(agent: AiAgent, stored: AiAgentStatus, jobs: Args[2], sessions: Args[3], busy: boolean): Mood {
  const status = bubbleStatus(agent, stored, jobs, sessions, busy);
  if (status === 'standby') return 'standby';
  if (status === 'unavailable') return 'unavailable';
  if (status === 'paused') return 'paused';
  if (status === 'needs_approval') return 'waiting';
  if (status === 'working') {
    const job = jobs.find(j => j.agentId === agent.copilotAgentId && j.running);
    const session = sessions.find(s => s.agentId === agent.copilotAgentId && s.state === 'running');
    return job || session ? 'working' : 'thinking';
  }
  const activity = chatTabActivity(agent, stored, jobs, sessions, busy);
  if (activity.label === 'Done') return 'completed';
  if (activity.label === 'Stopped') return 'stopped';
  if (activity.label === 'Needs you') return 'failed';
  return 'ready';
}

/** Mood for a workspace panel given the activity already computed for its header. */
export function moodFromActivity(activity: { label: string; tone: string; detail: string }, agent: AiAgent): Mood {
  if (agent.standby) return 'standby';
  if (!agent.available) return 'unavailable';
  if (activity.label === 'Working') return activity.detail === 'Preparing your response' ? 'thinking' : 'working';
  if (activity.label === 'Done') return 'completed';
  if (activity.label === 'Stopped') return 'stopped';
  if (activity.label === 'Needs you') return activity.detail.startsWith('Paused') ? 'paused' : activity.detail.startsWith('Waiting') ? 'waiting' : 'failed';
  return 'ready';
}
