// A made-up Inbox server with made-up people. It keeps what is sent, archived and saved, so a test can check the result and not only the tap.
import type { Reply } from './fake-studio';

const ago = (hours: number) => new Date(Date.now() - hours * 3600000).toISOString();
const person = (id: string, name: string, practiceName: string, email: string) => ({ id, name, practiceName, email, stage: 'contacted', isSample: false, nextFollowUpAt: null });
export function fakeInbox(options: { empty?: boolean; noRequest?: boolean } = {}) {
  const calls: { method: string; path: string; body?: any }[] = [];
  const people = [person('c1', 'David Morales', 'Cedar Ridge Family Medicine', 'david@cedar.example'), person('c2', 'Hannah Lindholm', 'Willamette Counseling Group', 'hannah@willamette.example'), person('c3', 'Lena Park', 'Example Family Clinic', 'lena@example.com')];
  const reply = (id: string, contact: any, fromName: string, fromEmail: string, subject: string, main: string, hours: number, extra: object = {}) => ({ id, fromEmail, fromName, subject, main, snippet: main.slice(0, 80), receivedAt: ago(hours), readAt: null as string | null, archivedAt: null as string | null, ignoredAt: null as string | null, repliedBackAt: null as string | null, intent: 'reply', trusted: !!contact, matchMethod: contact ? 'thread' : 'none', source: 'mailgun', contactId: contact?.id ?? null, contact, quoted: '', links: [] as any[], hiddenLinks: 0, sent: '', notes: [] as any[], ...extra });
  const db = {
    replies: [reply('r1', people[0], 'David Morales', 'david@cedar.example', 'Referral wait times', 'Hi Maya,\n\nWe have several adults asking for a psychiatric nurse practitioner. How long is your wait right now?\n\nBest,\nDavid', 1),
      reply('r2', null, 'Priya Nair', 'frontdesk@eastside.example', 'Updated fax sheet', 'Hello,\n\nWe updated our fax sheet. Please use the main desk number from now on.', 4, { hiddenLinks: 1 }),
      reply('r3', people[1], 'Hannah Lindholm', 'hannah@willamette.example', 'Please take me off your list', 'Please take me off your email list.', 60, { intent: 'opt_out', readAt: ago(59) })],
    mail: [{ id: 'm1', fromName: 'David Morales', fromEmail: 'david@cedar.example', toAddress: 'maya@npsprout.example', subject: 'Referral wait times', snippet: '', body: 'Hi Maya', html: null, receivedAt: ago(1), readAt: null as string | null, archivedAt: null as string | null, repliedAt: null as string | null, attachmentCount: 0 },
      { id: 'm2', fromName: 'City Library', fromEmail: 'rooms@library.example', toAddress: 'maya@npsprout.example', subject: 'Room booking', snippet: '', body: 'Your room for the talk is booked for the 14th.', html: null, receivedAt: ago(30), readAt: null as string | null, archivedAt: null as string | null, repliedAt: null as string | null, attachmentCount: 1 }],
    site: [{ id: 's1', name: 'Alex Sample', email: 'alex@example.com' as string | null, phone: '(503) 555-0148' as string | null, message: 'Hi, are you taking new patients by video right now?', stage: 'new', source: 'website', sourceDetail: null, notes: null as string | null, lastContactedAt: null as string | null, createdAt: ago(6) }, { id: 's2', name: 'Sam Example', email: null as string | null, phone: '(503) 555-0149' as string | null, message: 'Please call me.', stage: 'new', source: 'website', sourceDetail: null, notes: null as string | null, lastContactedAt: null as string | null, createdAt: ago(8) }],
    texts: [{ id: 't1', channel: 'sms', channels: [], status: 'open', handling: 'staff', tags: [], missedCallAt: null, contact: { id: 'mc1', name: 'Jordan Sample', phone: '+15035550150', phoneDisplay: '(503) 555-0150', smsConsent: 'opted_in', leadSource: null, smsConsentAt: null, status: 'new' }, assignedTo: null, lastMessageAt: ago(20), lastPreview: 'Are you open Thursday evenings?', unreadCount: 1, window: { applies: false, open: true, explanation: null }, messages: [{ id: 'x1', direction: 'inbound', kind: 'message', body: 'Are you open Thursday evenings?', channel: null, authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: ago(20) }] }],
    approvals: [{ messageId: 'p1', agentId: 'maildred', text: 'Follow-ups', createdAt: ago(2), action: { tool: 'np_start_followups', title: 'Follow-up emails to Lena Park', summary: '', preview: { contactId: 'c3', to: 'lena@example.com', contactName: 'Lena Park', practiceName: 'Example Family Clinic', test: false, blocked: null, footer: 'Willow Street Psychiatry\n1 Example Street, Portland, OR 97201\nOpt out', emails: [{ name: 'Introduction', channel: 'email', subject: 'Introducing Willow Street Psychiatry', body: 'Hello Lena,\n\nMay I send you a short note?', plannedFor: ago(0), rightAway: true }, { name: 'Second', channel: 'email', subject: 'A quick follow-up', body: 'Hello Lena,\n\nI wanted to check that my note reached you.', plannedFor: ago(-150), rightAway: false }] } } }],
    runs: [] as any[],
    /** Approvals that were answered. They leave the waiting list, but can still be read. */
    answered: {} as Record<string, { status: string; runId?: string; plan: any }>,
  };
  if (options.empty) { db.replies = []; db.mail = []; db.site = []; db.texts = []; db.approvals = []; }
  const state = { suppressed: new Set(['hannah@willamette.example']), number: '+15035550199' as string | null, connected: true, sandbox: null as string | null, drafts: ['Hi David,\n\nThank you for writing back. Our wait for a first video visit is about 7 days.\n\nBest,\nMaya'], fail: {} as Record<string, Reply | Error>, sent: [] as any[], requestIds: new Set<string>() };
  const now = () => new Date().toISOString(), ok = (body: any = { ok: true }): Reply => ({ status: 200, body }), no = (status: number, error: string): Reply => ({ status, body: { error } });

  const answer = (method: string, path: string, body: any): Reply => {
    const url = new URL(path, 'http://x'), p = url.pathname, filter = url.searchParams.get('filter'), id = decodeURIComponent(p.split('/')[4] || '');
    if (p === '/api/ai-team/me') return ok({ agents: [], plan: { total: 0, done: 0, items: [] }, approvals: db.approvals.length });
    if (p === '/api/ai-team/approvals') return ok({ approvals: db.approvals });
    if (p === '/api/ai-team/actions/confirm') {
      const before = db.answered[body.messageId], plan = db.approvals.find(one => one.messageId === body.messageId) ?? before?.plan;
      if (!plan) return no(404, 'Not found.');
      if (body.decision === 'REOPEN') { if (before?.status === 'cancelled') { delete db.answered[body.messageId]; db.approvals.push(plan); } return ok({ ok: true, status: 'pending', summary: '' }); }
      if (before?.status === 'executed') return ok({ ok: true, status: 'executed', summary: 'Started', runId: before.runId });
      db.approvals = db.approvals.filter(one => one !== plan);
      db.answered[body.messageId] = { status: body.decision === 'APPROVE' ? 'executed' : 'cancelled', plan, ...(body.decision === 'APPROVE' ? { runId: 'run1' } : {}) };
      if (body.decision !== 'APPROVE') return ok({ ok: true, status: 'cancelled', summary: '' });
      db.runs.push({ runId: 'run1', contactId: 'c3', contactName: 'Lena Park', practiceName: 'Example Family Clinic', to: 'lena@example.com', test: false, status: 'on', reason: null, sent: 1, left: 1, firstEmailSent: true, seen: true, replyId: null, footer: 'Opt out', steps: [{ name: 'Introduction', channel: 'email', subject: 'Introducing', body: 'Hello', state: 'sent', at: now() }, { name: 'Second', channel: 'email', subject: 'A quick follow-up', body: 'Hello', state: 'planned', at: ago(-150) }] });
      return ok({ ok: true, status: 'executed', summary: 'Started', runId: 'run1' });
    }
    if (p === '/api/outreach/followups') {
      const messageId = url.searchParams.get('messageId'); if (!messageId) return ok({ runs: db.runs });
      const waiting = db.approvals.find(one => one.messageId === messageId), before = db.answered[messageId];
      if (waiting) return ok({ status: 'pending', preview: waiting.action.preview });
      return before ? ok({ status: before.status, ...(before.runId ? { runId: before.runId } : {}), preview: before.plan.action.preview }) : no(404, 'Not found.');
    }
    if (p.startsWith('/api/outreach/sequences/runs/')) { const run = db.runs[0]; run.status = body.action === 'stop' ? 'stopped' : body.action === 'pause' ? 'paused' : 'on'; run.reason = body.action === 'stop' ? 'member' : null; run.steps[1].state = 'not_sent'; return ok(); }
    if (p === '/api/outreach/allow-again') {
      if (method === 'POST') { if (body.ticket !== 'made-up-ticket') return { status: 409, body: { code: 'not_opened', error: 'Read it before you answer.' } }; state.suppressed.delete('hannah@willamette.example'); return ok({ allowed: true }); }
      return ok({ partner: { id: 'c2', name: 'Hannah Lindholm' }, optedOutAt: ago(60), allowed: false, blockedForEveryone: false, emails: options.noRequest ? [] : [{ id: 'r9', from: 'Hannah Lindholm', receivedAt: ago(3) }] });
    }
    if (p === '/api/outreach/allow-again/read') return ok({ email: { id: 'r9', from: 'Hannah Lindholm', receivedAt: ago(3), fromEmail: 'hannah@willamette.example', subject: 'Emails', text: 'Hi Maya, please send me your emails again. Thank you, Hannah' }, ticket: 'made-up-ticket' });
    if (p === '/api/referral-contacts') return ok(people);
    if (p === '/api/inbox/draft') return state.drafts.length ? ok({ draft: state.drafts.shift() }) : no(503, 'I cannot write right now. You can still write the reply yourself.');
    if (p === '/api/outreach/emails/send') {
      const answering = db.replies.find(one => one.id === body.inReplyToReplyId), contact = people.find(one => one.id === body.contactIds[0])!, to = answering?.fromEmail || contact.email;
      if (state.suppressed.has(to)) return ok({ sent: [], skipped: [{ reason: 'suppressed', label: 'They opted out of your emails.' }], failed: [] });
      if (!state.requestIds.has(body.requestId)) { state.requestIds.add(body.requestId); state.sent.push({ to, subject: body.subject, body: body.body }); }
      if (answering) { answering.repliedBackAt = now(); answering.readAt = now(); answering.sent = body.body; }
      return ok({ sent: [{ contactId: contact.id, emailId: 'e1', status: 'sent', ...(state.sandbox ? { sandboxTarget: state.sandbox } : {}) }], skipped: [], failed: [] });
    }
    if (p === '/api/outreach/inbox') { const gone = (one: any) => !!(one.archivedAt || one.ignoredAt); return ok({ replies: db.replies.filter(one => gone(one) === (filter === 'archived')), hasMore: false, counts: {}, mailbox: null }); }
    if (p.startsWith('/api/outreach/inbox/')) {
      const one = db.replies.find(row => row.id === id); if (!one) return no(404, 'Not found');
      if (method === 'GET') { one.readAt ||= now(); const { main, quoted, links, hiddenLinks, contact, notes, sent, ...rest } = one; return ok({ reply: { ...rest, main, quoted, links: one.trusted ? links : [], hiddenLinks: one.trusted ? 0 : hiddenLinks, html: null, toAddress: '' }, contact, answering: null, repliedBack: sent ? { id: 'e1', subject: '', sentAt: one.repliedBackAt, status: 'sent', main: sent } : null, activities: notes, suppressed: state.suppressed.has(one.fromEmail) }); }
      const note = (type: string, description: string) => one.notes.unshift({ id: `n${one.notes.length}`, type, description, createdAt: now() });
      switch (body.action) {
        case 'archive': one.archivedAt = now(); return ok(); case 'unarchive': one.archivedAt = one.ignoredAt = null; return ok(); case 'ignore': one.ignoredAt = now(); return ok(); case 'mark_unread': one.readAt = null; return ok();
        case 'link_contact': one.contact = people.find(who => who.id === body.contactId)!; one.contactId = body.contactId; one.trusted = true; return ok();
        case 'book_visit': one.contact!.nextFollowUpAt = body.date; note('coffee_meeting', 'Visit planned'); return ok(); case 'add_note': note('note', body.text); return ok(); case 'stop_emails': state.suppressed.add(one.fromEmail); return ok();
        default: return no(400, 'Unknown action');
      }
    }
    if (p === '/api/np-inbox') return ok({ mailbox: { id: 'b1', address: 'maya@npsprout.example', status: 'active', live: true }, messages: db.mail.filter(one => !!one.archivedAt === (filter === 'archived')), inquiryCounts: {}, inquiryTotal: 0 });
    if (p === '/api/np-inbox/inquiries') return ok({ items: db.site, counts: {} });
    if (p.startsWith('/api/np-inbox/inquiries/')) {
      const one = db.site.find(row => row.id === id); if (!one) return no(404, 'Not found');
      if (p.endsWith('/reply')) { state.sent.push({ to: one.email, body: body.body }); one.stage = 'contacted'; one.lastContactedAt = now(); return ok({ ok: true, item: one }); }
      if (method === 'PATCH') Object.assign(one, body); return ok({ item: one });
    }
    if (p.startsWith('/api/np-inbox/')) {
      const one = db.mail.find(row => row.id === decodeURIComponent(p.split('/')[3])); if (!one) return no(404, 'Not found');
      if (p.endsWith('/reply')) { state.sent.push({ to: one.fromEmail, body: body.body }); one.repliedAt = now(); return ok(); }
      if (method === 'PATCH') { if ('read' in body) one.readAt = body.read ? now() : null; if ('archived' in body) one.archivedAt = body.archived ? now() : null; return ok(); }
      one.readAt ||= now(); return ok({ message: one });
    }
    if (p === '/api/messaging/threads') return ok({ threads: db.texts.filter(one => (one.status === 'closed') === (filter === 'closed')), counts: {}, number: state.number, connected: state.connected });
    if (p.startsWith('/api/messaging/threads/')) {
      const one = db.texts.find(row => row.id === id); if (!one) return no(404, 'Not found');
      if (p.endsWith('/reply')) { const status = state.connected ? 'sent' : 'not_connected'; one.messages.push({ ...one.messages[0], id: `x${one.messages.length + 1}`, direction: 'outbound', body: body.body, deliveryStatus: status, createdAt: now() }); if (state.connected) state.sent.push({ to: one.contact.phone, body: body.body }); return ok({ ok: true, deliveryStatus: status, warning: state.connected ? null : 'Texting is not connected yet.', thread: one }); }
      if (method === 'PATCH') one.status = body.status; else one.unreadCount = 0; return ok({ thread: one });
    }
    throw new Error(`Unexpected request: ${method} ${path}`);
  };
  const fetch = async (path: string, init?: any) => {
    const method = init?.method || 'GET', body = init?.body ? JSON.parse(init.body) : undefined; calls.push({ method, path: String(path), body });
    const key = Object.keys(state.fail).find(one => `${method} ${path}`.includes(one)); let reply: Reply;
    if (key) { const bad = state.fail[key]; delete state.fail[key]; if (bad instanceof Error) throw bad; reply = bad; } else reply = answer(method, String(path), body);
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  };
  return { db, state, calls, people, fetch };
}
