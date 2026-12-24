import type { AiAgent } from './agents';
export type SkillSuggestion = { label: string; description: string; prompt: string };
const suggestions: Partial<Record<AiAgent['id'], SkillSuggestion[]>> = {
  sage: [
    { label: 'Plan my week', description: 'Choose the next useful steps', prompt: 'Review my saved practice information and current tasks. Help me choose three priorities for this week, explain what is missing, and coordinate with the right teammates. Do not publish or send anything.' },
    { label: 'Improve my website', description: 'Bring in Webster', prompt: 'Help me improve my website. Inspect what is there, identify the highest-impact improvement, and bring in Webster for the website work. Keep changes as drafts; do not publish.' },
    { label: 'Plan referral outreach', description: 'Coordinate with Maildred', prompt: 'Help me plan referral outreach using my saved practice facts and contacts. Bring in Maildred for email work. Do not send messages or invent contacts.' },
  ],
  webster: [
    { label: 'Edit my website', description: 'Improve a draft, not the live site', prompt: 'Help me edit my website draft. First inspect my current website and ask which section or change I want if it is not clear. Do not publish.' },
    { label: 'Create a blog post', description: 'Prepare content for review', prompt: 'Prepare a blog post draft using my saved practice facts. Ask me for the topic and audience if missing. Avoid patient information, invented credentials, and unsupported medical claims. Save it using the available content tools; do not publish.' },
    { label: 'Review my website', description: 'Find practical improvements', prompt: 'Inspect my website and identify three specific improvements to clarity, navigation, or mobile readability. Report only what you can inspect and explain any access limits. Do not make changes yet.' },
  ],
  maildred: [
    { label: 'Draft a test email', description: 'Preview before any sending', prompt: 'Help me prepare a test email draft. Ask me for its purpose and intended test recipient if missing. Use my saved practice details and show the exact recipient, subject, and message for review. Do not send anything without my explicit approval.' },
    { label: 'Review my inbox', description: 'Find messages needing attention', prompt: 'Review my accessible business inbox and summarize messages that need attention. Use available inbox tools and state clearly if access is unavailable. Exclude patient records. Do not reply, send, delete, or mark messages read.' },
    { label: 'Prepare a follow-up', description: 'A relevant referral message', prompt: 'Help me prepare a referral follow-up using my saved contacts and available message history. Ask which contact if unclear. Do not invent previous conversations or send anything without my approval.' },
  ],
  revi: [
    { label: 'Draft a review reply', description: 'Warm and privacy-conscious', prompt: 'Help me draft a reply to a public review. Ask for the review text if unavailable. Never confirm a treatment relationship or reveal patient information. Prepare the response for my review; do not post it.' },
    { label: 'Prepare a review request', description: 'Neutral and pressure-free', prompt: 'Draft a neutral, optional review request for my practice. Do not offer incentives, screen recipients by satisfaction, or include patient details. Prepare it for my review; do not send it.' },
    { label: 'Review my reputation', description: 'Summarize available feedback', prompt: 'Summarize the public review feedback available to you and suggest practical improvements. Do not invent reviews or ratings, confirm patient relationships, or post any replies.' },
  ],
};
export function skillSuggestions(agent: AiAgent): SkillSuggestion[] {
  return agent.available && !agent.standby ? suggestions[agent.id] || [] : [];
}
export function appendSuggestion(current: string, prompt: string) {
  return current.trim() ? `${current}\n\n${prompt}` : prompt;
}
