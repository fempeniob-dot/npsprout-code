import type { AiAgent, AiAgentStatus } from './agents';
import type { FeedSession } from '@/lib/browser-vision/live-feed-types';
import { bubbleStatus } from './bubble-presence';
import type { TaskOutcomeStatus } from '@/lib/browser-vision/task-outcome';

type AgentId = AiAgent['id'];
export type ChatTabs = { selected: AgentId; open: AgentId[] };
export function initialChatTabs(id: AgentId): ChatTabs { return { selected: id, open: [id] }; }
/** Closing is presentation only. Mounted chats, drafts and tasks belong to the deck. */
export function changeChatTabs(state: ChatTabs, action: { type: 'open' | 'close'; id: AgentId }): ChatTabs {
  if (action.type === 'open') return { selected: action.id, open: state.open.includes(action.id) ? state.open : [...state.open, action.id] };
  const index = state.open.indexOf(action.id);
  if (index < 0) return state;
  const open = state.open.filter(id => id !== action.id);
  return { open, selected: state.selected === action.id ? open[Math.min(index, open.length - 1)] ?? state.selected : state.selected };
}

type TabJob = { agentId: string; running: boolean; control: string; question: string; phase?: string; startedAt?: number; outcome?: TaskOutcomeStatus };
export type ChatTabActivity = { label: string; detail: string; tone: 'quiet' | 'working' | 'attention' | 'done' };
/** Use real presence; idle is never presented as successful completion. */
export function chatTabActivity(agent: AiAgent, stored: AiAgentStatus, jobs: TabJob[], sessions: FeedSession[], busy: boolean): ChatTabActivity {
  const status = bubbleStatus(agent, stored, jobs, sessions, busy);
  if (status === 'standby') return { label: 'Standby', detail: 'Resting — no tasks assigned', tone: 'quiet' };
  if (status === 'unavailable') return { label: 'Coming soon', detail: 'Not available yet', tone: 'quiet' };
  if (status === 'paused') return { label: 'Needs you', detail: 'Paused — resume when you’re ready', tone: 'attention' };
  if (status === 'needs_approval') return { label: 'Needs you', detail: 'Waiting for your response', tone: 'attention' };
  if (status === 'working') {
    const job = jobs.find(j => j.agentId === agent.copilotAgentId && j.running);
    const phases: Record<string, string> = { inspecting: 'Checking the page', navigating: 'Opening a page', editing: 'Editing your page', refining: 'Refining your changes', verifying: 'Checking the result', recovering: 'Recovering from a problem', reassessing: 'Reviewing your changes', resuming: 'Resuming your task' };
    return { label: 'Working', detail: job?.phase && phases[job.phase] || (busy ? 'Preparing your response' : 'Working on your task'), tone: 'working' };
  }
  const latest = sessions.filter(s => s.agentId === agent.copilotAgentId).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  const lastJob = jobs.filter(j => j.agentId === agent.copilotAgentId).sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))[0];
  if (lastJob?.outcome && (!latest || (lastJob.startedAt ?? 0) >= Date.parse(latest.startedAt))) {
    if (lastJob.outcome === 'completed') return { label: 'Done', detail: 'Task completed and checked', tone: 'done' };
    if (lastJob.outcome === 'stopped') return { label: 'Stopped', detail: 'Task stopped', tone: 'quiet' };
    return { label: 'Needs you', detail: lastJob.outcome === 'unverified' ? 'Result not verified — review the chat' : lastJob.outcome === 'blocked' ? 'Task blocked — review the chat' : 'Task failed — review the chat', tone: 'attention' };
  }
  if (latest?.state === 'finished') return { label: 'Done', detail: 'Task finished — view the result in chat', tone: 'done' };
  if (latest?.state === 'failed') return { label: 'Needs you', detail: 'Task failed — review the details in chat', tone: 'attention' };
  if (latest?.state === 'stopped') return { label: 'Stopped', detail: 'Task stopped', tone: 'quiet' };
  return { label: 'Ready', detail: 'Ready when you are', tone: 'quiet' };
}
