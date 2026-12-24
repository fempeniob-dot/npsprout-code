// Content Network channel catalogue (admin-only syndication module).
// All channels remain manual-only. A stored destination flag is not connection
// verification and never authorizes a send. Provider dispatch is not enabled.

export type ChannelKey =
  | 'gbp'
  | 'facebook'
  | 'threads'
  | 'linkedin'
  | 'bluesky'
  | 'wordpress'
  | 'medium'
  | 'tumblr'
  | 'blogger'
  | 'reddit';

export type ChannelDef = {
  key: ChannelKey;
  label: string;
  /** How the per-channel draft should be angled/sized. Fed to the LLM. */
  angle: string;
  /** Soft word budget for the generated draft. */
  words: number;
  /** All channels use shared marketing-content checks; longform also requires source links. */
  longform: boolean;
  /** False until a separately verified outbound provider is enabled. */
  canPublish: boolean;
  /** Sub-status shown under the destination name in the Distribute-to rail. */
  status: string;
};

export const CHANNELS: ChannelDef[] = [
  {
    key: 'facebook',
    label: 'Facebook Pages',
    angle: 'A warm, community-facing update for the practice Facebook Page. Friendly, first person plural.',
    words: 90,
    longform: false,
    canPublish: false,
    status: 'Not connected',
  },
  {
    key: 'threads',
    label: 'Threads',
    angle: 'A short, conversational take for Threads. One clear idea, approachable tone, no hashtags spam.',
    words: 60,
    longform: false,
    canPublish: false,
    status: 'Not connected',
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    angle: 'A credible, professional note for LinkedIn aimed at referring clinicians and the local community.',
    words: 120,
    longform: false,
    canPublish: false,
    status: 'Not connected',
  },
  {
    key: 'bluesky',
    label: 'Bluesky',
    angle: 'A concise, plain-spoken post for Bluesky. One useful takeaway.',
    words: 55,
    longform: false,
    canPublish: false,
    status: 'Not connected',
  },
  {
    key: 'gbp',
    label: 'Google Business Profile',
    angle: 'A local Google Business Profile update. Lead with the benefit to nearby patients and a soft call to action.',
    words: 90,
    longform: false,
    canPublish: false,
    status: 'Manual draft/export only. No verified publishing connection.',
  },
  {
    key: 'wordpress',
    label: 'Private WordPress Blog',
    angle: 'A full blog post for the practice WordPress site, grounded in the original article with a distinct intro.',
    words: 450,
    longform: true,
    canPublish: false,
    status: 'Not connected',
  },
  {
    key: 'medium',
    label: 'Medium',
    angle: 'A reflective, editorial version suited to Medium readers.',
    words: 400,
    longform: true,
    canPublish: false,
    status: 'Copy the draft into Medium, then save the published URL.',
  },
  {
    key: 'tumblr',
    label: 'Tumblr',
    angle: 'A casual, readable post for Tumblr with a clear hook.',
    words: 180,
    longform: false,
    canPublish: false,
    status: 'Not connected',
  },
  {
    key: 'blogger',
    label: 'Blogger',
    angle: 'A straightforward blog post for Blogger, grounded in the original article.',
    words: 350,
    longform: true,
    canPublish: false,
    status: 'Not connected',
  },
  {
    key: 'reddit',
    label: 'Reddit',
    angle: 'A genuinely helpful, non-promotional answer suited to a relevant subreddit. No marketing language.',
    words: 160,
    longform: false,
    canPublish: false,
    status: 'Copy the draft into Reddit, then save the published URL.',
  },
];

export const CHANNEL_MAP: Record<string, ChannelDef> = Object.fromEntries(CHANNELS.map((c) => [c.key, c]));

export function channelLabel(key: string): string {
  return CHANNEL_MAP[key]?.label || key;
}
