// Reply pipeline (BUILD_PROMPT §3.3 + §7) shared by the website widget, the Meta webhook and the
// admin playground. Order: safety → caps → disclosure → retrieval → grounded generation → code checks
// → draft or send. Hand-offs pause the bot for that conversation until an admin resumes it
// (Chatwoot's bot-handoff pattern). Every decision is logged as a BrandVoiceEvent.
import { Prisma, type BrandVoiceAgent } from '@prisma/client';
import { prisma } from '@/lib/db';
import { openSecret } from '@/lib/listings/vault';
import { appUrl, sendEmail } from '@/lib/jobs/auth';
import { classifyByRules, classifyMessage, type SafetyVerdict } from './safety';
import { fillTemplate, isBotQuestion, isSmallTalk, mergeTemplates, splitForChannel, type ChannelKind, type SafetyCategory, type Templates } from './playbook';
import { retrieve, type Retrieval } from './retrieval';
import { checkGrounding, generateReply, type Turn } from './generate';
import { messageWindow, sendText } from './meta';

export type DecisionAction = 'reply' | 'disclose' | 'urgent' | 'handoff' | 'silent';

export interface RetrievedSummary {
  chunks: { title: string; score: number; coverage: number; preview: string }[];
  examples: number;
  totalChunks: number;
  fullContext: boolean;
}

export interface Decision {
  action: DecisionAction;
  category: SafetyCategory;
  safetySource: SafetyVerdict['source'];
  reply: string | null;
  sendNow: boolean;
  pause: boolean;
  status: 'open' | 'needs_human' | 'urgent';
  label: 'urgent' | 'needs-human' | null;
  reason: string;
  confidence: number | null;
  retrieved: RetrievedSummary | null;
  model: string | null;
  latencyMs: number;
}

export interface DecideContext { history: Turn[]; botTurns: number; firstBotMessage: boolean; monthlyUsed: number }

export type AgentConfig = Pick<BrandVoiceAgent,
  'id' | 'name' | 'practiceName' | 'persona' | 'tone' | 'templates' | 'mode' | 'voiceApproved' | 'confidenceThreshold' |
  'maxBotTurns' | 'monthlyReplyCap' | 'bookingUrl' | 'phone' | 'discloseFirst' | 'crisisAutoSend' | 'model'>;

/** Auto mode only sends when the practice has approved the voice; otherwise replies stay drafts. */
export function autoSendEnabled(agent: Pick<BrandVoiceAgent, 'mode' | 'voiceApproved'>): boolean {
  return agent.mode === 'auto' && agent.voiceApproved;
}

function summarize(r: Retrieval): RetrievedSummary {
  return {
    chunks: r.chunks.slice(0, 8).map((c) => ({ title: c.title, score: c.score, coverage: c.coverage, preview: c.content.slice(0, 160) })),
    examples: r.examples.length,
    totalChunks: r.totalChunks,
    fullContext: r.fullContext,
  };
}

export async function decide(agent: AgentConfig, text: string, ctx: DecideContext): Promise<Decision> {
  const started = Date.now();
  const templates = mergeTemplates(agent.templates);
  const vars = { practice: agent.practiceName || agent.name, bookingUrl: agent.bookingUrl, phone: agent.phone };
  const fill = (key: keyof Templates) => fillTemplate(templates[key], vars);
  const auto = autoSendEnabled(agent);
  const done = (d: Omit<Decision, 'latencyMs'>): Decision => ({ ...d, latencyMs: Date.now() - started });
  const disclosed = (reply: string) => (/\bautomated\b/i.test(reply) ? reply : `${fill('disclosure')} ${reply}`);
  const withDisclosure = (reply: string) => (agent.discloseFirst && ctx.firstBotMessage ? disclosed(reply) : reply);
  const none = { confidence: null, retrieved: null, model: null };

  const safety = await classifyMessage(text, ctx.history.filter((t) => t.role === 'contact').map((t) => t.content));
  if (safety.category === 'crisis' || safety.category === 'emergency') {
    return done({
      action: 'urgent', category: safety.category, safetySource: safety.source, reply: fill(safety.category),
      sendNow: agent.crisisAutoSend || auto, pause: true, status: 'urgent', label: 'urgent', reason: safety.reason, ...none,
    });
  }
  if (safety.category === 'clinical' || safety.category === 'human') {
    const base = fill(safety.category === 'clinical' ? 'clinical' : 'handoff');
    return done({
      action: 'handoff', category: safety.category, safetySource: safety.source,
      // "Are you a real person?" is also a request for a human: hand off, but always say it is automated.
      reply: isBotQuestion(text) ? disclosed(base) : withDisclosure(base),
      sendNow: auto, pause: true, status: 'needs_human', label: 'needs-human', reason: safety.reason, ...none,
    });
  }

  const handoff = (reason: string, key: keyof Templates, extra: Partial<Decision> = {}) => done({
    action: 'handoff', category: 'ok', safetySource: safety.source, reply: withDisclosure(fill(key)),
    sendNow: auto, pause: true, status: 'needs_human', label: 'needs-human', reason, ...none, ...extra,
  });

  if (ctx.monthlyUsed >= agent.monthlyReplyCap) {
    return done({
      action: 'silent', category: 'ok', safetySource: safety.source, reply: null, sendNow: false, pause: false,
      status: 'needs_human', label: 'needs-human', reason: `Monthly reply cap of ${agent.monthlyReplyCap} reached`, ...none,
    });
  }
  if (ctx.botTurns >= agent.maxBotTurns) return handoff(`Bot reply limit of ${agent.maxBotTurns} reached in this conversation`, 'handoff');

  if (isBotQuestion(text)) {
    const d = fill('disclosure');
    return done({
      action: 'disclose', category: 'ok', safetySource: safety.source, reply: /\?\s*$/.test(d) ? d : `${d} How can I help?`,
      sendNow: auto, pause: false, status: 'open', label: null, reason: 'Asked whether they are talking to a bot', ...none, confidence: 100,
    });
  }

  const smallTalk = isSmallTalk(text);
  const r = await retrieve(agent.id, text);
  const retrieved = summarize(r);
  if (!smallTalk && r.totalChunks === 0 && r.examples.length === 0) return handoff('No knowledge has been added yet', 'outOfScope', { retrieved });
  if (!smallTalk && !r.fullContext && r.lexicalHits === 0 && r.examples.length === 0) {
    return handoff('Nothing in the knowledge base matches this question', 'outOfScope', { retrieved });
  }

  let gen;
  try {
    gen = await generateReply(agent, text, ctx.history, r.chunks, r.examples, smallTalk);
  } catch (error) {
    return handoff(`AI reply unavailable: ${error instanceof Error ? error.message.slice(0, 160) : 'error'}`, 'handoff', { retrieved });
  }
  const extra = { retrieved, confidence: gen.confidence, model: gen.model };
  const grounding = [...r.chunks.map((c) => c.content), ...r.examples.map((e) => e.answer), agent.bookingUrl, agent.phone, agent.practiceName].join('\n');
  const check = gen.reply ? checkGrounding(gen.reply, grounding) : ({ ok: false, reason: 'The AI returned an empty reply' } as const);
  if (!check.ok) return handoff(check.reason, 'outOfScope', extra);
  if (!smallTalk) {
    if (!gen.answerable) return handoff(`Not answered by the knowledge base${gen.reason ? `: ${gen.reason}` : ''}`, 'outOfScope', extra);
    if (gen.handoff) return handoff(`The AI asked for a person${gen.reason ? `: ${gen.reason}` : ''}`, 'handoff', extra);
    if (gen.confidence < agent.confidenceThreshold) return handoff(`Confidence ${gen.confidence} is below the ${agent.confidenceThreshold} threshold`, 'outOfScope', extra);
  }
  return done({
    action: 'reply', category: 'ok', safetySource: safety.source, reply: withDisclosure(gen.reply), sendNow: auto, pause: false,
    status: 'open', label: null, reason: gen.reason || (smallTalk ? 'Greeting' : 'Answered from the knowledge base'), ...extra,
  });
}

// ---------- persistence ----------

export interface IncomingArgs { channelId: string; externalUserId: string; displayName?: string | null; text: string; externalId?: string | null; at?: Date }
export interface Recorded { duplicate: boolean; conversationId: string; messageId: string | null }

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

async function upsertConversation(agentId: string, args: IncomingArgs, at: Date) {
  const where = { channelId_externalUserId: { channelId: args.channelId, externalUserId: args.externalUserId } };
  const data = {
    create: { agentId, channelId: args.channelId, externalUserId: args.externalUserId, displayName: args.displayName || null, lastIncomingAt: at, lastMessageAt: at },
    update: { lastIncomingAt: at, lastMessageAt: at, ...(args.displayName ? { displayName: args.displayName } : {}) },
  };
  try {
    return await prisma.brandVoiceConversation.upsert({ where, ...data });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return prisma.brandVoiceConversation.upsert({ where, ...data }); // lost a create race; the row exists now
  }
}

/** Saves an incoming customer message. Meta retries with the same message id are reported as duplicates. */
export async function recordIncoming(args: IncomingArgs): Promise<Recorded> {
  const at = args.at ?? new Date();
  const channel = await prisma.brandVoiceChannel.findUnique({ where: { id: args.channelId }, select: { id: true, agentId: true } });
  if (!channel) throw new Error('Channel not found');
  const conversation = await upsertConversation(channel.agentId, args, at);
  if (conversation.status === 'resolved') {
    await prisma.brandVoiceConversation.update({ where: { id: conversation.id }, data: { status: 'open' } });
  }
  try {
    const message = await prisma.brandVoiceMessage.create({
      data: { conversationId: conversation.id, role: 'contact', content: args.text.trim().slice(0, 4000), status: 'received', externalId: args.externalId || null },
    });
    await prisma.brandVoiceChannel.update({ where: { id: channel.id }, data: { lastEventAt: at } });
    return { duplicate: false, conversationId: conversation.id, messageId: message.id };
  } catch (error) {
    if (isUniqueViolation(error)) return { duplicate: true, conversationId: conversation.id, messageId: null };
    throw error;
  }
}

async function logEvent(data: { agentId: string; conversationId?: string | null; messageId?: string | null; action: string; category?: string | null; reason?: string | null; confidence?: number | null; retrieved?: unknown; model?: string | null; latencyMs?: number | null }) {
  await prisma.brandVoiceEvent.create({
    data: { ...data, retrieved: data.retrieved === undefined || data.retrieved === null ? undefined : (data.retrieved as Prisma.InputJsonValue) },
  }).catch((e) => console.error('[brand-voice] event log failed', e));
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** Alerts the practice. The customer's words are NOT included (they may contain health information). */
async function notifyHandoff(agent: Pick<BrandVoiceAgent, 'id' | 'name' | 'notifyEmail'>, conversationId: string, kind: string, urgent: boolean, reason: string) {
  const to = agent.notifyEmail.trim();
  if (!to) return;
  const link = `${appUrl()}/admin/future-roadmaps/brand-voice?agent=${encodeURIComponent(agent.id)}&conversation=${encodeURIComponent(conversationId)}`;
  const subject = urgent ? `URGENT: a ${kind} message to ${agent.name} needs a person now` : `A ${kind} conversation with ${agent.name} needs a person`;
  const html = `<p>${urgent ? '<strong>Urgent.</strong> ' : ''}The Brand Voice Agent handed a ${esc(kind)} conversation to your team.</p><p>Reason: ${esc(reason)}</p><p><a href="${esc(link)}">Open the conversation</a></p><p>The message itself is not included in this email to protect privacy.</p>`;
  const res = await sendEmail({ notificationId: process.env.NOTIF_ID_BRAND_VOICE_AGENT_HANDOFF_ALERT, to, subject, html });
  if (!res.ok) console.error('[brand-voice] hand-off email failed', res.error);
}

const addLabel = (labels: string[], label: string | null) => (label && !labels.includes(label) ? [...labels, label] : labels);

async function loadHistory(conversationId: string, excludeId: string, before: Date): Promise<Turn[]> {
  const rows = await prisma.brandVoiceMessage.findMany({
    where: { conversationId, id: { not: excludeId }, status: { in: ['received', 'sent'] }, createdAt: { lte: before } },
    orderBy: { createdAt: 'desc' }, take: 12, select: { role: true, content: true },
  });
  return rows.reverse().map((r) => ({ role: r.role as Turn['role'], content: r.content }));
}

export function monthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function monthlyBotReplies(agentId: string): Promise<number> {
  return prisma.brandVoiceMessage.count({ where: { role: 'bot', createdAt: { gte: monthStart() }, conversation: { agentId } } });
}

export interface RespondResult { decision: Decision | null; botMessageId: string | null; delivery: DeliveryResult | null; skipped?: string }

/** Runs the pipeline for a saved incoming message and drafts or sends the bot's reply. */
export async function respond(messageId: string): Promise<RespondResult> {
  const message = await prisma.brandVoiceMessage.findUnique({ where: { id: messageId }, include: { conversation: { include: { agent: true, channel: true } } } });
  if (!message || message.role !== 'contact') return { decision: null, botMessageId: null, delivery: null, skipped: 'Not a customer message' };
  const { conversation } = message;
  const { agent, channel } = conversation;

  if (agent.mode === 'off' || conversation.botPaused || channel.status === 'disabled') {
    const why = agent.mode === 'off' ? 'Agent is off' : conversation.botPaused ? 'Bot is paused in this conversation' : 'Channel is disabled';
    // The bot stays silent, but crisis/emergency wording still flags the conversation for the team.
    const rules = classifyByRules(message.content);
    if (rules.category === 'crisis' || rules.category === 'emergency') {
      await prisma.brandVoiceConversation.update({ where: { id: conversation.id }, data: { status: 'urgent', labels: addLabel(conversation.labels, 'urgent') } });
      await logEvent({ agentId: agent.id, conversationId: conversation.id, messageId, action: 'flagged.urgent', category: rules.category, reason: `${rules.reason} (${why}, no auto-reply)` });
      await notifyHandoff(agent, conversation.id, channel.kind, true, rules.reason);
    } else {
      await logEvent({ agentId: agent.id, conversationId: conversation.id, messageId, action: 'skipped', reason: why });
    }
    return { decision: null, botMessageId: null, delivery: null, skipped: why };
  }

  const [history, botMessages, monthlyUsed] = await Promise.all([
    loadHistory(conversation.id, message.id, message.createdAt),
    prisma.brandVoiceMessage.count({ where: { conversationId: conversation.id, role: 'bot', status: { in: ['sent', 'draft'] } } }),
    monthlyBotReplies(agent.id),
  ]);
  const decision = await decide(agent, message.content, { history, botTurns: conversation.botTurns, firstBotMessage: botMessages === 0, monthlyUsed });

  let botMessageId: string | null = null;
  if (decision.reply) {
    const bot = await prisma.brandVoiceMessage.create({
      data: {
        conversationId: conversation.id, role: 'bot', content: decision.reply, status: 'draft',
        meta: { action: decision.action, category: decision.category, reason: decision.reason, confidence: decision.confidence, replyTo: message.id },
      },
    });
    botMessageId = bot.id;
  }
  await prisma.brandVoiceConversation.update({
    where: { id: conversation.id },
    data: {
      status: conversation.status === 'urgent' ? 'urgent' : decision.status,
      labels: addLabel(conversation.labels, decision.label),
      ...(decision.pause ? { botPaused: true } : {}),
      ...(decision.reply ? { botTurns: { increment: 1 }, lastMessageAt: new Date() } : {}),
    },
  });

  let delivery: DeliveryResult | null = null;
  if (botMessageId && decision.sendNow) delivery = await deliver(botMessageId, 'bot');
  const outcome = !decision.reply ? 'silent' : !decision.sendNow ? 'draft' : delivery?.ok ? 'sent' : 'failed';
  await logEvent({
    agentId: agent.id, conversationId: conversation.id, messageId: botMessageId ?? messageId, action: `${decision.action}.${outcome}`,
    category: decision.category, reason: delivery && !delivery.ok ? `${decision.reason} | send failed: ${delivery.error}` : decision.reason,
    confidence: decision.confidence, retrieved: decision.retrieved, model: decision.model, latencyMs: decision.latencyMs,
  });
  if (decision.label) await notifyHandoff(agent, conversation.id, channel.kind, decision.action === 'urgent', decision.reason);
  return { decision, botMessageId, delivery };
}

/** Convenience for callers that do not need to return before the reply is generated (tests, scripts). */
export async function handleIncoming(args: IncomingArgs): Promise<Recorded & { result: RespondResult | null }> {
  const recorded = await recordIncoming(args);
  if (recorded.duplicate || !recorded.messageId) return { ...recorded, result: null };
  return { ...recorded, result: await respond(recorded.messageId) };
}

// ---------- delivery + admin actions ----------

export type DeliveryResult = { ok: true; parts: number } | { ok: false; error: string };

const jsonObject = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/**
 * Sends a saved bot/admin message on its channel. Website messages are marked sent (the widget polls
 * for them). Meta messages respect the 24h window, are split to the channel's length limit, and an
 * invalid token marks the channel as errored so the admin reconnects it.
 */
export async function deliver(messageId: string, actor: 'bot' | 'admin'): Promise<DeliveryResult> {
  const m = await prisma.brandVoiceMessage.findUnique({ where: { id: messageId }, include: { conversation: { include: { channel: true } } } });
  if (!m) return { ok: false, error: 'Message not found' };
  if (m.status === 'sent') return { ok: true, parts: 0 };
  const channel = m.conversation.channel;
  const kind = channel.kind as ChannelKind;
  const fail = async (error: string, extraMeta: Record<string, unknown> = {}): Promise<DeliveryResult> => {
    await prisma.brandVoiceMessage.update({ where: { id: m.id }, data: { status: 'failed', error: error.slice(0, 500), meta: { ...jsonObject(m.meta), ...extraMeta } as Prisma.InputJsonValue } });
    return { ok: false, error };
  };
  if (kind === 'website') {
    await prisma.brandVoiceMessage.update({ where: { id: m.id }, data: { status: 'sent', error: null } });
    return { ok: true, parts: 1 };
  }
  const window = messageWindow({ kind, lastIncomingAt: m.conversation.lastIncomingAt, actor, humanAgentTag: channel.humanAgentTag });
  if (!window.ok) return fail(window.reason);
  const token = openSecret(channel.tokenSealed);
  if (!token) return fail('This channel has no working access token. Reconnect it under Channels.');
  const mids: string[] = [];
  for (const part of splitForChannel(m.content, kind)) {
    const res = await sendText({ kind, authMode: channel.authMode, externalId: channel.externalId, token, recipientId: m.conversation.externalUserId, text: part, window });
    if (!res.ok) {
      if (res.authError) await prisma.brandVoiceChannel.update({ where: { id: channel.id }, data: { status: 'error', lastError: res.error.slice(0, 500) } });
      return fail(res.error, { mids });
    }
    mids.push(res.messageId);
  }
  await prisma.brandVoiceMessage.update({
    where: { id: m.id },
    data: { status: 'sent', error: null, externalId: mids[0] ?? null, meta: { ...jsonObject(m.meta), mids, messagingType: window.messagingType } as Prisma.InputJsonValue },
  });
  if (channel.status === 'error') await prisma.brandVoiceChannel.update({ where: { id: channel.id }, data: { status: 'active', lastError: null } });
  return { ok: true, parts: mids.length };
}

async function conversationAgentId(conversationId: string): Promise<string | null> {
  const c = await prisma.brandVoiceConversation.findUnique({ where: { id: conversationId }, select: { agentId: true } });
  return c?.agentId ?? null;
}

/** Admin approves (optionally edits) a bot draft. Drafts are AI text, so Meta's 24h bot window applies. */
export async function approveDraft(messageId: string, editedContent?: string): Promise<DeliveryResult> {
  const m = await prisma.brandVoiceMessage.findUnique({ where: { id: messageId }, include: { conversation: { select: { agentId: true } } } });
  if (!m || m.role !== 'bot' || !['draft', 'failed'].includes(m.status)) return { ok: false, error: 'Only drafts (or failed sends) can be sent.' };
  const edited = typeof editedContent === 'string' && editedContent.trim() && editedContent.trim() !== m.content;
  if (edited) {
    await prisma.brandVoiceMessage.update({ where: { id: m.id }, data: { content: editedContent!.trim().slice(0, 4000), meta: { ...jsonObject(m.meta), edited: true } as Prisma.InputJsonValue } });
  }
  const res = await deliver(m.id, 'bot');
  await logEvent({ agentId: m.conversation.agentId, conversationId: m.conversationId, messageId: m.id, action: res.ok ? (edited ? 'draft.edited_sent' : 'draft.approved') : 'draft.failed', reason: res.ok ? null : res.error });
  return res;
}

export async function discardDraft(messageId: string): Promise<boolean> {
  const m = await prisma.brandVoiceMessage.findUnique({ where: { id: messageId }, include: { conversation: { select: { agentId: true } } } });
  if (!m || m.role !== 'bot' || !['draft', 'failed'].includes(m.status)) return false;
  await prisma.brandVoiceMessage.update({ where: { id: m.id }, data: { status: 'discarded' } });
  await logEvent({ agentId: m.conversation.agentId, conversationId: m.conversationId, messageId: m.id, action: 'draft.discarded' });
  return true;
}

/** A person replies from the Admin Hub inbox. A human taking over pauses the bot in that conversation. */
export async function sendManualReply(conversationId: string, text: string): Promise<DeliveryResult & { messageId?: string }> {
  const agentId = await conversationAgentId(conversationId);
  if (!agentId) return { ok: false, error: 'Conversation not found' };
  const content = text.trim().slice(0, 4000);
  if (!content) return { ok: false, error: 'Write a reply first.' };
  const m = await prisma.brandVoiceMessage.create({ data: { conversationId, role: 'admin', content, status: 'draft' } });
  await prisma.brandVoiceConversation.update({ where: { id: conversationId }, data: { botPaused: true, lastMessageAt: new Date() } });
  const res = await deliver(m.id, 'admin');
  await logEvent({ agentId, conversationId, messageId: m.id, action: res.ok ? 'admin.sent' : 'admin.failed', reason: res.ok ? null : res.error });
  return { ...res, messageId: m.id };
}

/** Re-enables the bot after a hand-off: clears hand-off labels and the bot-turn counter. */
export async function resumeBot(conversationId: string): Promise<boolean> {
  const c = await prisma.brandVoiceConversation.findUnique({ where: { id: conversationId } });
  if (!c) return false;
  await prisma.brandVoiceConversation.update({
    where: { id: c.id },
    data: { botPaused: false, botTurns: 0, status: 'open', labels: c.labels.filter((l) => l !== 'needs-human' && l !== 'urgent') },
  });
  await logEvent({ agentId: c.agentId, conversationId: c.id, action: 'bot.resumed' });
  return true;
}

export async function pauseBot(conversationId: string): Promise<boolean> {
  const c = await prisma.brandVoiceConversation.findUnique({ where: { id: conversationId }, select: { id: true, agentId: true } });
  if (!c) return false;
  await prisma.brandVoiceConversation.update({ where: { id: c.id }, data: { botPaused: true } });
  await logEvent({ agentId: c.agentId, conversationId: c.id, action: 'bot.paused' });
  return true;
}

export async function resolveConversation(conversationId: string): Promise<boolean> {
  const c = await prisma.brandVoiceConversation.findUnique({ where: { id: conversationId }, select: { id: true, agentId: true } });
  if (!c) return false;
  await prisma.brandVoiceConversation.update({ where: { id: c.id }, data: { status: 'resolved' } });
  await logEvent({ agentId: c.agentId, conversationId: c.id, action: 'conversation.resolved' });
  return true;
}

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * Meta echoes every message sent from the Page/IG account. Echoes of our own sends are ignored (matched
 * by message id or text, since the echo can arrive before the send call returns). Anything else was
 * typed by a person in Meta's own inbox: record it and pause the bot so it does not talk over them.
 */
export async function recordEcho(args: { channelId: string; externalUserId: string; text: string; externalId: string; at?: Date }): Promise<'ignored' | 'recorded' | 'own'> {
  const conversation = await prisma.brandVoiceConversation.findUnique({ where: { channelId_externalUserId: { channelId: args.channelId, externalUserId: args.externalUserId } } });
  if (!conversation) return 'ignored';
  const recent = await prisma.brandVoiceMessage.findMany({
    where: { conversationId: conversation.id, role: { in: ['bot', 'admin'] }, status: { not: 'discarded' }, createdAt: { gte: new Date(Date.now() - 30 * 60 * 1000) } },
    select: { externalId: true, content: true, meta: true },
  });
  const text = squash(args.text);
  const own = recent.some((m) => m.externalId === args.externalId
    || (Array.isArray(jsonObject(m.meta).mids) && (jsonObject(m.meta).mids as unknown[]).includes(args.externalId))
    || (text.length > 0 && squash(m.content).includes(text)));
  if (own) return 'own';
  try {
    const m = await prisma.brandVoiceMessage.create({ data: { conversationId: conversation.id, role: 'admin', content: args.text.slice(0, 4000), status: 'sent', externalId: args.externalId, meta: { via: 'meta_inbox' } } });
    await prisma.brandVoiceConversation.update({ where: { id: conversation.id }, data: { botPaused: true, lastMessageAt: args.at ?? new Date() } });
    await logEvent({ agentId: conversation.agentId, conversationId: conversation.id, messageId: m.id, action: 'human.replied_in_meta', reason: 'A person replied from the Meta inbox, so the bot paused' });
    return 'recorded';
  } catch (error) {
    if (isUniqueViolation(error)) return 'own';
    throw error;
  }
}

/** Playground: the same decisions as live traffic, without saving, sending or counting toward the cap. */
export async function playground(agentId: string, text: string, history: Turn[]): Promise<Decision | null> {
  const agent = await prisma.brandVoiceAgent.findUnique({ where: { id: agentId } });
  if (!agent) return null;
  const botTurns = history.filter((t) => t.role === 'bot').length;
  return decide(agent, text, { history: history.slice(-12), botTurns, firstBotMessage: botTurns === 0, monthlyUsed: 0 });
}
