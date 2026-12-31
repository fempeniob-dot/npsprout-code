// NP Sprout AI team — client-safe registry of the mascots shown in the Sprout
// widget, the /workspace page and the Home card. Colors are NP Sprout tints
// (Quiet Practice palette), never the neon accents of the reference mockups.

export type AiAgentStatus = 'ready' | 'working' | 'needs_approval' | 'paused' | 'unavailable' | 'standby';

export type AiAgent = {
  id: 'sage' | 'webster' | 'maildred' | 'revi' | 'desi' | 'ava';
  name: string;
  role: string;
  tagline: string;
  /** Soft background tint for the mascot circle and cards. */
  tint: string;
  /** Darker ink used for the agent's name on its tint. */
  ink: string;
  mascot: string;
  /** False = "Coming soon". The agent is shown but cannot take work. */
  available: boolean;
  /** Decorative teammate only: no chat, knowledge, tools, or execution. */
  standby?: boolean;
  /** On standby as a chat teammate, but at work on another screen: how the agent looks and reads there. */
  atWork?: Pick<AiAgent, 'role' | 'tagline' | 'mascot'>;
  /** What members read when they open a teammate that is not available yet. */
  comingSoon?: string;
  /** Copilot persona id (lib/copilot/agents.ts) that answers task requests. */
  copilotAgentId: string;
  starters: string[];
  /** Which product areas this agent reports on in Results. */
  area: 'overview' | 'website' | 'referrals' | 'reviews' | 'frontdesk';
};

export const AI_AGENTS: AiAgent[] = [
  {
    id: 'sage', name: 'Sprout', role: 'Team Leader & Growth Coach', tagline: 'Your encouraging guide. Start with me — I’ll help you and bring in the right teammate.',
    tint: '#dce5dc', ink: '#2f5d47', mascot: '/mascots/sprout-v1.png', available: true, copilotAgentId: 'team-sage', area: 'overview',
    starters: ['Improve my website', 'Find referral partners near me', 'Check my directory listings'],
  },
  {
    id: 'webster', name: 'Webster', role: 'Website & SEO', tagline: 'Keeps your website and Google presence sharp.',
    tint: '#dfe6ee', ink: '#3b5676', mascot: '/mascots/webster.png', available: true, copilotAgentId: 'team-webster', area: 'website',
    starters: ['Fix the 3 weakest parts of my website', 'Make my About section warmer', 'Add my hours to my website'],
  },
  {
    id: 'maildred', name: 'Maildred', role: 'Referrals & Email', tagline: 'Drafts outreach and follow-ups to referral partners.',
    tint: '#e8e2ee', ink: '#5e4b7a', mascot: '/mascots/maildred.png', available: true, copilotAgentId: 'team-maildred', area: 'referrals',
    starters: ['Follow up with everyone who is due this week', 'Write to 3 nearby clinics', 'Thank a referrer for me'],
  },
  {
    id: 'revi', name: 'Revi', role: 'Reviews & Reputation', tagline: 'Help with your reviews — coming soon.',
    tint: '#f3e2df', ink: '#9a4f4a', mascot: '/mascots/revi.png', available: false, copilotAgentId: 'team-revi', area: 'reviews',
    comingSoon: 'Help with reviews is coming soon.', starters: [],
  },
  {
    id: 'desi', name: 'Desi', role: 'Front Desk', tagline: 'Intake and scheduling help — coming soon.',
    tint: '#f4e8d8', ink: '#8a5a2b', mascot: '/mascots/desi.png', available: false, copilotAgentId: 'team-desi', area: 'frontdesk',
    comingSoon: 'Front-desk help is coming soon.',
    starters: [],
  },
  {
    id: 'ava', name: 'Ava', role: 'Standby', tagline: 'Resting her eyes. No role or tasks assigned yet.',
    tint: '#eee8f4', ink: '#65527a', mascot: '/mascots/ava-standby-v1.png', available: false, standby: true,
    copilotAgentId: 'team-ava', area: 'overview', starters: [],
    atWork: { role: 'Inbox', tagline: 'Helps you answer messages.', mascot: '/mascots/ava-v1.png' },
  },
];

export const DEFAULT_AGENT_ID: AiAgent['id'] = 'sage';

export function getAiAgent(id: string | null | undefined): AiAgent {
  const key = id === 'sprout' || id === 'team-sprout' ? 'sage' : id?.replace(/^team-/, '');
  return AI_AGENTS.find((a) => a.id === key) || AI_AGENTS[0];
}

export const STATUS_LABEL: Record<AiAgentStatus, string> = {
  ready: 'Ready',
  working: 'Working',
  needs_approval: 'Needs your OK',
  paused: 'Paused',
  unavailable: 'Coming soon',
  standby: 'Standby',
};

/** The agent as shown on the screen where the agent works. Ava is awake in the Inbox, and on standby in the team chat. */
export function agentAtWork(id: AiAgent['id']): AiAgent {
  const agent = getAiAgent(id);
  return agent.atWork ? { ...agent, ...agent.atWork } : agent;
}

/** Dot + text colors for the status pill (NP Sprout palette: action green, clay for attention). */
export const STATUS_STYLE: Record<AiAgentStatus, { dot: string; text: string; bg: string }> = {
  ready: { dot: '#23864f', text: '#14362a', bg: '#f2f6f2' },
  working: { dot: '#23864f', text: '#14362a', bg: '#e3f4ea' },
  needs_approval: { dot: '#c2714f', text: '#a35a3b', bg: '#f6eae2' },
  paused: { dot: '#9aa39c', text: '#4a5a52', bg: '#f2f6f2' },
  unavailable: { dot: '#c9c3b8', text: '#6b7194', bg: '#f5f3ee' },
  standby: { dot: '#9884ad', text: '#65527a', bg: '#eee8f4' },
};
