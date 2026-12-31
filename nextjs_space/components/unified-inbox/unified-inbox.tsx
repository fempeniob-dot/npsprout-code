'use client';
// The Inbox. In Agents mode Ava prepares replies to referral partners; in Manual mode the member works from the list.
// Maildred writes and runs the follow-ups, so those are shown here as Maildred's work. Nothing is sent without a tap on Send or Approve.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import { useBuilderFocus } from '@/components/dashboard-shell';
import { INBOX_HOMES } from '@/components/ai-team/mode-switch';
import { FollowupBar, FollowupJob, FollowupProgress, useFollowupPreview } from '@/components/ai-team/followups/followup-job';
import { firstNameOf } from '@/components/ai-team/followups/words';
import type { FollowupPreview } from '@/lib/outreach/followups';
import { settleAction } from '@/components/ai-team/team-api';
import { AllowAgainDialog } from '@/components/outreach/allow-again/allow-again-dialog';
import { STAGE_CHIP, activityLabel, dayWhen, longWhen, shortWhen } from '@/components/outreach/inbox-types';
import { STAGES, STAGE_LABEL, type InquiryStage } from '@/components/np-inbox/types';
import { fillPlaceholders } from '@/lib/messaging/placeholders';
import { sensitiveInput } from '@/lib/content-studio/safety';
import { gapProblem } from '@/lib/inbox-draft';
import { CHANNEL_CONNECT_RESULTS, type ChannelConnectResult, type ChannelKind, type ChannelPatchRequest, type MetaSignInKind } from '@/lib/messaging/channel-contracts';
import type { ThreadDetail } from '@/lib/messaging/conversations';
import { Acts, Btn, Chat, Crumb, Field, Head, ListPane, Middle, More, Panel, Popup, Text, Workspace, kit as s, type Said } from '@/components/workspace-kit/kit';
import { usePageMode } from '@/components/workspace-kit/use-mode';
import { ChannelsPanel, renderChannelManage, renderWebsiteChat } from './channels-panel';
import { FILTERS, channelNameOf, isUnclear, linkedFilter, linkedKey, merge, nextUp, shortName, threadContactName, threadContactOrg, type Approval, type Filter, type ThreadContactLike } from './messages';
import { UNCLEAR, useInbox, type Detail, type MergeCandidate, type Person, type Result } from './use-inbox';
import { renderTemplates, useTemplates } from './whatsapp-templates';

const HEALTH = 'This may be a patient. Write about appointments only, and leave out health details.';
const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };
const timeShort = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
/** The one system line members need: an email or phone a website visitor left, which may not be on the contact. Written by the server. */
const LEFT_CONTACT = /^The visitor left /;
/** Comes back from the sign-in as /inbox?connect=<kind>&result=<result>. Anything we do not know is ignored. */
type SignIn = { kind: MetaSignInKind; result: ChannelConnectResult };
const signInFrom = (params: { get(name: string): string | null } | null): SignIn | null => {
  const kind = params?.get('connect'), result = CHANNEL_CONNECT_RESULTS.find(one => one === params?.get('result'));
  return (kind === 'facebook' || kind === 'instagram' || kind === 'whatsapp') && result ? { kind, result } : null;
};
/** The sign-in page may only be Facebook, Instagram or a page of our own. */
const signInAddress = (to: unknown): string | null => {
  if (typeof to !== 'string' || !to) return null;
  try {
    const url = new URL(to, window.location.origin);
    return ['https://www.facebook.com', 'https://www.instagram.com', window.location.origin].includes(url.origin) ? url.href : null;
  } catch { return null; }
};
const META_KIND: Record<string, MetaSignInKind | undefined> = { fb: 'facebook', ig: 'instagram', wa: 'whatsapp' };
/** A reply window is never longer than 24 hours, so another day is always tomorrow. */
const untilWhen = (iso: string) => `${timeShort(iso)}${new Date(iso).toDateString() === new Date().toDateString() ? '' : ' tomorrow'}`;
const TEXT_MAX = 1600, DAY = 24 * 3600000, JUST_NOW = 5 * 60000;
const CHAT_ONLY = 'The visitor sees it only if they come back to the chat.';
type Dialog = null | 'who' | 'new' | 'visit' | 'note' | 'stop' | 'allow' | 'saved' | 'assign' | 'book' | 'join';
type SubPage = '' | 'channels' | 'website' | `channel:${Exclude<ChannelKind, 'website' | 'email' | 'sms'>}`;

export function UnifiedInbox() {
  const mode = usePageMode(), params = useSearchParams(), { setBare } = useBuilderFocus(), agents = mode === 'agents';
  const [filter, setFilter] = useState<Filter>(() => linkedFilter(params?.get('tab') || null)), [find, setFind] = useState(false), [q, setQ] = useState('');
  const checkOpen = useRef<() => void>(() => {}), inbox = useInbox(filter, q, () => checkOpen.current());
  const [at, setAt] = useState<string | null>(() => (params ? linkedKey(params) : null)), [detail, setDetail] = useState<{ key: string; got: Result<Detail> } | null>(null);
  const [signIn, setSignIn] = useState(() => signInFrom(params));
  const [open, setOpen] = useState(!!at || !!signIn), [talking, setTalking] = useState(false), [about, setAbout] = useState(false), [subPage, setSubPage] = useState<SubPage>(signIn ? `channel:${signIn.kind}` : '');
  const [drafts, setDrafts] = useState<Record<string, string>>({}), [earlier, setEarlier] = useState<Record<string, string>>({}), [write, setWrite] = useState<string | null>(null), [byAva, setByAva] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState(''), [flash, setFlash] = useState(''), [sent, setSent] = useState<Record<string, { text: string; note?: string; via?: 'channel' | 'email'; template?: boolean; /** Nobody can tell if it was sent, and why. */ unclear?: string }>>({}), [failed, setFailed] = useState<false | 'no' | 'unsure'>(false);
  /** The conversation whose email did not go, so its reply may go in the website chat. `tried`: the chat was the last way pressed. */
  const [chatInstead, setChatInstead] = useState<{ key: string; tried: boolean } | null>(null);
  const [busy, setBusy] = useState(false), [drafting, setDrafting] = useState<string | null>(null), [dialog, setDialog] = useState<Dialog>(null);
  const [channelBusy, setChannelBusy] = useState(false), [channelErr, setChannelErr] = useState(''), [previewOpen, setPreviewOpen] = useState(false), [confirmDrop, setConfirmDrop] = useState(false);
  /** The template screen is open on the conversation in `at`. */
  const [picking, setPicking] = useState(false), templates = useTemplates(inbox);
  const [jobs, setJobs] = useState<Record<string, { approval: Approval; status: string; runId?: string; summary?: string }>>({});
  const [said, setSaid] = useState<{ at: string | null; lines: Said[] }>({ at: null, lines: [] });
  const tried = useRef(new Set<string>()), typed = useRef(drafts), pickingNow = useRef(''), atNow = useRef(at), asked = useRef(0), sending = useRef(false), channelGoing = useRef(false), subPageNow = useRef(subPage), dropFrom = useRef<HTMLElement | null>(null), lastRead = useRef<Promise<unknown>>(Promise.resolve()), leaving = useRef<'' | 'on' | 'missed'>(''); typed.current = drafts; subPageNow.current = subPage; atNow.current = at; pickingNow.current = picking && at ? at : '';

  // The result of a sign-in is shown once: a reload or the Back button does not bring it back.
  useEffect(() => {
    if (params?.has('connect') || params?.has('result')) {
      const url = new URL(window.location.href); url.searchParams.delete('connect'); url.searchParams.delete('result');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
    subPageNow.current = subPage;
    if (signIn) void inbox.loadChannels();
    // The browser may keep this page while the member signs in, and show it again with the Back button.
    const back = (event: PageTransitionEvent) => { if (event.persisted) { channelGoing.current = false; setChannelBusy(false); void inbox.loadChannels(); } };
    window.addEventListener('pageshow', back); return () => { subPageNow.current = ''; window.removeEventListener('pageshow', back); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Agents mode fills the window and brings its own header.
  useEffect(() => { setBare(agents); return () => setBare(false); }, [agents, setBare]);

  const list = useMemo(() => merge(inbox.from, { filter, q, drafts: byAva }), [inbox.from, filter, q, byAva]);
  const current = list.find(one => one.key === at) || null, id = at?.slice(at.indexOf(':') + 1) || '', shown = detail?.key === at ? detail.got : null, data = shown?.ok ? shown.data : null;
  // A link to the practice-mailbox copy of a partner's email opens the partner reply.
  useEffect(() => { const main = at?.startsWith('mail:') && list.find(one => one.twin === id); if (main) setAt(main.key); }, [at, id, list]);

  /** `keep`: a conversation that is already open stays on the screen when it cannot be loaded again. */
  const read = useCallback(async (key: string, keep = false) => {
    const mine = ++asked.current, going = inbox.open(key); lastRead.current = going;
    const got = await going;
    if (mine === asked.current) setDetail(have => (keep && !got.ok && have?.key === key && have.got.ok ? have : { key, got }));
    return got;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Opening a message marks it as read, so the list is read again after it. A new message in the open thread shows by itself.
  const fresh = at?.startsWith('text:') ? current?.at : '';
  useEffect(() => {
    if (!at || /^(plan|run):/.test(at)) return;
    // While it is being marked as unread, loading it again would mark it as read.
    if (leaving.current) { leaving.current = 'missed'; return; }
    void read(at).then(async got => { if (!got.ok) return; const twin = list.find(one => one.key === at)?.twin; if (twin) await inbox.twinRead(twin); void inbox.load(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, fresh, read]);

  const clear = () => { setErr(''); setFlash(''); setFailed(false); setDialog(null); setAbout(false); setChannelErr(''); setPreviewOpen(false); setConfirmDrop(false); setSignIn(null); setPicking(false); };
  const openChannels = () => { clear(); setSubPage('channels'); setAt(null); setOpen(true); setTalking(false); void inbox.loadChannels(); };
  const show = (key: string) => {
    clear(); setSubPage(''); setAt(key); setWrite(drafts[key] ? key : null); setOpen(true); setTalking(false);
    const approval = key.startsWith('plan:') && inbox.from.approvals.find(one => `plan:${one.messageId}` === key);
    if (approval) setJobs(have => ({ ...have, [key]: have[key]?.status === 'pending' || !have[key] ? { approval, status: 'pending' } : have[key] }));
  };
  const home = () => { clear(); setSubPage(''); setAt(null); setWrite(null); setOpen(false); };

  const partner = data?.kind === 'reply' ? data.data : null, contact = partner?.contact || null;
  const first = contact ? firstNameOf(contact.name) : current ? shortName(current.name) : '';
  const blocked = !!partner && partner.suppressed;
  const answered = !!at && (!!sent[at] || (partner ? !!partner.reply.repliedBackAt : data?.kind === 'mail' ? !!data.data.repliedAt : false));
  const canDraft = !!partner && !!contact && !blocked && partner.reply.intent === 'reply';

  const draft = async (instruction?: string) => {
    if (!at || !canDraft || drafting) return false;
    const key = at, before = typed.current[key] || '';
    setDrafting(key); setErr('');
    const got = await inbox.draft(id, instruction, instruction ? before : undefined);
    setDrafting(null);
    if (!got.ok) { setSaid(have => ({ at: key, lines: [...(have.at === key ? have.lines : []), { text: got.error }] })); setErr(agents ? '' : got.error); return false; }
    // Words typed while Ava was writing are never replaced.
    if ((typed.current[key] || '') !== before) { setSaid(have => ({ at: key, lines: [...(have.at === key ? have.lines : []), { text: 'You started typing, so I left your words alone.' }] })); return false; }
    if (before) setEarlier(have => ({ ...have, [key]: before }));
    setDrafts(have => ({ ...have, [key]: got.data.draft })); setByAva(have => ({ ...have, [key]: true })); setWrite(have => (have && have !== key ? have : key));
    return true;
  };
  // In Agents mode Ava starts on the reply when a known partner's message is opened. Once per message, and never sent.
  useEffect(() => {
    if (!agents || !at || !canDraft || answered || !partner?.reply.trusted || tried.current.has(at) || typed.current[at]) return;
    tried.current.add(at); void draft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents, at, canDraft, answered]);

  // The follow-up emails that are open, read once for the panel and its bar.
  const saved = at?.startsWith('plan:') ? inbox.from.approvals.find(one => one.messageId === id) : undefined, job = at ? jobs[at] || (saved ? { approval: saved, status: 'pending', runId: undefined, summary: undefined } : null) : null;
  const reading = useFollowupPreview(job?.approval.messageId, job?.approval.action?.preview as FollowupPreview | undefined, job?.status === 'pending');
  // A reply the member opens is scrolled fully above the bar. A reply Ava wrote leaves the message in view.
  const replyBox = useRef<HTMLDivElement>(null), opened = !!at && write === at && !byAva[at];
  useEffect(() => { if (opened) replyBox.current?.scrollIntoView?.({ block: 'nearest' }); }, [opened, at]);

  // Messenger, Instagram and WhatsApp: when a reply failed, the channel may have lost its permission.
  const thread = data?.kind === 'text' ? data.data : null, metaKind = thread ? META_KIND[thread.channel] : undefined;
  const lastOut = thread && (thread.channel === 'sms' || metaKind) ? [...thread.messages].reverse().find(one => one.direction !== 'inbound' && one.authorType === 'staff' && ['message', 'template'].includes(one.kind)) : null;
  // Nobody can tell if it was sent, so the screen never says that it was not.
  const doubt = !!lastOut && isUnclear(lastOut);
  const lastFailed = !!lastOut && !doubt && ['failed', 'undelivered'].includes(lastOut.deliveryStatus);
  useEffect(() => { if (metaKind && lastFailed) void inbox.loadChannels(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [at, metaKind, lastFailed]);

  // The reply box closed while the member was writing: the focus goes to the title, not away.
  const shut = !!metaKind && !!thread && thread.window.applies && !thread.window.open && write === at;

  // A reply that went out can still fail later, and the time to answer can end. The list does not show that, so the open conversation is loaded again.
  checkOpen.current = () => {
    if (!at || !thread || !(thread.channel === 'sms' || metaKind) || busy || sending.current || leaving.current) return;
    const { applies, open: canReply, closesAt } = thread.window, ended = applies && canReply && !!closesAt && Date.now() >= +new Date(closesAt);
    if (ended || thread.messages.some(one => one.direction !== 'inbound' && (isUnclear(one) || ['sent', 'queued'].includes(one.deliveryStatus)) && Date.now() - +new Date(one.createdAt) < DAY)) void read(at, true);
  };

  const type = (text: string) => { if (!at) return; setErr(''); setFailed(false); setDrafts(have => ({ ...have, [at]: text })); };
  const cancel = () => { if (!at) return; setErr(''); setFailed(false); setWrite(null); setDrafts(({ [at]: _, ...rest }) => rest); setByAva(({ [at]: _, ...rest }) => rest); };
  const sendReply = async (via?: 'channel' | 'email') => {
    if (!at || !data || sending.current) return;
    const key = at, text = (drafts[key] || '').trim();
    if (!text) return setErr('Write your reply first.');
    const gap = gapProblem(text); if (gap) return setErr(gap);
    sending.current = true; setBusy(true); setErr('');
    const got = await inbox.answer(data, text, via);
    sending.current = false; setBusy(false);
    if (got.ok) {
      const note = got.data.testTo ? `Test mode is on. This went only to ${got.data.testTo}, not to ${first}.` : got.data.saved ? `This was saved here but not sent. ${got.data.saved}` : undefined;
      setSent(have => ({ ...have, [key]: { text, note, via: got.data.via, unclear: got.data.unclear } })); setDrafts(({ [key]: _, ...rest }) => rest); setByAva(({ [key]: _, ...rest }) => rest); setWrite(null); setFailed(false);
    } else { setErr(got.error); setFailed(got.unsure ? 'unsure' : 'no'); setChatInstead(got.chatInstead ? { key, tried: false } : via === 'channel' ? { key, tried: true } : null); if (metaKind && !got.unsure) void inbox.loadChannels(); }
    void afterSend(key, got.ok && !!got.data.unclear); void inbox.load();
  };
  /** When nobody can tell if it was sent, the conversation itself says so, also after a reload. */
  const afterSend = async (key: string, unclear: boolean) => {
    // The member may have opened another conversation while this was being sent: that one stays on the screen.
    const loaded = atNow.current !== key || (await read(key, true)).ok;
    if (unclear && loaded) setSent(({ [key]: _, ...rest }) => rest);
  };
  const openTemplates = () => { setFlash(''); setPicking(true); void templates.start(); };
  const sendTemplate = async () => {
    const { chosen, params, text, missing } = templates;
    if (!at || !thread || !chosen || missing || sending.current) return;
    const key = at, turn = templates.turn();
    sending.current = true; setBusy(true); templates.setErr(null);
    const got = await inbox.sendTemplate(thread.id, chosen.id, params);
    sending.current = false; setBusy(false);
    // The member may have left this screen while the server was answering, or opened it for someone else.
    const here = pickingNow.current === key && templates.turn() === turn;
    if (got.ok) {
      setSent(have => ({ ...have, [key]: { text, template: true, unclear: got.data.unclear } })); setErr(''); setFailed(false);
      if (here) setPicking(false);
    } else { if (here) templates.setErr({ text: got.error, unsure: got.unsure }); else if (got.unsure && atNow.current === key) setErr(got.error); if (!got.unsure) void inbox.loadChannels(); }
    void afterSend(key, got.ok && !!got.data.unclear); void inbox.load();
  };
  const move = async (to: 'archive' | 'restore' | 'unread' | 'ignore') => {
    if (!at || busy) return; setBusy(true); setErr('');
    if (to === 'unread') { leaving.current = 'on'; await lastRead.current; }
    const got = await inbox.move(current || { key: at, id }, to), missed = leaving.current === 'missed'; leaving.current = ''; setBusy(false);
    if (got.ok) { home(); setFlash({ archive: 'Archived.', restore: 'Moved back to your inbox.', unread: 'Marked as unread.', ignore: 'Moved to Archived.' }[to]); } else { setErr(got.error); if (missed) void read(at); }
  };
  /** An action on the open message, then the message again so the screen shows what is saved. */
  const act = async (work: () => Promise<Result>, done?: string) => { setBusy(true); const got = await work(); if (got.ok) { setDialog(null); setErr(''); if (at) await read(at); void inbox.load(); if (done) setFlash(done); } setBusy(false); return got; };
  const settle = async (key: string, decision: 'APPROVE' | 'CANCEL' | 'REOPEN') => {
    const job = jobs[key]; if (!job || job.status === 'executing') return;
    setJobs(have => ({ ...have, [key]: { ...job, status: 'executing' } }));
    const got = await settleAction(job.approval.messageId, decision);
    setJobs(have => ({ ...have, [key]: { ...job, status: got.status, runId: got.runId || job.runId, summary: got.summary } })); void inbox.load();
  };

  const toggleWebsiteChat = async (enabled: boolean) => {
    if (channelBusy) return;
    setChannelBusy(true); setChannelErr('');
    const got = await inbox.patchChannel({ kind: 'website', enabled });
    setChannelBusy(false);
    if (!got.ok) setChannelErr(got.error);
  };
  const patchChannelAction = async (body: ChannelPatchRequest) => {
    if (channelGoing.current) return;
    channelGoing.current = true; setChannelBusy(true); setChannelErr('');
    const got = await inbox.patchChannel(body);
    channelGoing.current = false; setChannelBusy(false);
    if (got.ok) { setSignIn(null); setConfirmDrop(false); setSubPage('channels'); void inbox.load(); }
    else setChannelErr(got.error);
  };

  const toChannel = (kind: ChannelKind) => { if (kind === 'website' || kind === 'email' || kind === 'sms') return; clear(); setSubPage(`channel:${kind}`); setAt(null); setOpen(true); setTalking(false); };
  const connectMeta = async (kind: MetaSignInKind) => {
    if (channelGoing.current) return;
    channelGoing.current = true; setChannelBusy(true); setChannelErr('');
    const got = await inbox.connectChannel(kind), to = got.ok ? signInAddress(got.data.authorizeUrl) : null;
    // The member may have left this screen while the server was answering.
    const here = subPageNow.current === `channel:${kind}`;
    if (to && here) return window.location.assign(to);
    channelGoing.current = false; setChannelBusy(false);
    if (!here) return;
    if (got.ok) setSignIn({ kind, result: 'failed' }); else { setChannelErr(got.error); void inbox.loadChannels(); }
  };

  const say = (text: string) => {
    const reply = (answer: string) => setSaid(have => ({ at, lines: [...(have.at === at ? have.lines : []), { me: true, text }, { text: answer }] }));
    if (sensitiveInput(text)) return reply('That looks like patient information, so I did not use it. Please leave it out and ask again.');
    if (/^\W*(?:please\s+)?send\b/i.test(text)) return reply('I do not send anything myself. Read the reply, then press Send reply.');
    if (subPage) return reply('Channels bring messages into this inbox. You connect them yourself.');
    if (at?.startsWith('plan:') || at?.startsWith('run:')) return reply('Maildred looks after the follow-ups. Choose Talk to Maildred under More to change them.');
    if (at?.startsWith('site:') || at?.startsWith('text:')) return reply('This may be a patient, so I do not write this one. You can reply below.');
    if (!at) return reply('Open a message from a referral partner first. Then tell me what the reply should say.');
    if (blocked) return reply(`Emails to ${first} are off, so I did not write one.`);
    if (!canDraft) return reply(partner && !contact ? 'Say who this is first. Then I can help with a reply.' : 'I write replies to referral partners. You can answer this one yourself.');
    if (answered) return reply('You already replied. Choose Write again under More first.');
    if (drafting) return reply('I am still writing. One moment.');
    setSaid(have => ({ at, lines: [...(have.at === at ? have.lines : []), { me: true, text }] }));
    void draft(text).then(done => { if (done) setSaid(have => ({ at: have.at, lines: [...have.lines, { text: 'I changed the reply. Please read it again.' }] })); });
  };
  const waiting = list.filter(one => one.group === 'waiting');
  const firstCrisis = waiting.find(one => one.crisis) || null;
  const opening = (): string => {
    if (subPage) return 'Channels bring messages into this inbox. You connect them yourself.';
    if (!at) return firstCrisis ? 'A website chat may be about a crisis. Please read it first.' : waiting.length ? `${waiting.length === 1 ? 'One message is' : `${waiting.length} messages are`} waiting for you.` : 'Nothing is waiting for you.';
    if (at.startsWith('plan:')) return 'Maildred wrote these follow-up emails. Read them, then approve them or choose Not now.';
    if (at.startsWith('run:')) return 'Maildred looks after these follow-ups.';
    if (current?.crisis) return current.kind === 'web' ? 'A website chat may be about a crisis. Read it now.' : 'This message may be about a crisis. Read it now.';
    if (at.startsWith('site:')) return 'This came from your website. It may be a patient, so I leave the reply to you.';
    if (at.startsWith('text:')) return `${first === 'the visitor' ? 'A website visitor' : first || 'Someone'} sent you a message and may be a patient, so I leave the reply to you.`;
    if (!shown) return 'One moment. I am opening it.';
    if (!data) return 'I could not open this message.';
    if (answered) return sent[at]?.note ? `This reply did not go to ${first}. The reason is below the message.` : `Your reply to ${first} was sent.`;
    if (partner && !contact) return 'I do not know this sender. Who is it?';
    if (blocked) return `Emails to ${first} are off.`;
    if (partner?.reply.intent === 'auto_reply') return 'This is an automatic reply. It does not need an answer.';
    if (drafting === at) return 'I am writing a reply for you to check.';
    if (byAva[at]) return 'I wrote an answer for you to check. Nothing is sent until you approve it.';
    return canDraft ? 'Tell me what you want to say, and I will write the reply.' : 'You can answer this one yourself.';
  };

  const next = nextUp(list, at), onward = next ? <Btn go onClick={() => show(next.key)}>Next: {shortName(next.name)}</Btn> : <Btn go onClick={home}>Back to inbox</Btn>;
  const newEmail = (primary = false) => <Btn go={primary} onClick={() => { setErr(''); setDialog('new'); }}>New email</Btn>;
  const groups = filter === 'archived' ? [['Archived', list] as const] : ([['Waiting for you', waiting], ['New', list.filter(one => one.group === 'new')], ['Earlier', list.filter(one => one.group === 'earlier')]] as const).filter(group => group[1].length);
  const copyAddress = async () => { try { await navigator.clipboard.writeText(inbox.address!); setFlash('Your practice email address is copied.'); } catch { setFlash(`Your practice email address is ${inbox.address}`); } };
  const listBody = <>
    <div className={s.lh}><h1 tabIndex={-1}>Inbox</h1><More about="Inbox" items={[{ label: 'Search', onClick: () => { setFind(true); } }, { label: 'Channels', onClick: openChannels }, inbox.address && { label: 'Copy my practice email', onClick: copyAddress }, { label: 'Use the older layout', href: '/inbox?view=older' }]} /></div>
    <div className={s.pad}><select aria-label="Show" className={`${s.pickf} ${s.pickLeft}`} value={filter} onChange={event => { setFlash(''); setFilter(event.target.value as Filter); }}>{Object.entries(FILTERS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
    {find && <form className={s.pad} role="search" onSubmit={event => { event.preventDefault(); setQ(String(new FormData(event.currentTarget).get('q') || '')); }}><input name="q" autoFocus aria-label="Search the inbox" className={s.in} defaultValue={q} placeholder="Name or clinic, then press Enter" /><Text onClick={() => { setFind(false); setQ(''); }}>Close search</Text></form>}
    {flash && !at && !subPage && <p role="status" className={`${s.sub} ${s.pad}`}>{flash}</p>}
    {groups.map(([name, rows]) => !!rows.length && <section key={name} className={s.grp}><h2>{name}</h2><ul data-sensitive="true" data-agent-private="true" className={s.rows}>{rows.map(one => <li key={one.key}><button type="button" className={s.row} aria-current={(!agents && at === one.key) || undefined} onClick={() => show(one.key)}><b>{one.name}</b><time dateTime={one.at}>{+new Date(one.at) ? shortWhen(one.at) : ''}</time>{one.channelLabel && one.channelLabel !== one.line && <span className="text-[13px]">{one.channelLabel}</span>}<span className={one.group === 'waiting' ? s.need : undefined}>{one.line}</span></button></li>)}</ul></section>)}
    {!list.length && <p className={`${s.sub} ${s.grp} ${s.pad}`}>{inbox.loading ? 'Loading your messages…' : q || filter !== 'all' ? 'No messages match.' : 'No messages yet.'}</p>}
    {inbox.more && ['all', 'partner', 'email', 'archived'].includes(filter) && <div className={s.pad}><Text onClick={inbox.loadOlder}>Load older emails</Text></div>}
    {inbox.missing && <div className={s.pad}><p role="alert" className={s.err}>Some messages did not load.</p><Text onClick={() => void inbox.load()}>Try again</Text></div>}
  </>;

  const empty = !at && !subPage && !list.length && !inbox.loading && !q && filter === 'all' && !inbox.missing;
  const panel = (): { body: ReactNode; bar?: ReactNode } => {
    const talk = agents ? () => setTalking(true) : undefined, crumb = (menu?: ReactNode) => <Crumb agent="Ava" back="Inbox" always={agents} onBack={home} talk={talk}>{menu}</Crumb>;
    if (subPage === 'channels') {
      return ChannelsPanel({
        channels: inbox.channels, loading: inbox.channelsLoading, error: inbox.channelsError,
        crumb: crumb(), busy: channelBusy, err: channelErr,
        onRetry: () => void inbox.loadChannels(),
        onOpenWebsite: () => { setChannelErr(''); setPreviewOpen(false); setSubPage('website'); },
        onOpenChannel: toChannel,
        onConnectTest: () => void patchChannelAction({ kind: 'sms', action: 'connect_simulated' }),
        onBack: home,
      });
    }
    if (subPage === 'website') {
      return renderWebsiteChat({
        channel: inbox.channels.find(ch => ch.kind === 'website'),
        crumb: <Crumb agent="Ava" back="Channels" always onBack={() => { setChannelErr(''); setPreviewOpen(false); setSubPage('channels'); }} talk={talk} />,
        busy: channelBusy, err: channelErr, previewOpen,
        onToggle: enabled => void toggleWebsiteChat(enabled),
        onPreview: setPreviewOpen,
        onBack: () => { setChannelErr(''); setPreviewOpen(false); setSubPage('channels'); },
      });
    }
    if (subPage.startsWith('channel:')) {
      const kind = subPage.slice(8) as Exclude<ChannelKind, 'website' | 'email' | 'sms'>;
      return renderChannelManage({
        kind,
        channel: inbox.channels.find(ch => ch.kind === kind),
        crumb: <Crumb agent="Ava" back="Channels" always onBack={openChannels} talk={talk} />,
        loading: !inbox.channels.length && !inbox.channelsError, loadError: inbox.channelsError, result: signIn?.kind === kind ? signIn.result : null,
        busy: channelBusy, err: channelErr, confirmDrop,
        // The question gives the focus back to the button that opened it.
        onConfirmDrop: asking => { if (asking) dropFrom.current = document.activeElement as HTMLElement | null; else setTimeout(() => dropFrom.current?.focus?.()); setConfirmDrop(asking); },
        onDisconnect: () => void patchChannelAction({ kind, action: 'disconnect' }),
        onConnect: to => void connectMeta(to),
        onRetry: () => void inbox.loadChannels(),
        onBack: openChannels,
        onInbox: home,
      });
    }
    if (!at) {
      if (empty) return { body: <>{agents && <Crumb agent="Ava"><More about="Inbox" items={[{ label: 'Channels', onClick: openChannels }, { label: 'Archived messages', onClick: () => setFilter('archived') }, { label: 'Use the older layout', href: '/inbox?view=older' }]} /></Crumb>}<Middle title="You are all caught up" sub="New messages and replies show up here." /></>, bar: <Acts center>{newEmail(true)}</Acts> };
      const start = nextUp(list);
      if (!agents && firstCrisis) return { body: <Middle title={firstCrisis.kind === 'web' ? 'A website chat may be a crisis' : 'A message may be a crisis'} sub="Read it now." />, bar: <Acts center><Btn go onClick={() => show(firstCrisis.key)}>Read now</Btn></Acts> };
      if (!agents) return { body: <Middle title={inbox.loading && !list.length ? 'Opening your inbox' : waiting.length ? `${waiting.length === 1 ? '1 message is' : `${waiting.length} messages are`} waiting for you` : 'Nothing is waiting for you'} sub="Choose any message from the list." />, bar: start && <Acts center><Btn go onClick={() => show(start.key)}>Start with {shortName(start.name)}</Btn></Acts> };
      return { body: listBody, bar: <Acts>{start && <Btn go onClick={() => show(start.key)}>{start.crisis ? 'Read now' : `Start with ${shortName(start.name)}`}</Btn>}{newEmail(!start)}</Acts> };
    }
    if (at.startsWith('plan:') || at.startsWith('run:')) {
      const menu = <More items={[{ label: 'Talk to Maildred', href: '/agents?agent=maildred' }]} />, waits = !!job && ['pending', 'executing'].includes(job.status), run = at.startsWith('run:');
      return { body: <>{crumb(menu)}<h1 tabIndex={-1} className="sr-only">Follow-up emails</h1><p className={s.sub}>Maildred looks after the follow-ups.</p>
        {run ? <FollowupProgress runId={id} /> : job?.approval.action ? <FollowupJob messageId={id} action={{ ...job.approval.action, runId: job.runId || job.approval.action.runId, summary: job.summary || job.approval.action.summary }} status={job.status} reading={reading} onSettle={decision => void settle(at, decision)} /> : <p className={`${s.sub} ${s.gap}`}>{inbox.loading ? 'Loading…' : 'These emails are no longer waiting for you.'}</p>}</>, bar: !run && waits && reading ? <div className={s.choices}><FollowupBar preview={reading} busy={job!.status === 'executing'} onSettle={decision => void settle(at, decision)} /></div> : <Acts><Btn onClick={home}>Back to inbox</Btn></Acts> };
    }
    if (!shown) return { body: <>{crumb()}<Head title={current?.name || 'Opening the message'} sub={current ? current.org : 'One moment.'} /></> };
    if (!shown.ok) return { body: <>{crumb()}<Middle title="This message did not open" sub={shown.error} /></>, bar: <Acts center><Btn go onClick={() => void read(at)}>Try again</Btn><Btn onClick={home}>Back to inbox</Btn></Acts> };
    return message(shown.data, crumb);
  };

  const message = (item: Detail, crumb: (menu?: ReactNode) => ReactNode): { body: ReactNode; bar: ReactNode } => {
    const key = at!, away = filter === 'archived' || (item.kind === 'reply' ? !!(item.data.reply.archivedAt || item.data.reply.ignoredAt) : item.kind === 'mail' ? !!item.data.archivedAt : item.kind === 'site' ? item.data.stage === 'archived' : item.data.status === 'closed');
    const visitor = item.kind === 'site' || item.kind === 'text', writing = write === key, mine = sent[key];
    const threadContact = thread ? (thread.contact as ThreadContactLike) : null;
    const smsOptedOut = thread?.channel === 'sms' && thread.contact.smsConsent === 'opted_out';
    const wa = thread?.channel === 'wa';
    const windowClosed = !!thread && thread.window.applies && !thread.window.open;
    const webEmail = thread && thread.channel === 'web' ? threadContact?.email || null : null;
    const isCrisis = !!thread && thread.tags.includes('crisis');
    const name = item.kind === 'reply' ? contact?.name || item.data.reply.fromName || item.data.reply.fromEmail : item.kind === 'mail' ? item.data.fromName || item.data.fromEmail : item.kind === 'site' ? item.data.name : threadContactName(thread!.channel, threadContact!);
    const orgBase = item.kind === 'reply' ? contact?.practiceName || item.data.reply.fromEmail : item.kind === 'mail' ? item.data.fromEmail : item.kind === 'site' ? 'From your website' : threadContactOrg(thread!.channel, threadContact!);
    const org = thread && thread.window.applies && thread.window.open && thread.window.closesAt ? `${orgBase}. You can reply until ${metaKind ? untilWhen(thread.window.closesAt) : timeShort(thread.window.closesAt)}.` : orgBase;
    const who = shortName(name), note = flash && <p role="status" className={s.say}>{flash}</p>, problem = err && !failed && <p role="alert" className={`${s.say} ${s.err}`}>{err}</p>;
    const visit = { label: 'Plan a visit', onClick: () => { setErr(''); setDialog('visit'); } }, addNote = { label: item.kind === 'site' ? 'Edit my private note' : 'Add a private note', onClick: () => { setErr(''); setDialog('note'); } };
    const menu = <More items={[
      wa && !away && { label: 'Choose a WhatsApp template', onClick: openTemplates },
      thread && !smsOptedOut && !(metaKind && windowClosed) && { label: 'Saved replies', onClick: () => { setErr(''); setDialog('saved'); } },
      thread && { label: 'Assign to a staff member', onClick: () => { setErr(''); setDialog('assign'); } },
      thread && { label: 'Bookings', onClick: () => { setErr(''); setDialog('book'); } },
      thread && { label: 'Join with another conversation', onClick: () => { setErr(''); setDialog('join'); } },
      (contact || item.kind === 'site' || thread) && addNote,
      away ? { label: 'Move back to inbox', onClick: () => move('restore') } : { label: 'Archive', onClick: () => move('archive') },
      item.kind !== 'site' && !away && { label: 'Mark as unread', onClick: () => move('unread') },
      contact && { label: 'Open contact', onClick: () => { setErr(''); setFlash(''); setAbout(true); } },
      contact && visit,
      contact && !blocked && { label: 'Stop emails', onClick: () => { setErr(''); setDialog('stop'); } },
      answered && !blocked && item.kind !== 'text' && { label: 'Write again', onClick: () => { setSent(({ [key]: _, ...rest }) => rest); setErr(''); setFlash(''); setWrite(key); } },
      item.kind === 'text' && { label: 'All text tools', href: `/inbox?view=older&tab=messages&thread=${encodeURIComponent(id)}` },
    ]} />;

    if (about && partner && contact) return { body: <><Crumb agent="Ava" back="Message" always onBack={() => { setErr(''); setFlash(''); setAbout(false); }} /><Head title={contact.name} sub={contact.practiceName || undefined} />
      <dl data-sensitive="true" data-agent-private="true" className={`${s.facts} ${s.card}`}><div><dt>Email</dt><dd>{contact.email || partner.reply.fromEmail}</dd></div><div><dt>Emails</dt><dd>{blocked ? `Off. No emails go to ${who} from your account.` : 'Allowed'}</dd></div><div><dt>Stage</dt><dd>{STAGE_CHIP[contact.stage]?.label || contact.stage}</dd></div>{contact.nextFollowUpAt && <div><dt>Next step</dt><dd>{dayWhen(contact.nextFollowUpAt)}</dd></div>}</dl>
      {!!partner.activities.length && <section className={s.grp}><h2>What happened</h2><ul data-sensitive="true" data-agent-private="true" className={`${s.plain} ${s.card}`}>{partner.activities.map(one => <li key={one.id}><b>{activityLabel(one.type)}, {dayWhen(one.createdAt)}</b>{one.description}</li>)}</ul></section>}</>,
      bar: <>{note}{problem}<Acts><Btn go onClick={visit.onClick}>Plan a visit</Btn>{blocked && <Btn private onClick={() => setDialog('allow')}>Allow emails again</Btn>}</Acts></> };

    const ended = metaKind && (failed === 'no' || lastFailed || (picking && !!templates.err && !templates.err.unsure)) && inbox.channels.some(one => one.kind === metaKind && one.status === 'needs_attention');
    const again = ended && metaKind && <Btn onClick={() => toChannel(metaKind)}>Connect {channelNameOf(thread!.channel)} again</Btn>;
    if (picking && wa) return renderTemplates({
      state: templates, name, who, busy, again,
      crumb: <Crumb agent="Ava" back="Message" always onBack={() => setPicking(false)} talk={agents ? () => setTalking(true) : undefined} />,
      onSend: () => void sendTemplate(), onBack: () => setPicking(false), onChannel: () => toChannel('whatsapp'),
    });

    let card: ReactNode, after: ReactNode = null;
    if (item.kind === 'text') {
      const th = item.data;
      card = <div data-sensitive="true" data-agent-private="true" className={s.card}>
        {th.messages.filter(one => one.kind !== 'system' || LEFT_CONTACT.test(one.body)).map(one => {
          if (one.kind === 'system') return <p key={one.id} className={s.hint}>{one.body}</p>;
          const isCrisisNotice = one.kind === 'auto_crisis' || one.kind === 'crisis_notice';
          const out = one.direction !== 'inbound';
          const bad = out && !isCrisisNotice && !isUnclear(one) && !['sent', 'delivered', 'queued'].includes(one.deliveryStatus);
          const viaEmail = out && one.channel === 'email';
          const justSent = !!mine?.template && !bad && !isUnclear(one) && one.id === lastOut?.id && one.kind === 'template' && Date.now() - +new Date(one.createdAt) < JUST_NOW;
          return <div key={one.id} className={`${s.bub} ${out && !isCrisisNotice ? s.bubMe : ''} ${isCrisisNotice ? 'border border-[#e5b5af] bg-[#fbefec] text-[#2b2824]' : ''}`}>{one.body}<small>{justSent ? 'Sent just now' : longWhen(one.createdAt)}{bad ? ', not sent' : viaEmail ? ', sent by email' : ''}</small></div>;
        })}
        {mine && !th.messages.some(one => one.direction !== 'inbound' && one.body === mine.text) && (
          <div className={`${s.bub} ${s.bubMe}`}>{mine.text}{!mine.unclear && <small>{mine.via === 'email' ? 'Sent by email' : mine.via === 'channel' ? 'Sent in the website chat' : 'Sent just now'}</small>}</div>
        )}
        {!th.messages.length && <p className={s.sub}>No messages yet.</p>}
      </div>;
      if (th.notes?.length > 0) {
        after = <section className={s.grp}><h2>Private notes</h2><ul data-sensitive="true" data-agent-private="true" className={`${s.plain} ${s.card}`}>{th.notes.map(n => <li key={n.id}><b>{n.authorName}, {dayWhen(n.createdAt)}</b>{n.body}</li>)}</ul></section>;
      }
    } else {
      const text = item.kind === 'reply' ? item.data.reply.main : item.kind === 'mail' ? item.data.body : item.data.message || 'No message was left.', when = item.kind === 'site' ? item.data.createdAt : item.kind === 'reply' ? item.data.reply.receivedAt : item.data.receivedAt;
      const links = item.kind === 'reply' ? item.data.reply.links : [], hidden = item.kind === 'reply' ? item.data.reply.hiddenLinks : 0, files = item.kind === 'mail' ? item.data.attachmentCount : 0, answer = mine?.text || (item.kind === 'reply' ? item.data.repliedBack?.main : '');
      const at2 = item.kind === 'reply' ? item.data.repliedBack?.sentAt || item.data.reply.repliedBackAt : item.kind === 'mail' ? item.data.repliedAt : null;
      card = <div data-sensitive="true" data-agent-private="true" className={s.card}><p className={s.hint}>{longWhen(when)}{item.kind === 'reply' || item.kind === 'mail' ? `, ${(item.kind === 'reply' ? item.data.reply.subject : item.data.subject) || '(no subject)'}` : ''}</p><div className={`${s.read} ${s.first}`}>{text}</div>
        {links.map(link => <p key={link.url}><a className={s.l} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a></p>)}
        {hidden > 0 && <p className={`${s.sub} ${s.gap}`}>{hidden === 1 ? '1 link is' : `${hidden} links are`} hidden until you say who this is.</p>}
        {files > 0 && <p className={`${s.sub} ${s.gap}`}>{files === 1 ? '1 file' : `${files} files`} came with this email. NP Sprout cannot open files here yet.</p>}
        {item.kind === 'reply' && item.data.reply.quoted && <details className={s.fold}><summary>Earlier emails<ChevronDown aria-hidden size={20} /></summary><div className={`${s.read} ${s.sub}`}>{item.data.reply.quoted}</div></details>}
        {(answer || at2) && <div className={s.sent}><h2>You replied{mine ? ' just now' : at2 ? ` ${longWhen(at2)}` : ''}</h2>{answer && <div className={`${s.read} ${s.first}`}>{answer}</div>}</div>}</div>;
      if (item.kind === 'site') after = <dl data-sensitive="true" data-agent-private="true" className={`${s.facts} ${s.card}`}><div><dt>Email</dt><dd>{item.data.email || 'Not given'}</dd></div><div><dt>Phone</dt><dd>{item.data.phone ? <a className={s.inline} href={`tel:${item.data.phone.replace(/[^\d+]/g, '')}`}>{item.data.phone}</a> : 'Not given'}</dd></div>
        <div><dt><label htmlFor="ib-stage">Status</label></dt><dd><select id="ib-stage" className={s.in} value={item.data.stage} disabled={busy} onChange={async event => { const got = await act(() => inbox.onSite(item.data.id, { stage: event.target.value as InquiryStage })); if (!got.ok) setErr(got.error); }}>{STAGES.map(stage => <option key={stage} value={stage}>{STAGE_LABEL[stage]}</option>)}</select></dd></div>{item.data.notes && <div><dt>Private note</dt><dd>{item.data.notes}</dd></div>}</dl>;
    }

    const smsNeedsNumber = thread?.channel === 'sms' && !inbox.phone?.number;
    const noReply = item.kind === 'site' ? !item.data.email : thread ? smsNeedsNumber || smsOptedOut || (windowClosed && !webEmail) : false;
    const canWrite = !away && !blocked && !noReply && !(partner && !contact) && (item.kind === 'text' || !answered || writing);
    const boxLabel = webEmail ? 'Your reply, sent by email' : agents && byAva[key] ? 'Your reply, written by Ava' : 'Your reply';
    const boxHint = visitor ? 'Do not send health details here.' : 'Leave out anything about a patient.';
    const box = writing && canWrite && <div ref={replyBox} data-sensitive="true" data-agent-private="true" className={`${s.gap} ${s.reply}`}><Field id="ib-reply" label={boxLabel} hint={boxHint}><textarea id="ib-reply" data-sensitive="true" data-agent-private="true" autoFocus={!byAva[key]} className={s.in} rows={byAva[key] ? 6 : 4} maxLength={thread?.channel === 'sms' ? TEXT_MAX : 4500} aria-describedby={thread?.channel === 'sms' ? 'ib-count' : undefined} value={drafts[key] || ''} onChange={event => type(event.target.value)} />{thread?.channel === 'sms' && <p id="ib-count" className={s.hint}>{(drafts[key] || '').length.toLocaleString('en-US')} of {TEXT_MAX.toLocaleString('en-US')} characters</p>}</Field></div>;
    const verb = webEmail ? 'Send email' : thread?.channel === 'sms' ? 'Send text' : 'Send reply';
    const inChat = failed && webEmail && chatInstead?.key === key ? chatInstead : null;
    const unclear = doubt ? lastOut?.error || UNCLEAR : mine?.unclear;
    const late = !failed && unclear ? <p role="status" className={s.say}>{unclear}</p> : !failed && lastFailed && <p role="alert" className={s.say}><b className={s.err}>Your last {metaKind ? 'reply' : 'text'} was not sent.</b></p>;
    // The newest message is a reply nobody can tell about: writing it again is not the main step.
    const wait = !!mine?.unclear || (doubt && thread!.messages.at(-1)?.id === lastOut?.id);
    // On WhatsApp an approved template may go out when the time to answer has ended. After one went out, the next step is the next message.
    const offer = wa && !wait && !(mine?.template && !lastFailed);
    // The time to answer ended while the member was writing: the box is gone, the words are not.
    const kept = metaKind && windowClosed && !away && drafts[key]?.trim() && !thread?.messages.some(one => one.direction !== 'inbound' && one.body === drafts[key].trim()) ? drafts[key].trim() : '';
    const refused = failed && err !== thread?.window.explanation ? ` ${err}` : '';
    let bar: ReactNode;
    if (away) bar = <>{problem}<Acts><Btn go busy={busy} onClick={() => move('restore')}>Move back to inbox</Btn></Acts></>;
    else if (partner && !contact) bar = <>{problem}<Acts><Btn go onClick={() => { setErr(''); setDialog('who'); }}>Say who this is</Btn><Btn busy={busy} onClick={() => move('ignore')}>Ignore</Btn></Acts></>;
    else if (blocked) bar = <>{note}{problem}<Acts><Btn go onClick={home}>OK</Btn><Btn onClick={visit.onClick}>Plan a step without email</Btn></Acts></>;
    else if (smsOptedOut) bar = <>{problem}<p className={s.say}>{who} asked not to get texts, so you cannot text back here.</p><Acts>{onward}</Acts></>;
    else if (smsNeedsNumber) bar = <>{problem}<p className={s.say}>You need a phone number before you can send texts. Our team sets it up with you.</p><Acts><Btn go onClick={() => window.dispatchEvent(new CustomEvent('np:open-support'))}>Ask for a phone number</Btn></Acts></>;
    else if (thread && windowClosed && !webEmail) bar = <>{late}{failed ? <p role="alert" className={s.say}>{failed === 'no' && <b className={s.err}>This was not sent.</b>}{refused}</p> : problem}{(!wa || offer) && <p role="status" className={s.say}>{thread.window.explanation || 'The time to answer this message has passed.'}</p>}<Acts>{offer ? <Btn go onClick={openTemplates}>Choose a template</Btn> : onward}{again}</Acts></>;
    else if (noReply && item.kind === 'site') bar = <>{problem}<p className={s.say}>{item.data.phone ? `${who} left a phone number and no email address.` : `${who} left no email address or phone number.`}</p><Acts>{item.data.phone ? <a className={`${s.b} ${s.go}`} href={`tel:${item.data.phone.replace(/[^\d+]/g, '')}`}>Call {who}</a> : onward}</Acts></>;
    else if (writing) bar = <>{late}{failed ? <p role="alert" className={s.say}>{failed === 'no' && <><b className={s.err}>This was not sent.</b>{' '}</>}{err} Your reply is still here.</p> : problem}{inChat && <p className={s.say}>You can also send it in the website chat only. {CHAT_ONLY}</p>}<Acts><Btn go sends busy={busy || drafting === key} onClick={() => void sendReply(webEmail ? 'email' : undefined)}>{failed && !inChat?.tried ? 'Try again' : verb}</Btn>{inChat && <Btn sends busy={busy || drafting === key} onClick={() => void sendReply('channel')}>Send in the chat only</Btn>}{again}{agents && byAva[key] ? <Btn onClick={home}>Not now</Btn> : <Btn onClick={cancel}>Cancel</Btn>}{!agents && canDraft && <Text onClick={() => void draft(drafts[key] ? 'Improve this reply. Keep what it says.' : undefined)}>{drafting === key ? 'Ava is writing…' : drafts[key] ? 'Improve my reply' : 'Suggest a reply'}</Text>}{earlier[key] && drafting !== key && <Text onClick={() => { const back = earlier[key]; setEarlier(({ [key]: _, ...rest }) => rest); setDrafts(have => ({ ...have, [key]: back })); }}>Undo the change</Text>}</Acts></>;
    else if (mine || answered || wait) bar = <>{late}{note}{mine?.note && <p role="status" className={s.say}>{mine.note}</p>}{mine?.via === 'email' && !mine.note && <p role="status" className={s.say}>Sent by email.</p>}{mine?.via === 'channel' && !mine.note && <p role="status" className={s.say}>Sent in the website chat. {CHAT_ONLY}</p>}{problem}<Acts>{onward}{item.kind === 'text' && <Btn onClick={() => { setSent(({ [key]: _, ...rest }) => rest); setWrite(key); }}>{webEmail ? 'Write another email' : thread?.channel === 'sms' ? 'Write another text' : 'Write again'}</Btn>}{again}</Acts></>;
    else if (drafting === key) bar = <><p role="status" className={s.say}><span className={s.spin} /> Ava is writing a reply for you to check.</p><Acts><Btn onClick={() => setWrite(key)}>Write it myself</Btn></Acts></>;
    else bar = <>{late}{note}{problem}<Acts><Btn go onClick={() => { setErr(''); setFlash(''); setWrite(key); }}>{webEmail ? 'Reply by email' : `Reply to ${who}`}</Btn>{again}</Acts></>;
    const title = blocked ? (partner?.reply.intent === 'opt_out' ? `${name} opted out` : `Emails to ${who} are off`) : name;
    const crisisBanner = isCrisis && (
      <div role="alert" className="mt-4 flex gap-3 rounded-[14px] border border-[#e5b5af] bg-[#fbefec] px-4 py-3 text-[15px] text-[#2b2824]">
        <AlertTriangle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-[#b42318]" />
        <p><strong className="font-semibold text-[#912018]">This message may be about a crisis.</strong> {thread?.channel === 'web' ? 'The visitor was shown 911 and 988. ' : ''}Read it now and follow your practice&apos;s crisis steps.</p>
      </div>
    );
    const assignedNote = thread?.assignedTo && <p className={`${s.hint} mt-2`}>Assigned to {thread.assignedTo.name}.</p>;
    return { body: <>{crumb(menu)}<Head title={title} sub={org} />{assignedNote}{crisisBanner}{blocked && <p className={s.gap}>{partner?.reply.intent === 'opt_out' ? `${who} asked not to get emails from you, so no more emails will go to ${who} from your account.` : `No more emails will go to ${who} from your account.`}</p>}{card}{kept && <section className={s.grp}><h2>{failed === 'unsure' ? 'Your reply' : 'Your reply, not sent'}</h2><div data-sensitive="true" data-agent-private="true" className={`${s.card} ${s.read}`}>{kept}</div></section>}{after}{visitor && canWrite && !writing && <p className={`${s.sub} ${s.gap}`}>{HEALTH}</p>}{box}</>, bar };
  };

  if (!mode) return null;
  const view = panel(), lines: Said[] = [{ text: opening() }, ...(said.at === at ? said.lines : [])], close = () => { setDialog(null); setErr(''); };
  const activeThread = data?.kind === 'text' ? data.data : null;
  return <>
    <Workspace name="Inbox" agentId="ava" mode={mode} status={drafting ? 'Writing' : waiting.length ? `${waiting.length} waiting` : 'Inbox'} talking={talking} onTalk={setTalking} open={open} homes={INBOX_HOMES}
      chat={<Chat agent="Ava" lines={lines} busy={!!drafting && drafting === at} placeholder={at && canDraft && !answered ? 'Tell Ava what to change' : 'Tell Ava what to do'} onSay={say} />}
      list={<ListPane label="Messages" body={listBody} bar={newEmail(empty)} phoneBar={empty} />}
      panel={<Panel label="Work" at={`${subPage}|${at}|${about}|${shut}|${picking && templates.load.step}|${signIn?.result || ''}`} body={view.body} bar={view.bar} />} />
    {dialog === 'who' && partner && <Who inbox={inbox} email={partner.reply.fromEmail} name={partner.reply.fromName} onClose={close} onSave={contactId => act(() => inbox.onReply(partner.reply.id, 'link_contact', { contactId }))} />}
    {dialog === 'new' && <NewEmail inbox={inbox} onClose={close} onSent={text => { close(); home(); setFlash(text); }} />}
    {dialog === 'visit' && partner && <OneField title="Plan a visit" label="Which day?" kind="date" button="Save the visit" hint="This adds a note to the contact. Nothing is sent." empty="Pick a day for the visit." onClose={close} onSave={date => (date < today() ? Promise.resolve({ ok: false, error: 'This day has passed. Pick another one.' } as Result) : act(() => inbox.onReply(partner.reply.id, 'book_visit', { date }), `Your visit is saved for ${dayWhen(`${date}T12:00:00`)}.`))} />}
    {dialog === 'note' && data && (data.kind === 'reply' || data.kind === 'site' || data.kind === 'text') && <OneField title="Private note" label="Your note" button="Save note" hint="Only you see this. Leave out anything about a patient." empty="Write a note first." start={data.kind === 'site' ? data.data.notes || '' : ''} mayBeEmpty={data.kind === 'site'} onClose={close} onSave={text => act(() => (data.kind === 'site' ? inbox.onSite(data.data.id, { notes: text }) : data.kind === 'text' ? inbox.addNote(data.data.id, text) : inbox.onReply(data.data.reply.id, 'add_note', { text })), 'Your note is saved.')} />}
    {dialog === 'stop' && partner && <Popup title={`Stop emails to ${first}?`} onClose={close}><p>No more emails will go to {first} from your account, and any follow-ups stop. To allow them again later, you need a written request from {first}.</p>{err && <p role="alert" className={s.err}>{err}</p>}<Acts><Btn bad busy={busy} onClick={async () => { const got = await act(() => inbox.onReply(partner.reply.id, 'stop_emails'), `Emails to ${first} are off.`); if (!got.ok) setErr(got.error); }}>Stop emails</Btn><Btn onClick={close}>Keep emails on</Btn></Acts></Popup>}
    {contact && dialog === 'allow' && <AllowAgainDialog contactId={contact.id} open onClose={() => setDialog(null)} onAllowed={() => { if (at) void read(at); void inbox.load(); }} />}
    {dialog === 'saved' && activeThread && <SavedRepliesPopup replies={inbox.savedReplies} practice={inbox.practice} firstName={activeThread.contact.name ? first : ''} onClose={close} onPick={text => { if (!at) return; setDrafts(have => ({ ...have, [at]: text })); setWrite(at); close(); }} />}
    {dialog === 'assign' && activeThread && <AssignPopup thread={activeThread} staff={inbox.staff} onClose={close} onSave={assignedToId => act(() => inbox.patchThread(activeThread.id, { assignedToId }), assignedToId ? 'Assigned.' : 'Unassigned.')} />}
    {dialog === 'book' && activeThread && <BookingsPopup thread={activeThread} onClose={close} onAdd={(startsAt, noteText) => act(() => inbox.addBooking(activeThread.id, startsAt, noteText), 'Your booking is saved.')} />}
    {dialog === 'join' && activeThread && <JoinPopup inbox={inbox} thread={activeThread} onClose={close} onJoin={otherId => act(() => inbox.mergeThread(activeThread.id, otherId), 'Conversations joined.')} />}
  </>;
}

type Api = ReturnType<typeof useInbox>;
function usePeople(inbox: Api) {
  const [people, setPeople] = useState<Person[] | null>(null), [error, setError] = useState('');
  useEffect(() => { let on = true; void inbox.people().then(got => { if (!on) return; if (got.ok) setPeople(got.data); else setError(got.error); }); return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { people, error };
}
const label = (one: Person) => [one.name, one.practiceName].filter(Boolean).join(', ');

function Who({ inbox, email, name, onClose, onSave }: { inbox: Api; email: string; name: string | null; onClose: () => void; onSave: (id: string) => Promise<Result> }) {
  const { people, error } = usePeople(inbox), [pick, setPick] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const guess = people?.find(one => one.email?.toLowerCase() === email.toLowerCase()) || people?.find(one => !!name && one.name.toLowerCase() === name.toLowerCase()), value = pick || guess?.id || '';
  const save = async () => { if (!value) return setErr('Choose a contact first.'); setBusy(true); const got = await onSave(value); setBusy(false); if (!got.ok) setErr(got.error); };
  return <Popup title="Who is this?" onClose={onClose}><p className={s.sub}>{name ? `${name}, ` : ''}{email}</p>
    {people && !people.length ? <p>You have no contacts yet. Add this person to your referral partners first.</p> : <Field id="ib-who" label="Choose a contact" error={err || error}><select id="ib-who" className={s.in} disabled={!people} value={value} onChange={event => { setErr(''); setPick(event.target.value); }}><option value="">{people || error ? 'Choose…' : 'Loading…'}</option>{people?.map(one => <option key={one.id} value={one.id}>{label(one)}</option>)}</select></Field>}
    <Acts>{people && !people.length ? null : <Btn go busy={busy} onClick={save}>Save</Btn>}<Btn onClick={onClose}>Cancel</Btn></Acts><a className={s.l} href="/referrals?tab=list">Add a new contact</a></Popup>;
}

function NewEmail({ inbox, onClose, onSent }: { inbox: Api; onClose: () => void; onSent: (text: string) => void }) {
  const { people, error } = usePeople(inbox), withEmail = people?.filter(one => one.email);
  const [to, setTo] = useState(''), [subject, setSubject] = useState(''), [text, setText] = useState(''), [checked, setChecked] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const person = withEmail?.find(one => one.id === to), change = (work: () => void) => { setErr(''); work(); };
  const check = () => { if (!person) return setErr('Choose who it is for.'); if (!subject.trim() || !text.trim()) return setErr('Add a subject and a message.'); setErr(''); setChecked(true); };
  const sendEmail = async () => {
    if (!person || busy) return; setBusy(true); setErr(''); const got = await inbox.email(person.id, subject.trim(), text.trim()); setBusy(false);
    if (got.ok) { void inbox.load(); onSent(got.data.testTo ? `Test mode is on. Your email went only to ${got.data.testTo}, not to ${person.name}.` : `Your email to ${person.name} is sent.`); } else setErr(got.unsure ? got.error : `This was not sent. ${got.error}`);
  };
  if (checked && person) return <Popup title={`Send this to ${person.name}?`} onClose={onClose}><p className={s.sub}>{person.email}</p><p><b>{subject}</b></p><div className={s.read}>{text}</div>{err && <p role="alert" className={s.err}>{err}</p>}<Acts><Btn go sends busy={busy} onClick={sendEmail}>{err ? 'Try again' : 'Send email'}</Btn><Btn disabled={busy} onClick={() => { setErr(''); setChecked(false); }}>Keep editing</Btn></Acts></Popup>;
  return <Popup title="New email" onClose={onClose}>
    {withEmail && !withEmail.length ? <><p>None of your contacts has an email address yet.</p><Acts><a className={`${s.b} ${s.go}`} href="/referrals?tab=list">Go to my contacts</a><Btn onClick={onClose}>Cancel</Btn></Acts></> : <>
      <Field id="ib-to" label="To"><select id="ib-to" className={s.in} disabled={!withEmail} value={to} onChange={event => change(() => setTo(event.target.value))}><option value="">{withEmail || error ? 'Choose a contact' : 'Loading…'}</option>{withEmail?.map(one => <option key={one.id} value={one.id}>{label(one)}</option>)}</select></Field>
      <Field id="ib-subject" label="Subject"><input id="ib-subject" className={s.in} maxLength={120} value={subject} onChange={event => change(() => setSubject(event.target.value))} /></Field>
      <Field id="ib-text" label="Message" hint="Leave out anything about a patient." error={err || error}><textarea id="ib-text" className={s.in} maxLength={5000} value={text} onChange={event => change(() => setText(event.target.value))} /></Field>
      <Acts><Btn go onClick={check}>Check and send</Btn><Btn onClick={onClose}>Cancel</Btn></Acts></>}
  </Popup>;
}

function OneField({ title, label: name, kind = 'text', button, hint, empty, start = '', mayBeEmpty, onClose, onSave }: { title: string; label: string; kind?: 'text' | 'date'; button: string; hint: string; empty: string; start?: string; mayBeEmpty?: boolean; onClose: () => void; onSave: (value: string) => Promise<Result> }) {
  const [value, setValue] = useState(start), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const save = async () => { if (!value.trim() && !mayBeEmpty) return setErr(empty); setBusy(true); const got = await onSave(value.trim()); setBusy(false); if (!got.ok) setErr(got.error); };
  const box = { id: 'ib-one', className: s.in, value, onChange: (event: { target: { value: string } }) => { setErr(''); setValue(event.target.value); } };
  return <Popup title={title} onClose={onClose}><Field id="ib-one" label={name} hint={hint} error={err}>{kind === 'date' ? <input type="date" min={today()} {...box} /> : <textarea maxLength={2000} {...box} />}</Field><Acts><Btn go busy={busy} onClick={save}>{button}</Btn><Btn onClick={onClose}>Cancel</Btn></Acts></Popup>;
}

function SavedRepliesPopup({ replies, practice, firstName, onClose, onPick }: { replies: Api['savedReplies']; practice: Api['practice']; firstName: string; onClose: () => void; onPick: (text: string) => void }) {
  return <Popup title="Saved replies" onClose={onClose}>
    <p className={s.sub}>Choosing one puts it in the box. Nothing is sent.</p>
    {!replies.length ? <p className={s.sub}>No saved replies yet.</p> : (
      <div className="grid gap-2">
        {replies.map(r => (
          <Btn key={r.id} onClick={() => onPick(fillPlaceholders(r.body, { firstName, practiceName: practice.practiceName, bookingLink: practice.bookingLink }))}>
            {r.title || r.body}
          </Btn>
        ))}
      </div>
    )}
    <Acts><Btn onClick={onClose}>Close</Btn></Acts>
  </Popup>;
}

function AssignPopup({ thread, staff, onClose, onSave }: { thread: ThreadDetail; staff: Api['staff']; onClose: () => void; onSave: (assignedToId: string | null) => Promise<Result> }) {
  const [pick, setPick] = useState(thread.assignedTo?.id || ''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); setErr(''); const got = await onSave(pick || null); setBusy(false); if (!got.ok) setErr(got.error); };
  return <Popup title="Assign to a staff member" onClose={onClose}>
    <Field id="ib-staff" label="Staff member" error={err}>
      <select id="ib-staff" className={s.in} value={pick} onChange={event => { setErr(''); setPick(event.target.value); }}>
        <option value="">Unassigned</option>
        {staff.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
      </select>
    </Field>
    <Acts><Btn go busy={busy} onClick={() => void save()}>Assign</Btn><Btn onClick={onClose}>Cancel</Btn></Acts>
  </Popup>;
}

function BookingsPopup({ thread, onClose, onAdd }: { thread: ThreadDetail; onClose: () => void; onAdd: (startsAt: string, note?: string) => Promise<Result> }) {
  const [when, setWhen] = useState(''), [note, setNote] = useState(''), [adding, setAdding] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const save = async () => {
    if (!when) return setErr('Pick a date and time for the booking.');
    setBusy(true); setErr('');
    const got = await onAdd(new Date(when).toISOString(), note.trim() || undefined);
    setBusy(false);
    if (!got.ok) setErr(got.error);
  };
  return <Popup title="Bookings" onClose={onClose}>
    {!thread.bookings?.length && !adding && <p className={s.sub}>No bookings for this person yet.</p>}
    {!!thread.bookings?.length && !adding && (
      <ul data-sensitive="true" data-agent-private="true" className={s.plain}>
        {thread.bookings.map(b => <li key={b.id}><b>{longWhen(b.startsAt)}</b>{b.status}{b.note ? ` · ${b.note}` : ''}</li>)}
      </ul>
    )}
    {adding ? (
      <>
        <Field id="ib-book-when" label="Date and time" error={err}>
          <input id="ib-book-when" type="datetime-local" className={s.in} value={when} onChange={event => { setErr(''); setWhen(event.target.value); }} />
        </Field>
        <Field id="ib-book-note" label="Note (optional)" hint="Leave out health details.">
          <input id="ib-book-note" className={s.in} value={note} onChange={event => setNote(event.target.value)} />
        </Field>
        <Acts><Btn go busy={busy} onClick={() => void save()}>Save booking</Btn><Btn onClick={() => setAdding(false)}>Cancel</Btn></Acts>
      </>
    ) : (
      <Acts><Btn go onClick={() => setAdding(true)}>Make a booking</Btn><Btn onClick={onClose}>Close</Btn></Acts>
    )}
  </Popup>;
}

function JoinPopup({ inbox, thread, onClose, onJoin }: { inbox: Api; thread: ThreadDetail; onClose: () => void; onJoin: (otherId: string) => Promise<Result> }) {
  const [items, setItems] = useState<MergeCandidate[] | null>(null), [pick, setPick] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    void inbox.mergeCandidates(thread.id).then(got => {
      if (!on) return;
      if (got.ok) setItems(got.data.candidates || []);
      else { setErr(got.error); setItems([]); }
    });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread.id]);
  const save = async () => { if (!pick) return setErr('Choose another conversation first.'); setBusy(true); setErr(''); const got = await onJoin(pick); setBusy(false); if (!got.ok) setErr(got.error); };
  return <Popup title="Join with another conversation" onClose={onClose}>
    <p>Join only if you know it is the same person.</p>
    {items && !items.length ? <p className={s.sub}>No other conversations found.</p> : (
      <Field id="ib-join" label="Other conversation" error={err}>
        <select id="ib-join" className={s.in} disabled={!items} value={pick} onChange={event => { setErr(''); setPick(event.target.value); }}>
          <option value="">{items ? 'Choose…' : 'Loading…'}</option>
          {items?.map(one => <option key={one.id} value={one.id}>{[...new Set([threadContactName(one.channel, one.contact), channelNameOf(one.channel)])].join(', ')}</option>)}
        </select>
      </Field>
    )}
    <p className={s.hint}>Messages from both will show in one place.</p>
    <Acts>{items && !items.length ? null : <Btn go busy={busy} onClick={() => void save()}>Join them</Btn>}<Btn onClick={onClose}>Cancel</Btn></Acts>
  </Popup>;
}
