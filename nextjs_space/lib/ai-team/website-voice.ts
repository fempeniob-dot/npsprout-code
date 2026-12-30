import { prisma } from '@/lib/db';
import { WebsiteEditError } from '@/lib/visual-builder/edit';
import { buildVoiceBlock, mergeVoiceProfile, parseVoiceProfile, type VoiceProfile } from '@/lib/website-voice-memory';
import { ownAuthor } from './website-actions';

const read = async (userId: string) => {
  const row = await prisma.websiteSettings.findUnique({ where: { userId }, select: { assistantMemory: true } });
  return row && parseVoiceProfile(row.assistantMemory);
};
/** How the member wants to sound, for the agent that writes their website. Empty when they never said. */
export const voiceFor = async (userId: string) => { const voice = await read(userId); return voice ? buildVoiceBlock(voice) : ''; };

const list = (value: unknown) => (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []).flatMap(item => (typeof item === 'string' && item.trim() ? [item.trim().toLowerCase().slice(0, 40)] : []));
/** Only what the member named changes. A word is never on both lists. */
export function nextVoice(now: VoiceProfile, p: Record<string, unknown>): VoiceProfile {
  const avoid = list(p.avoidWords), prefer = list(p.preferWords), forget = new Set(list(p.forgetWords));
  const keep = (old: string[], added: string[], other: string[]) => [...new Set([...added, ...old.filter(word => !forget.has(word) && !other.includes(word))])];
  return mergeVoiceProfile(now, { ...(typeof p.tone === 'string' ? { tone: p.tone } : {}), avoidWords: keep(now.avoidWords, avoid, prefer), preferWords: keep(now.preferWords, prefer, avoid) });
}
export async function setVoice(userId: string, p: Record<string, unknown>) {
  await ownAuthor(userId);
  const now = await read(userId);
  if (!now) throw new WebsiteEditError('There is no website yet, so there is nowhere to keep this. Start the website first.');
  const next = nextVoice(now, p), shape = (voice: VoiceProfile) => JSON.stringify([voice.tone, voice.avoidWords, voice.preferWords]);
  if (shape(next) === shape(now)) throw new WebsiteEditError('Your website voice already says that, so there was nothing to change.');
  await prisma.websiteSettings.update({ where: { userId }, data: { assistantMemory: next as object } });
  return { ok: true, voice: buildVoiceBlock(next), note: 'Remembered for new words on the website. Nothing on the website changed. Tell the member that in one line.' };
}
