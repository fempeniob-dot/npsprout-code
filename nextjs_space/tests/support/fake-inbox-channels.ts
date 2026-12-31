// Mock server wrapper for Item 66 Part 1 channel screens, website chat, and restored "More" thread tools.
// Wraps fakeInbox() without modifying tests/support/fake-inbox.ts.
import type { ChannelView, WhatsAppTemplateView } from '@/lib/messaging/channel-contracts';
import type { InboxFlags } from '@/lib/messaging/flags';
import { fakeInbox } from './fake-inbox';

const ago = (hours: number) => new Date(Date.now() - hours * 3600000).toISOString();
const ahead = (hours: number) => new Date(Date.now() + hours * 3600000).toISOString();

export function fakeInboxChannels(options: {
  empty?: boolean;
  includeChannelsThreads?: boolean;
  crisis?: boolean;
  flags?: Partial<InboxFlags>;
  channels?: ChannelView[];
  /** An answer from a server that does not say yet who is waiting. */
  noWaiting?: boolean;
} = {}) {
  const base = fakeInbox({ empty: options.empty });
  const flags: InboxFlags = {
    webChat: true,
    sms: false,
    meta: false,
    whatsapp: false,
    patientSuggest: false,
    ...options.flags,
  };
  const channels: ChannelView[] = options.channels ?? [
    { kind: 'website', status: flags.webChat ? 'off' : 'not_available', live: false, needsPublish: false, widgetKey: 'bvw_testKey1234567890' },
    { kind: 'facebook', status: flags.meta ? 'connected' : 'not_available', accountName: 'Willow Street Psychiatry (sample Page)' },
    { kind: 'instagram', status: flags.meta ? 'needs_attention' : 'not_available', lastError: null },
    { kind: 'whatsapp', status: flags.whatsapp ? 'connected' : 'not_available', accountName: flags.whatsapp ? '(503) 555-0199' : null },
    { kind: 'sms', status: flags.sms ? 'not_connected' : 'not_available', canSimulate: false },
    { kind: 'email', status: 'connected', accountName: 'maya@npsprout.example' },
  ];
  const staff = [
    { id: 'st1', name: 'Jamie Sample', email: 'jamie@example.com' },
    { id: 'st2', name: 'Robin Sample', email: null },
  ];
  const savedReplies = [
    { id: 'sr1', title: 'Reply soon', body: 'Thanks {{first_name}}, I will reply soon from {{practice_name}}.' },
    { id: 'sr2', title: 'Office hours', body: 'Our office is open Monday to Friday.' },
  ];
  const practice = { practiceName: 'Willow Street Psychiatry', bookingLink: 'https://book.example/willow' };
  const threadNotes = new Map<string, { id: string; body: string; authorName: string; createdAt: string }[]>();
  const threadBookings = new Map<string, { id: string; startsAt: string; status: string; source: string; note: string | null; createdAt: string }[]>();
  const requestIds = new Set<string>();
  /** Switched off in a test, a reply comes back as not sent, the way the server answers it. */
  const ways = { email: true, chat: true, text: true, meta: true };
  /** With a sentence in it, the provider gives no clear answer to the next replies on Messenger, Instagram and WhatsApp. */
  const unclear = { says: '' };
  /** The approved WhatsApp templates. All made up. */
  const waTemplates: { templates: WhatsAppTemplateView[]; stale?: boolean } = { templates: [
    { id: 'tpl1', title: 'Following up', language: 'en_US', body: 'Hello, this is Willow Street Psychiatry. I am following up on your message. Reply here when you have a moment.', paramCount: 0, sample: true },
    { id: 'tpl2', title: 'About a time', language: 'en_US', body: 'Hello {{1}}, this is Willow Street Psychiatry. Does {{2}} work for you? Reply here, {{1}}, when you have a moment.', paramCount: 2, sample: true },
    { id: 'tpl3', title: 'Thank you', language: 'en_US', body: 'Thank you, {{1}}. We got your message.', paramCount: 1, sample: true },
  ] };
  /** Where the sign-in would go. A test puts other things here. */
  const signIn: { authorizeUrl: unknown } = { authorizeUrl: 'https://www.facebook.com/v23.0/dialog/oauth?state=made-up' };
  const channelCalls: { method: string; path: string; body?: any }[] = [];
  let made = 0;
  const mergedPairs: { into: string; other: string }[] = [];

  if (options.includeChannelsThreads) {
    base.db.texts.push(
      {
        id: 'w1', channel: 'web', channels: [], status: 'open', handling: 'staff', tags: [], missedCallAt: null,
        contact: { id: 'mcw1', name: null, phone: null as any, phoneDisplay: '', email: null, smsConsent: 'unknown', leadSource: 'web', smsConsentAt: null, status: 'new' } as any,
        assignedTo: null, lastMessageAt: ago(0.5), lastPreview: 'Do you see adults by video?', unreadCount: 1,
        window: { applies: false, open: true, explanation: null },
        messages: [{ id: 'mw1', direction: 'inbound', kind: 'message', body: 'Do you see adults by video?', channel: 'web', authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: ago(0.5) }],
      } as any,
      {
        id: 'w2', channel: 'web', channels: [], status: 'open', handling: 'staff', tags: [], missedCallAt: null,
        contact: { id: 'mcw2', name: 'Morgan Sample', phone: null as any, phoneDisplay: '', email: 'morgan@example.com', smsConsent: 'unknown', leadSource: 'web', smsConsentAt: null, status: 'new' } as any,
        assignedTo: null, lastMessageAt: ago(2), lastPreview: 'Do you have evening times?', unreadCount: 1,
        window: { applies: false, open: true, explanation: null },
        messages: [{ id: 'mw2', direction: 'inbound', kind: 'message', body: 'Do you have evening times?', channel: 'web', authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: ago(2) }],
      } as any,
      {
        id: 'fb1', channel: 'fb', channels: [], status: 'open', handling: 'staff', tags: [], missedCallAt: null,
        contact: { id: 'mcfb1', name: 'Sam Rivera', phone: null as any, phoneDisplay: '', email: null, smsConsent: 'unknown', leadSource: 'fb', smsConsentAt: null, status: 'new' } as any,
        assignedTo: null, lastMessageAt: ago(3), lastPreview: 'Do you take new patients?', unreadCount: 1,
        window: { applies: true, open: true, closesAt: ahead(21), explanation: null } as any,
        messages: [{ id: 'mfb1', direction: 'inbound', kind: 'message', body: 'Do you take new patients?', channel: 'fb', authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: ago(3) }],
      } as any,
      {
        id: 'ig1', channel: 'ig', channels: [], status: 'open', handling: 'staff', tags: [], missedCallAt: null,
        contact: { id: 'mcig1', name: 'Casey', phone: null as any, phoneDisplay: '', email: null, smsConsent: 'unknown', leadSource: 'ig', smsConsentAt: null, status: 'new' } as any,
        assignedTo: null, lastMessageAt: ago(30), lastPreview: 'Where is your office?', unreadCount: 0,
        window: { applies: true, open: false, explanation: "You can't reply now. Instagram allows a reply for 24 hours after their last message. You can write again when Casey does." },
        messages: [{ id: 'mig1', direction: 'inbound', kind: 'message', body: 'Where is your office?', channel: 'ig', authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: ago(30) }],
      } as any,
      {
        id: 'wa1', channel: 'wa', channels: [], status: 'open', handling: 'staff', tags: [], missedCallAt: null,
        contact: { id: 'mcwa1', name: 'Taylor Brooks', phone: '+15035550198', phoneDisplay: '(503) 555-0198', email: null, smsConsent: 'unknown', leadSource: 'wa', smsConsentAt: null, status: 'new' } as any,
        assignedTo: null, lastMessageAt: ago(36), lastPreview: 'Can we talk about next month?', unreadCount: 0,
        window: { applies: true, open: false, closesAt: ago(12), templatesAllowed: true, explanation: 'The 24-hour reply time has ended. On WhatsApp you can send an approved template now. You can write freely after Taylor replies.' } as any,
        messages: [{ id: 'mwa1', direction: 'inbound', kind: 'message', body: 'Can we talk about next month?', channel: 'wa', authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: ago(36) }],
      } as any,
    );
  }
  if (options.crisis) {
    base.db.texts.push({
      id: 'cr1', channel: 'web', channels: [], status: 'open', handling: 'handed_off', tags: ['crisis'], missedCallAt: null,
      contact: { id: 'mccr1', name: null, phone: null as any, phoneDisplay: '', email: null, smsConsent: 'unknown', leadSource: 'web', smsConsentAt: null, status: 'new' } as any,
      assignedTo: null, lastMessageAt: ago(10), lastPreview: 'I do not feel safe tonight.', unreadCount: 1,
      window: { applies: false, open: true, explanation: null },
      messages: [
        { id: 'mcr1', direction: 'inbound', kind: 'message', body: 'I do not feel safe tonight.', channel: 'web', authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: ago(10) },
        { id: 'mcr2', direction: 'outbound', kind: 'auto_crisis', body: 'If you are in danger, call 911 now. You can also call or text 988 to reach the Suicide and Crisis Lifeline.', channel: 'web', authorType: 'system', authorName: null, deliveryStatus: 'sent', error: null, createdAt: ago(10) },
      ],
    } as any);
  }

  /** The contact wrote after the newest staff reply that went out. */
  const isWaiting = (t: any) => {
    const newest = (rows: any[]) => Math.max(0, ...rows.map(one => +new Date(one.createdAt)));
    const messages: any[] = t.messages || [];
    return newest(messages.filter(one => one.direction === 'inbound')) > newest(messages.filter(one => one.direction !== 'inbound' && one.authorType === 'staff' && ['sent', 'delivered'].includes(one.deliveryStatus)));
  };
  /** The newest reply from a person failed. */
  const replyFailed = (t: any) => (t.messages || []).filter((one: any) => one.direction !== 'inbound' && one.authorType === 'staff').slice(-1).some((one: any) => one.deliveryStatus === 'failed' && !one.uncertain);
  /** Messenger, Instagram and WhatsApp: the server closes the time to answer by itself. */
  const windowOf = (t: any) => {
    if (!['fb', 'ig', 'wa'].includes(t.channel) || !t.window.open || !t.window.closesAt || +new Date(t.window.closesAt) > Date.now()) return t.window;
    if (t.channel === 'wa') return { ...t.window, open: false, explanation: `The 24-hour reply time has ended. On WhatsApp you can send an approved template now. You can write freely after ${t.contact.name ? `${t.contact.name.split(' ')[0]} replies` : 'they reply'}.` };
    return { ...t.window, open: false, explanation: `You can't reply now. ${t.channel === 'ig' ? 'Instagram' : 'Messenger'} allows a reply for 24 hours after their last message. You can write again when ${t.contact.name ? `${t.contact.name.split(' ')[0]} does` : 'they do'}.` };
  };
  const withExtras = (t: any) => ({
    ...t,
    window: windowOf(t),
    ...(options.noWaiting ? {} : { waiting: isWaiting(t), replyFailed: replyFailed(t) }),
    notes: threadNotes.get(t.id) ?? t.notes ?? [],
    bookings: threadBookings.get(t.id) ?? t.bookings ?? [],
    calls: t.calls ?? [],
    consentEvents: t.consentEvents ?? [],
    templates: t.templates ?? [],
    nextVisit: (threadBookings.get(t.id) ?? [])[0] ?? null,
  });

  const ok = (body: any) => new Response(JSON.stringify(body), { status: 200 });
  const fail = (status: number, error: string) => new Response(JSON.stringify({ error }), { status });

  const fetch = async (path: string, init?: any) => {
    const method = init?.method || 'GET';
    const body = init?.body ? JSON.parse(init.body) : undefined;
    const url = new URL(String(path), 'http://x');
    const p = url.pathname;
    channelCalls.push({ method, path: String(path), body });

    const failKey = Object.keys(base.state.fail).find(one => `${method} ${path}`.includes(one));
    if (failKey && (p.startsWith('/api/messaging/') || p === '/api/messaging/channels')) {
      const bad = base.state.fail[failKey];
      delete base.state.fail[failKey];
      if (bad instanceof Error) throw bad;
      return new Response(JSON.stringify(bad.body), { status: bad.status });
    }

    if (p === '/api/messaging/channels/connect' && method === 'POST') {
      if (body.kind === 'whatsapp' ? !flags.whatsapp : !flags.meta) return fail(403, 'This channel is not available yet.');
      const ch = channels.find(c => c.kind === body.kind);
      if (!ch || !['facebook', 'instagram', 'whatsapp'].includes(body.kind)) return fail(400, 'Choose Messenger, Instagram or WhatsApp.');
      if (ch.status === 'connected') return fail(409, 'This channel is already connected.');
      return ok({ ...signIn });
    }

    if (p === '/api/messaging/channels') {
      if (method === 'GET') return ok({ channels, flags });
      if (method === 'PATCH') {
        const ch = channels.find(c => c.kind === body.kind);
        if (!ch) return fail(404, 'Channel not found.');
        if (body.kind === 'website') {
          ch.status = body.enabled ? 'on' : 'off';
          if (!body.enabled) ch.live = false;
          ch.needsPublish = body.enabled && !ch.live;
          return ok({ ok: true, channel: ch, live: !!ch.live, needsPublish: !!ch.needsPublish });
        }
        if (body.action === 'connect_simulated') {
          if (!ch.canSimulate) return fail(403, 'Simulated texting is not enabled.');
          Object.assign(ch, { status: 'connected', accountName: '(555) 019-0001' });
          base.state.number = '+15550190001';
          return ok({ ok: true, channel: ch });
        }
        if (body.action === 'disconnect') {
          ch.status = 'not_connected';
          ch.accountName = null;
          return ok({ ok: true, channel: ch });
        }
        return fail(400, 'Unsupported action.');
      }
    }

    if (p === '/api/messaging/templates' && method === 'GET') {
      if (!flags.whatsapp) return fail(403, 'WhatsApp is not available yet.');
      if (channels.find(c => c.kind === 'whatsapp')?.status !== 'connected') return fail(409, 'Connect WhatsApp to send a template.');
      return ok({ ...waTemplates });
    }

    if (p === '/api/messaging/threads' && method === 'GET') {
      const filter = url.searchParams.get('filter');
      const list = base.db.texts.filter(one => (one.status === 'closed') === (filter === 'closed')).map(withExtras);
      return ok({ threads: list, counts: {}, staff, savedReplies, practice, number: base.state.number, connected: base.state.connected });
    }

    if (p.startsWith('/api/messaging/threads/')) {
      const parts = p.split('/');
      const id = decodeURIComponent(parts[4] || '');
      const sub = parts[5] || '';
      const one = base.db.texts.find(t => t.id === id);
      if (!one) return fail(404, 'Not found');

      if (sub === 'reply' && method === 'POST') {
        const reqId = body.clientRequestId ? `${id}:${body.clientRequestId}` : null;
        if (reqId && requestIds.has(reqId)) {
          return ok({ ok: true, deliveryStatus: 'sent', deduplicated: true, warning: null, thread: withExtras(one) });
        }
        if (one.channel === 'sms' && one.contact.smsConsent === 'opted_out') return fail(400, 'This contact replied STOP; texting them again is blocked.');
        const meta = ['fb', 'ig', 'wa'].includes(one.channel), time: any = windowOf(one);
        const template = body.templateId ? waTemplates.templates.find(t => t.id === body.templateId) : null, params: string[] = body.params || [];
        if (body.templateId && one.channel !== 'wa') return fail(400, 'Templates are only used on WhatsApp.');
        if (body.templateId && !template) return fail(400, 'That template is not approved for this practice.');
        if (template && (params.length !== template.paramCount || !params.every(Boolean))) return fail(400, 'Fill in every blank first.');
        const words = template ? template.body.replace(/\{\{(\d+)\}\}/g, (_, n) => params[Number(n) - 1]) : body.body;
        if (meta && !template && !time.open) return new Response(JSON.stringify({ error: time.explanation, windowClosed: true }), { status: 400 });
        const via = body.via || 'channel', says = meta ? unclear.says : '';
        const status = says ? 'failed' : (via === 'email' && !ways.email) || (one.channel === 'sms' && !ways.text) || (meta && !ways.meta) ? 'failed' : (one.channel === 'web' && via === 'channel' && !ways.chat) || !base.state.connected ? 'not_connected' : 'sent';
        if (reqId && status === 'sent') requestIds.add(reqId);
        // The same reply sent again uses its own row again.
        const before = (one.messages as any[]).findIndex(row => row.clientRequestId && row.clientRequestId === body.clientRequestId);
        if (before >= 0) one.messages.splice(before, 1);
        (one.messages as any[]).push({
          clientRequestId: body.clientRequestId,
          id: `sent${made += 1}`, direction: 'outbound', kind: template ? 'template' : 'message', body: words,
          channel: via === 'email' ? 'email' : one.channel, authorType: 'staff', authorName: 'Maya',
          deliveryStatus: status, error: says || null, ...(says ? { uncertain: true } : {}), createdAt: new Date().toISOString(),
        });
        if (status === 'sent') base.state.sent.push({ to: via === 'email' ? (one.contact as any).email : one.contact.phone, body: words, via, clientRequestId: body.clientRequestId });
        if (says) return ok({ ok: true, deliveryStatus: 'failed', uncertain: true, warning: says, thread: withExtras(one) });
        return ok({ ok: true, deliveryStatus: status, warning: status === 'sent' ? null : status === 'failed' ? (meta ? 'It did not accept this reply.' : one.channel === 'sms' ? 'The phone company did not accept it.' : 'The email service did not accept it.') : one.channel === 'web' && !ways.chat ? 'Website chat is off, so this visitor cannot see your reply.' : 'Texting is not connected yet.', thread: withExtras(one) });
      }
      if (sub === 'notes' && method === 'POST') {
        const list = threadNotes.get(id) ?? [];
        list.unshift({ id: `n${list.length + 1}`, body: body.body, authorName: 'Maya', createdAt: new Date().toISOString() });
        threadNotes.set(id, list);
        return ok({ ok: true, thread: withExtras(one) });
      }
      if (sub === 'bookings' && method === 'POST') {
        const list = threadBookings.get(id) ?? [];
        list.push({ id: `b${list.length + 1}`, startsAt: body.startsAt, status: 'scheduled', source: 'staff', note: body.note || null, createdAt: new Date().toISOString() });
        threadBookings.set(id, list);
        return ok({ ok: true, thread: withExtras(one) });
      }
      if (sub === 'merge') {
        if (method === 'GET') {
          const candidates = base.db.texts.filter(t => t.id !== id).map(t => ({
            id: t.id, channel: t.channel, channels: t.channels, status: t.status,
            lastMessageAt: t.lastMessageAt, lastPreview: t.lastPreview,
            contact: { name: t.contact.name, phone: t.contact.phone ?? null, email: (t.contact as any).email ?? null },
          }));
          return ok({ candidates });
        }
        if (method === 'POST') {
          mergedPairs.push({ into: id, other: body.otherId });
          return ok({ ok: true, thread: withExtras(one) });
        }
      }
      if (!sub && method === 'PATCH') {
        if (body.status) one.status = body.status;
        if (body.unread === true) one.unreadCount = Math.max(1, one.unreadCount);
        if ('assignedToId' in body) (one as any).assignedTo = staff.find(s => s.id === body.assignedToId) || null;
        return ok({ thread: withExtras(one) });
      }
      if (!sub && method === 'GET') {
        one.unreadCount = 0;
        return ok({ thread: withExtras(one) });
      }
    }

    return base.fetch(path, init);
  };

  return { ...base, channels, flags, staff, savedReplies, channelCalls, mergedPairs, threadNotes, threadBookings, ways, unclear, waTemplates, signIn, fetch };
}
