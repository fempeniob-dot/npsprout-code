from pathlib import Path
import re
root = Path('/home/ubuntu/marketing_app/nextjs_space')
def edit(path, old, new):
    p=root/path
    s=p.read_text()
    assert old in s, (path, old)
    p.write_text(s.replace(old,new))
# Display/prompt names only: stable IDs, API paths and stored history remain intact.
for name in ['components/concierge-widget.tsx','components/support/member-support-panel.tsx','components/support/conversation-reader.tsx','lib/concierge-knowledge.ts','lib/support/ava.ts','lib/support/ava-actions/runner.ts','lib/support/ava-actions/registry.ts','lib/release-notes.ts','app/api/support/act/route.ts']:
    p=root/name
    p.write_text(re.sub(r'\bAva\b','Sprout',p.read_text()))
for name in ['components/ai-team/primitives.tsx','components/ai-team/home-team-card.tsx','components/ai-team/team-panel.tsx','components/ai-team/agent-chat.tsx','lib/ai-team/engine.ts','lib/copilot/agents.ts','lib/ai-team/personality.ts']:
    p=root/name
    p.write_text(re.sub(r'\bSage\b','Sprout',p.read_text()))
edit('components/ai-team/team-panel.tsx', '// Ava widget shell', '// Sprout widget shell')
edit('components/ai-team/team-panel.tsx', "'NP Sprout · five helpers, one plan'", "'NP Sprout · your team, together'")
edit('components/ai-team/team-panel.tsx', "const statusOf = (id: AiAgent['id']) => sessions.some", "const statusOf = (id: AiAgent['id']) => getAiAgent(id).standby ? 'standby' as const : sessions.some")
edit('components/ai-team/primitives.tsx', "opacity: dim ? 0.55 : 1", "opacity: dim && !agent.standby ? 0.55 : 1")
edit('components/ai-team/primitives.tsx', "agent.available ? `Chat with ${agent.name}` : 'Coming soon'", "agent.available ? `Chat with ${agent.name}` : agent.standby ? 'Standby' : 'Coming soon'")
# A standby card is a separate component so no chat effects can run for Ava.
edit('components/ai-team/agent-chat.tsx', "export default function AgentChat({", "export default function AgentChat(props: Props) {\n  if (props.agent.standby) return <StandbyCard onSwitchAgent={props.onSwitchAgent} className={props.className} />;\n  return <ActiveAgentChat {...props} />;\n}\n\nfunction ActiveAgentChat({")
edit('components/ai-team/agent-chat.tsx', "'use client';", "'use client';\n\nimport StandbyCard from './standby-card';")
edit('components/ai-team/agent-chat.tsx', "I'm Sprout, your Growth Coach. Ask me anything about NP Sprout, or tell me what to do right on your screen with the live spotlight cursor.", "I'm Sprout, your team leader and growth coach. Start with me — I’ll help you find your way or bring in the right teammate.")
# Preserve the member's manual order when a new mascot joins.
edit('components/ai-team/agent-rail.tsx', "if (!Array.isArray(parsed) || parsed.length !== DEFAULT_ORDER.length || !DEFAULT_ORDER.every(id => parsed.includes(id))) return DEFAULT_ORDER;\n    return parsed;", "if (!Array.isArray(parsed)) return DEFAULT_ORDER;\n    const kept = [...new Set(parsed.filter(id => DEFAULT_ORDER.includes(id as AiAgent['id'])))];\n    return [...kept, ...DEFAULT_ORDER.filter(id => !kept.includes(id))];")
# Standby mascots must not become programmable from knowledge/design-preview screens.
for path, fn in [('components/ai-team/knowledge-base.tsx','KnowledgeBase'),('components/ai-team/knowledge-preview.tsx','KnowledgePreview')]:
    edit(path, "'use client';", "'use client';\nimport StandbyCard from './standby-card';")
    old=f"export default function {fn}({{ selectedId, onSelect }}: {{ selectedId: AiAgent['id']; onSelect: (id: AiAgent['id']) => void }}) {{"
    new=f"export default function {fn}(props: {{ selectedId: AiAgent['id']; onSelect: (id: AiAgent['id']) => void }}) {{\n  if (getAiAgent(props.selectedId).standby) return <StandbyCard onSwitchAgent={{props.onSelect}} />;\n  return <Active{fn} {{...props}} />;\n}}\n\nfunction Active{fn}({{ selectedId, onSelect }}: {{ selectedId: AiAgent['id']; onSelect: (id: AiAgent['id']) => void }}) {{"
    edit(path,old,new)
# No working narration or example knowledge assigned to Ava.
p=root/'lib/ai-team/personality.ts'
s=p.read_text(); start=s.index('  ava: {'); end=s.index('  sage: {',start)
s=s[:start]+"  ava: { here: 'Ava is on standby', acknowledge: [], working: [], done: [] },\n"+s[end:]
s=s.replace("`ava` is the orchestrator voice for coordination states.","`ava` is a decorative standby mascot, never an execution voice.")
s=s.replace("return lines[((index % lines.length) + lines.length) % lines.length];", "return lines.length ? lines[((index % lines.length) + lines.length) % lines.length] : '';")
s=s.replace("export function phaseLine(agentId: string, phase: Phase, seed = 0): string {", "export function phaseLine(agentId: string, phase: Phase, seed = 0): string {\n  if (agentId.replace(/^team-/, '') === 'ava') return '';")
p.write_text(s)
edit('lib/ai-team/status-dialogues.ts', 'export const STATUS_DIALOGUES: Registry = {', 'export const STATUS_DIALOGUES: Registry = {\n  ava: {}, // Standby: no fabricated task activity.')
edit('lib/ai-team/knowledge-preview.ts', "const examples: Record<AiAgent['id'], [string, string, string]>", "const examples: Record<Exclude<AiAgent['id'], 'ava'>, [string, string, string]>")
edit('lib/ai-team/knowledge-preview.ts', "const make = (id: AiAgent['id'])", "const make = (id: Exclude<AiAgent['id'], 'ava'>)")
edit('lib/ai-team/knowledge-preview.ts', "return { sage: make('sage')", "return { ava: { skills: [], sources: [], tools: [], activity: [] }, sage: make('sage')")
edit('lib/ai-team/knowledge-preview.ts', "  const current = store[agent];", "  if (agent === 'ava') return store;\n  const current = store[agent];")
# Keep all capabilities on Sprout, never create an Ava executable persona.
edit('lib/copilot/agents.ts', "You are Sprout, the Growth Coach & Full-App Operator.", "You are Sprout, the encouraging leader of the NP Sprout team, Growth Coach & Full-App Operator. Be warm, helpful and clear; help members find the right teammate. Ava is a decorative standby mascot with no role, knowledge or tools; never delegate work to her. Your former display name was Sage; your name now is Sprout.")
edit('lib/copilot/agents.ts', "if (id && id.startsWith('team-')) {", "if (id === 'team-ava' || id === 'ava') throw new Error('Ava is on standby. No executable persona is configured.');\n  if (id && id.startsWith('team-')) {")
edit('lib/copilot/agents.ts', "if (agent.audience !== 'team' || agent.id === 'team-desi') return agent;", "if (agent.audience !== 'team' || agent.id === 'team-desi' || agent.id === 'team-ava') return agent;")
edit('lib/copilot/agents.ts', "a.id !== 'team-desi' &&", "a.id !== 'team-desi' && a.id !== 'team-ava' &&")
# Cached/source documents can contain the old names; current identity is authoritative.
for path, marker in [('lib/concierge-knowledge.ts','You are "Sprout",'),('lib/support/ava.ts','You are "Sprout",')]:
    edit(path,marker,'Your current name is Sprout, the helpful, encouraging team leader. Legacy help materials may call the assistant Ava or Sage; those are old names, not your identity. Ava is now a separate standby mascot with no role, knowledge or tools. '+marker)
edit('tests/ava-email.test.ts', "startsWith('You are Ava')", "startsWith('You are Sprout')")
print('Phase 1 identity and standby edits applied.')
