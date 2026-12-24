import { AI_AGENTS } from './agents';
export const KB_MAX_BYTES = 8 * 1024 * 1024;
export const KB_MAX_TEXT = 120_000;
export const KB_MAX_CHUNKS = 160;
export type KnowledgePart = { location: string; text: string };
export type KnowledgeExtraction = { parts: KnowledgePart[]; warnings: string[] };
export function knowledgeAgent(id: string) {
  const agent = AI_AGENTS.find(a => a.id === id || a.copilotAgentId === id);
  if (!agent) throw new Error('Unknown agent.');
  if (agent.standby) throw new Error('This agent is on standby. Knowledge and tools are not enabled.');
  return agent;
}
export function knowledgeTerms(text: string): string[] {
  return [...new Set((text.toLowerCase().match(/[a-z0-9]{3,40}/g) || []).filter(w => !['the','and','for','with','this','that','from','what','your','have','please'].includes(w)))].slice(0, 300);
}
export function assertKnowledgeSafe(text: string) {
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:sk-[a-zA-Z0-9_-]{20,}|gh[pousr]_[a-zA-Z0-9]{20,}|AKIA[A-Z0-9]{16})\b|(?:api[_ -]?key|access[_ -]?token|password|secret)\s*[:=]\s*["']?[^\s"']{12,}/i.test(text)) throw new Error('Possible credentials detected. Remove secrets before importing.');
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(text)) throw new Error('Possible sensitive identifier detected. Remove personal data before importing.');
}
export function chunkKnowledge(parts: KnowledgePart[]): KnowledgePart[] {
  const chunks: KnowledgePart[] = [];
  let total=0;
  for (const part of parts) {
    assertKnowledgeSafe(part.text);
    total += part.text.length;
    if(total > KB_MAX_TEXT) throw new Error('Extracted content exceeds the import limit. Split this source into smaller files.');
    for(let start=0;start<part.text.length;start+=1800) {
      const text=part.text.slice(start,start+1800).trim();
      if(text)chunks.push({location: part.location + (part.text.length>1800 ? ` · characters ${start+1}–${Math.min(start+1800,part.text.length)}` : ''), text});
      if(chunks.length>KB_MAX_CHUNKS)throw new Error('Too many source sections. Split this source into smaller files.');
    }
  }
  if(!chunks.length)throw new Error('No readable content was found.');
  return chunks;
}
export const KB_STATUS: Record<string,string> = {queued:'Queued',processing:'Extracting',review:'Needs review',approved:'Available to agent',disabled:'Disabled',failed:'Needs attention',cancelled:'Cancelled'};
