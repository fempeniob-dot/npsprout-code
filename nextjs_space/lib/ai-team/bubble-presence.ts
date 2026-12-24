import type { AiAgent, AiAgentStatus } from './agents';
import type { FeedSession } from '@/lib/browser-vision/live-feed-types';

type JobPresence = { agentId: string; running: boolean; control: string; question: string };
/** Presentation only: never starts, resumes, or completes an agent task. */
export function bubbleStatus(agent: AiAgent, stored: AiAgentStatus, jobs: JobPresence[], sessions: FeedSession[], chatBusy: boolean): AiAgentStatus {
  if (agent.standby) return 'standby';
  if (!agent.available) return 'unavailable';
  const job = jobs.find(j => j.agentId === agent.copilotAgentId && j.running);
  if (job) {
    if (job.control === 'paused' || job.control === 'user_control') return 'paused';
    if (job.question) return 'needs_approval';
    return 'working';
  }
  const session = sessions.find(s => s.agentId === agent.copilotAgentId && ['running', 'paused', 'waiting_for_user', 'waiting_for_approval'].includes(s.state));
  if (session) {
    if (session.userControl || session.state === 'paused') return 'paused';
    if (session.state === 'waiting_for_user' || session.state === 'waiting_for_approval') return 'needs_approval';
    return 'working';
  }
  return chatBusy ? 'working' : stored;
}
