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
  /** False = gated ("Unavailable"). The agent is shown but cannot take work. */
  available: boolean;
  /** Decorative teammate only: no chat, knowledge, tools, or execution. */
  standby?: boolean;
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
    starters: ['Help me improve my website', 'Help me find referral partners', 'Help me update my directory listings'],
  },
  {
    id: 'webster', name: 'Webster', role: 'Website & SEO', tagline: 'Keeps your website and Google presence sharp.',
    tint: '#dfe6ee', ink: '#3b5676', mascot: '/mascots/webster.png', available: true, copilotAgentId: 'team-webster', area: 'website',
    starters: ['Review my website and suggest 3 fixes', 'Write a warmer About section', 'What is missing on my site?'],
  },
  {
    id: 'maildred', name: 'Maildred', role: 'Referrals & Email', tagline: 'Drafts outreach and follow-ups to referral partners.',
    tint: '#e8e2ee', ink: '#5e4b7a', mascot: '/mascots/maildred.png', available: true, copilotAgentId: 'team-maildred', area: 'referrals',
    starters: ['Who should I follow up with this week?', 'Draft an intro email to a nearby clinic', 'Write a thank-you note to a referrer'],
  },
  {
    id: 'revi', name: 'Revi', role: 'Reviews & Reputation', tagline: 'Helps you ask for and respond to reviews.',
    tint: '#f3e2df', ink: '#9a4f4a', mascot: '/mascots/revi.png', available: true, copilotAgentId: 'team-revi', area: 'reviews',
    starters: ['Write a review request I can text to patients', 'Draft a kind reply to a 3-star review', 'How do I get more Google reviews?'],
  },
  {
    id: 'desi', name: 'Desi', role: 'Front Desk', tagline: 'Intake and scheduling help — coming soon.',
    tint: '#f4e8d8', ink: '#8a5a2b', mascot: '/mascots/desi.png', available: false, copilotAgentId: 'team-desi', area: 'frontdesk',
    starters: [],
  },
  {
    id: 'ava', name: 'Ava', role: 'Standby', tagline: 'Resting her eyes. No role or tasks assigned yet.',
    tint: '#eee8f4', ink: '#65527a', mascot: '/mascots/ava-standby-v1.png', available: false, standby: true,
    copilotAgentId: 'team-ava', area: 'overview', starters: [],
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
  needs_approval: 'Needs approval',
  paused: 'Paused',
  unavailable: 'Unavailable',
  standby: 'Standby',
};

/** Dot + text colors for the status pill (NP Sprout palette: action green, clay for attention). */
export const STATUS_STYLE: Record<AiAgentStatus, { dot: string; text: string; bg: string }> = {
  ready: { dot: '#23864f', text: '#14362a', bg: '#f2f6f2' },
  working: { dot: '#23864f', text: '#14362a', bg: '#e3f4ea' },
  needs_approval: { dot: '#c2714f', text: '#a35a3b', bg: '#f6eae2' },
  paused: { dot: '#9aa39c', text: '#4a5a52', bg: '#f2f6f2' },
  unavailable: { dot: '#c9c3b8', text: '#6b7194', bg: '#f5f3ee' },
  standby: { dot: '#9884ad', text: '#65527a', bg: '#eee8f4' },
};
