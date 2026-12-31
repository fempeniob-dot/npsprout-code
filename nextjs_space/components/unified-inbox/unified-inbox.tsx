'use client';
// The Inbox. In Agents mode Ava prepares replies to referral partners; in Manual mode the member works from the list.
// Maildred writes and runs the follow-ups, so those are shown here as Maildred's work. Nothing is sent without a tap on Send or Approve.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { useBuilderFocus } from '@/components/dashboard-shell';
import { INBOX_HOMES } from '@/components/ai-team/mode-switch';
import { FollowupBar, FollowupJob, FollowupProgress, useFollowupPreview } from '@/components/ai-team/followups/followup-job';
import { firstNameOf } from '@/components/ai-team/followups/words';
import type { FollowupPreview } from '@/lib/outreach/followups';
import { settleAction } from '@/components/ai-team/team-api';
import { AllowAgainDialog } from '@/components/outreach/allow-again/allow-again-dialog';
import { STAGE_CHIP, activityLabel, dayWhen, longWhen, shortWhen } from '@/components/outreach/inbox-types';
import { STAGES, STAGE_LABEL, type InquiryStage } from '@/components/np-inbox/types';
import { sensitiveInput } from '@/lib/content-studio/safety';
import { gapProblem } from '@/lib/inbox-draft';
import { Acts, Btn, Chat, Crumb, Field, Head, ListPane, Middle, More, Panel, Popup, Text, Workspace, kit as s, type Said } from '@/components/workspace-kit/kit';
import { usePageMode } from '@/components/workspace-kit/use-mode';
import { FILTERS, linkedFilter, linkedKey, merge, nextUp, type Approval, type Filter, type Message } from './messages';
import { useInbox, type Detail, type Person, type Result } from './use-inbox';

const HEALTH = 'This may be a patient. Write about appointments only, and leave out health details.';
const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };
type Dialog = null | 'who' | 'new' | 'visit' | 'note' | 'stop' | 'allow';

export function UnifiedInbox() {
  const mode = usePageMode(), params = useSearchParams(), { setBare } = useBuilderFocus(), agents = mode === 'agents';
  const [filter, setFilter] = useState<Filter>(() => linkedFilter(params?.get('tab') || null)), [find, setFind] = useState(false), [q, setQ] = useState('');
  const inbox = useInbox(filter, q);
  const [at, setAt] = useState<string | null>(() => (params ? linkedKey(params) : null)), [detail, setDetail] = useState<{ key: string; got: Result<Detail> } | null>(null);
  const [open, setOpen] = useState(!!at), [talking, setTalking] = useState(false), [about, setAbout] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({}), [earlier, setEarlier] = useState<Record<string, string>>({}), [write, setWrite] = useState<string | null>(null), [byAva, setByAva] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState(''), [flash, setFlash] = useState(''), [sent, setSent] = useState<Record<string, { text: string; note?: string }>>({}), [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false), [drafting, setDrafting] = useState<string | null>(null), [dialog, setDialog] = useState<Dialog>(null);
  const [jobs, setJobs] = useState<Record<string, { approval: Approval; status: string; runId?: string; summary?: string }>>({});
  const [said, setSaid] = useState<{ at: string | null; lines: Said[] }>({ at: null, lines: [] });
  const tried = useRef(new Set<string>()), typed = useRef(drafts), asked = useRef(0), sending = useRef(false); typed.current = drafts;

  // Agents mode fills the window and brings its own header.
  useEffect(() => { setBare(agents); return () => setBare(false); }, [agents, setBare]);

  const list = useMemo(() => merge(inbox.from, { filter, q, drafts: byAva }), [inbox.from, filter, q, byAva]);
  const current = list.find(one => one.key === at) || null, id = at?.slice(at.indexOf(':') + 1) || '', shown = detail?.key === at ? detail.got : null, data = shown?.ok ? shown.data : null;
  // A link to the practice-mailbox copy of a partner's email opens the partner reply.
  useEffect(() => { const main = at?.startsWith('mail:') && list.find(one => one.twin === id); if (main) setAt(main.key); }, [at, id, list]);

  const read = useCallback(async (key: string) => {
    const mine = ++asked.current, got = await inbox.open(key);
    if (mine === asked.current) setDetail({ key, got });
    return got;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Opening a message marks it as read, so the list is read again after it. A new text in the open conversation shows by itself.
  const fresh = at?.startsWith('text:') ? current?.at : '';
  useEffect(() => {
    if (!at || /^(plan|run):/.test(at)) return;
    void read(at).then(async got => { if (!got.ok) return; const twin = list.find(one => one.key === at)?.twin; if (twin) await inbox.twinRead(twin); void inbox.load(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, fresh, read]);

  const clear = () => { setErr(''); setFlash(''); setFailed(false); setDialog(null); setAbout(false); };
  const show = (key: string) => {
    clear(); setAt(key); setWrite(drafts[key] ? key : null); setOpen(true); setTalking(false);
    const approval = key.startsWith('plan:') && inbox.from.approvals.find(one => `plan:${one.messageId}` === key);
    if (approval) setJobs(have => ({ ...have, [key]: have[key]?.status === 'pending' || !have[key] ? { approval, status: 'pending' } : have[key] }));
  };
  const home = () => { clear(); setAt(null); setWrite(null); setOpen(false); };

  const partner = data?.kind === 'reply' ? data.data : null, contact = partner?.contact || null;
  const first = contact ? firstNameOf(contact.name) : current ? firstNameOf(current.name) : '';
  const blocked = !!partner && (partner.suppressed);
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

  const type = (text: string) => { if (!at) return; setErr(''); setFailed(false); setDrafts(have => ({ ...have, [at]: text })); };
  const cancel = () => { if (!at) return; setErr(''); setFailed(false); setWrite(null); setDrafts(({ [at]: _, ...rest }) => rest); setByAva(({ [at]: _, ...rest }) => rest); };
  const sendReply = async () => {
    if (!at || !data || sending.current) return;
    const key = at, text = (drafts[key] || '').trim();
    if (!text) return setErr('Write your reply first.');
    const gap = gapProblem(text); if (gap) return setErr(gap);
    sending.current = true; setBusy(true); setErr('');
    const got = await inbox.answer(data, text);
    sending.current = false; setBusy(false);
    if (got.ok) {
      const note = got.data.testTo ? `Test mode is on. This went only to ${got.data.testTo}, not to ${first}.` : got.data.saved ? `This was saved here but not sent. ${got.data.saved}` : undefined;
      setSent(have => ({ ...have, [key]: { text, note } })); setDrafts(({ [key]: _, ...rest }) => rest); setByAva(({ [key]: _, ...rest }) => rest); setWrite(null); setFailed(false);
    } else { setErr(got.error); setFailed(true); }
    void read(key); void inbox.load();
  };
  const move = async (to: 'archive' | 'restore' | 'unread' | 'ignore') => {
    if (!at || busy) return; setBusy(true); setErr('');
    const got = await inbox.move(current || { key: at, id }, to); setBusy(false);
    if (got.ok) { home(); setFlash({ archive: 'Archived.', restore: 'Moved back to your inbox.', unread: 'Marked as unread.', ignore: 'Moved to Archived.' }[to]); } else setErr(got.error);
  };
  /** An action on the open message, then the message again so the screen shows what is saved. */
  const act = async (work: () => Promise<Result>, done?: string) => { setBusy(true); const got = await work(); if (got.ok) { setDialog(null); setErr(''); if (at) await read(at); void inbox.load(); if (done) setFlash(done); } setBusy(false); return got; };
  const settle = async (key: string, decision: 'APPROVE' | 'CANCEL' | 'REOPEN') => {
    const job = jobs[key]; if (!job || job.status === 'executing') return;
    setJobs(have => ({ ...have, [key]: { ...job, status: 'executing' } }));
    const got = await settleAction(job.approval.messageId, decision);
    setJobs(have => ({ ...have, [key]: { ...job, status: got.status, runId: got.runId || job.runId, summary: got.summary } })); void inbox.load();
  };

  const say = (text: string) => {
    const reply = (answer: string) => setSaid(have => ({ at, lines: [...(have.at === at ? have.lines : []), { me: true, text }, { text: answer }] }));
    if (sensitiveInput(text)) return reply('That looks like patient information, so I did not use it. Please leave it out and ask again.');
    if (/^\W*(?:please\s+)?send\b/i.test(text)) return reply('I do not send anything myself. Read the reply, then press Send reply.');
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
  const opening = (): string => {
    if (!at) return waiting.length ? `${waiting.length === 1 ? 'One message is' : `${waiting.length} messages are`} waiting for you.` : 'Nothing is waiting for you.';
    if (at.startsWith('plan:')) return 'Maildred wrote these follow-up emails. Read them, then approve them or choose Not now.';
    if (at.startsWith('run:')) return 'Maildred looks after these follow-ups.';
    if (at.startsWith('site:')) return 'This came from your website. It may be a patient, so I leave the reply to you.';
    if (at.startsWith('text:')) return `${first || 'Someone'} sent you a text and may be a patient, so I leave the reply to you.`;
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

  const next = nextUp(list, at), onward = next ? <Btn go onClick={() => show(next.key)}>Next: {firstNameOf(next.name)}</Btn> : <Btn go onClick={home}>Back to inbox</Btn>;
  const newEmail = (primary = false) => <Btn go={primary} onClick={() => { setErr(''); setDialog('new'); }}>New email</Btn>;
  const groups = filter === 'archived' ? [['Archived', list] as const] : ([['Waiting for you', waiting], ['New', list.filter(one => one.group === 'new')], ['Earlier', list.filter(one => one.group === 'earlier')]] as const).filter(group => group[1].length);
  const copyAddress = async () => { try { await navigator.clipboard.writeText(inbox.address!); setFlash('Your practice email address is copied.'); } catch { setFlash(`Your practice email address is ${inbox.address}`); } };
  const listBody = <>
    <div className={s.lh}><h1 tabIndex={-1}>Inbox</h1><More about="Inbox" items={[{ label: 'Search', onClick: () => { setFind(true); } }, inbox.address && { label: 'Copy my practice email', onClick: copyAddress }, { label: 'Use the older layout', href: '/inbox?view=older' }]} /></div>
    <div className={s.pad}><select aria-label="Show" className={`${s.pickf} ${s.pickLeft}`} value={filter} onChange={event => { setFlash(''); setFilter(event.target.value as Filter); }}>{Object.entries(FILTERS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
    {find && <form className={s.pad} role="search" onSubmit={event => { event.preventDefault(); setQ(String(new FormData(event.currentTarget).get('q') || '')); }}><input name="q" autoFocus aria-label="Search the inbox" className={s.in} defaultValue={q} placeholder="Name or clinic, then press Enter" /><Text onClick={() => { setFind(false); setQ(''); }}>Close search</Text></form>}
    {flash && !at && <p role="status" className={`${s.sub} ${s.pad}`}>{flash}</p>}
    {groups.map(([name, rows]) => !!rows.length && <section key={name} className={s.grp}><h2>{name}</h2><ul className={s.rows}>{rows.map(one => <li key={one.key}><button type="button" className={s.row} aria-current={(!agents && at === one.key) || undefined} onClick={() => show(one.key)}><b>{one.name}</b><time dateTime={one.at}>{+new Date(one.at) ? shortWhen(one.at) : ''}</time><span className={one.group === 'waiting' ? s.need : undefined}>{one.line}</span></button></li>)}</ul></section>)}
    {!list.length && <p className={`${s.sub} ${s.grp} ${s.pad}`}>{inbox.loading ? 'Loading your messages…' : q || filter !== 'all' ? 'No messages match.' : 'No messages yet.'}</p>}
    {inbox.more && ['all', 'partner', 'email', 'archived'].includes(filter) && <div className={s.pad}><Text onClick={inbox.loadOlder}>Load older emails</Text></div>}
    {inbox.missing && <div className={s.pad}><p role="alert" className={s.err}>Some messages did not load.</p><Text onClick={() => void inbox.load()}>Try again</Text></div>}
  </>;

  const empty = !at && !list.length && !inbox.loading && !q && filter === 'all' && !inbox.missing;
  const panel = (): { body: ReactNode; bar?: ReactNode } => {
    const talk = agents ? () => setTalking(true) : undefined, crumb = (menu?: ReactNode) => <Crumb agent="Ava" back="Inbox" always={agents} onBack={home} talk={talk}>{menu}</Crumb>;
    if (!at) {
      if (empty) return { body: <>{agents && <Crumb agent="Ava"><More about="Inbox" items={[{ label: 'Archived messages', onClick: () => setFilter('archived') }, { label: 'Use the older layout', href: '/inbox?view=older' }]} /></Crumb>}<Middle title="You are all caught up" sub="New messages and replies show up here." /></>, bar: <Acts center>{newEmail(true)}</Acts> };
      const start = nextUp(list);
      if (!agents) return { body: <Middle title={inbox.loading && !list.length ? 'Opening your inbox' : waiting.length ? `${waiting.length === 1 ? '1 message is' : `${waiting.length} messages are`} waiting for you` : 'Nothing is waiting for you'} sub="Choose any message from the list." />, bar: start && <Acts center><Btn go onClick={() => show(start.key)}>Start with {firstNameOf(start.name)}</Btn></Acts> };
      return { body: listBody, bar: <Acts>{start && <Btn go onClick={() => show(start.key)}>Start with {firstNameOf(start.name)}</Btn>}{newEmail(!start)}</Acts> };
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
    const name = item.kind === 'reply' ? contact?.name || item.data.reply.fromName || item.data.reply.fromEmail : item.kind === 'mail' ? item.data.fromName || item.data.fromEmail : item.kind === 'site' ? item.data.name : item.data.contact.name || item.data.contact.phoneDisplay;
    const org = item.kind === 'reply' ? contact?.practiceName || item.data.reply.fromEmail : item.kind === 'mail' ? item.data.fromEmail : item.kind === 'site' ? 'From your website' : `Text message, ${item.data.contact.phoneDisplay}`;
    const who = firstNameOf(name), note = flash && <p role="status" className={s.say}>{flash}</p>, problem = err && !failed && <p role="alert" className={`${s.say} ${s.err}`}>{err}</p>;
    const visit = { label: 'Plan a visit', onClick: () => { setErr(''); setDialog('visit'); } }, addNote = { label: item.kind === 'site' ? 'Edit my private note' : 'Add a private note', onClick: () => { setErr(''); setDialog('note'); } };
    const menu = <More items={[away ? { label: 'Move back to inbox', onClick: () => move('restore') } : { label: 'Archive', onClick: () => move('archive') }, (item.kind === 'reply' || item.kind === 'mail') && !away && { label: 'Mark as unread', onClick: () => move('unread') },
      contact && { label: 'Open contact', onClick: () => { setErr(''); setFlash(''); setAbout(true); } }, contact && visit, (contact || item.kind === 'site') && addNote, contact && !blocked && { label: 'Stop emails', onClick: () => { setErr(''); setDialog('stop'); } },
      answered && !blocked && item.kind !== 'text' && { label: 'Write again', onClick: () => { setSent(({ [key]: _, ...rest }) => rest); setErr(''); setFlash(''); setWrite(key); } }, item.kind === 'text' && { label: 'All text tools', href: `/inbox?view=older&tab=messages&thread=${encodeURIComponent(id)}` }]} />;

    if (about && partner && contact) return { body: <><Crumb agent="Ava" back="Message" always onBack={() => { setErr(''); setFlash(''); setAbout(false); }} /><Head title={contact.name} sub={contact.practiceName || undefined} />
      <dl className={`${s.facts} ${s.card}`}><div><dt>Email</dt><dd>{contact.email || partner.reply.fromEmail}</dd></div><div><dt>Emails</dt><dd>{blocked ? `Off. No emails go to ${who} from your account.` : 'Allowed'}</dd></div><div><dt>Stage</dt><dd>{STAGE_CHIP[contact.stage]?.label || contact.stage}</dd></div>{contact.nextFollowUpAt && <div><dt>Next step</dt><dd>{dayWhen(contact.nextFollowUpAt)}</dd></div>}</dl>
      {!!partner.activities.length && <section className={s.grp}><h2>What happened</h2><ul className={`${s.plain} ${s.card}`}>{partner.activities.map(one => <li key={one.id}><b>{activityLabel(one.type)}, {dayWhen(one.createdAt)}</b>{one.description}</li>)}</ul></section>}</>,
      bar: <>{note}{problem}<Acts><Btn go onClick={visit.onClick}>Plan a visit</Btn>{blocked && <Btn private onClick={() => setDialog('allow')}>Allow emails again</Btn>}</Acts></> };

    let card: ReactNode, after: ReactNode = null;
    if (item.kind === 'text') card = <div className={s.card}>{item.data.messages.filter(one => one.kind !== 'system').map(one => <div key={one.id} className={`${s.bub} ${one.direction === 'inbound' ? '' : s.bubMe}`}>{one.body}<small>{longWhen(one.createdAt)}{one.direction !== 'inbound' && !['sent', 'delivered', 'queued'].includes(one.deliveryStatus) ? ', not sent' : ''}</small></div>)}{!item.data.messages.length && <p className={s.sub}>No messages yet.</p>}</div>;
    else {
      const text = item.kind === 'reply' ? item.data.reply.main : item.kind === 'mail' ? item.data.body : item.data.message || 'No message was left.', when = item.kind === 'site' ? item.data.createdAt : item.kind === 'reply' ? item.data.reply.receivedAt : item.data.receivedAt;
      const links = item.kind === 'reply' ? item.data.reply.links : [], hidden = item.kind === 'reply' ? item.data.reply.hiddenLinks : 0, files = item.kind === 'mail' ? item.data.attachmentCount : 0, answer = mine?.text || (item.kind === 'reply' ? item.data.repliedBack?.main : '');
      const at2 = item.kind === 'reply' ? item.data.repliedBack?.sentAt || item.data.reply.repliedBackAt : item.kind === 'mail' ? item.data.repliedAt : null;
      card = <div className={s.card}><p className={s.hint}>{longWhen(when)}{item.kind === 'reply' || item.kind === 'mail' ? `, ${(item.kind === 'reply' ? item.data.reply.subject : item.data.subject) || '(no subject)'}` : ''}</p><div className={`${s.read} ${s.first}`}>{text}</div>
        {links.map(link => <p key={link.url}><a className={s.l} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a></p>)}
        {hidden > 0 && <p className={`${s.sub} ${s.gap}`}>{hidden === 1 ? '1 link is' : `${hidden} links are`} hidden until you say who this is.</p>}
        {files > 0 && <p className={`${s.sub} ${s.gap}`}>{files === 1 ? '1 file' : `${files} files`} came with this email. NP Sprout cannot open files here yet.</p>}
        {item.kind === 'reply' && item.data.reply.quoted && <details className={s.fold}><summary>Earlier emails<ChevronDown aria-hidden size={20} /></summary><div className={`${s.read} ${s.sub}`}>{item.data.reply.quoted}</div></details>}
        {(answer || at2) && <div className={s.sent}><h2>You replied{mine ? ' just now' : at2 ? ` ${longWhen(at2)}` : ''}</h2>{answer && <div className={`${s.read} ${s.first}`}>{answer}</div>}</div>}</div>;
      if (item.kind === 'site') after = <dl className={`${s.facts} ${s.card}`}><div><dt>Email</dt><dd>{item.data.email || 'Not given'}</dd></div><div><dt>Phone</dt><dd>{item.data.phone ? <a className={s.inline} href={`tel:${item.data.phone.replace(/[^\d+]/g, '')}`}>{item.data.phone}</a> : 'Not given'}</dd></div>
        <div><dt><label htmlFor="ib-stage">Status</label></dt><dd><select id="ib-stage" className={s.in} value={item.data.stage} disabled={busy} onChange={async event => { const got = await act(() => inbox.onSite(item.data.id, { stage: event.target.value as InquiryStage })); if (!got.ok) setErr(got.error); }}>{STAGES.map(stage => <option key={stage} value={stage}>{STAGE_LABEL[stage]}</option>)}</select></dd></div>{item.data.notes && <div><dt>Private note</dt><dd>{item.data.notes}</dd></div>}</dl>;
    }
    const noReply = item.kind === 'site' ? !item.data.email : item.kind === 'text' ? !inbox.phone?.number || item.data.contact.smsConsent === 'opted_out' || (item.data.window.applies && !item.data.window.open) : false;
    const canWrite = !away && !blocked && !noReply && !(partner && !contact) && (item.kind === 'text' || !answered || writing);
    const box = writing && canWrite && <div ref={replyBox} className={`${s.gap} ${s.reply}`}><Field id="ib-reply" label={agents && byAva[key] ? 'Your reply, written by Ava' : 'Your reply'} hint={visitor ? undefined : 'Leave out anything about a patient.'}><textarea id="ib-reply" autoFocus={!byAva[key]} className={s.in} rows={byAva[key] ? 6 : 4} maxLength={item.kind === 'text' ? 1600 : 4500} value={drafts[key] || ''} onChange={event => type(event.target.value)} /></Field></div>;
    const verb = item.kind === 'text' ? 'Send text' : 'Send reply';
    let bar: ReactNode;
    if (away) bar = <>{problem}<Acts><Btn go busy={busy} onClick={() => move('restore')}>Move back to inbox</Btn></Acts></>;
    else if (partner && !contact) bar = <>{problem}<Acts><Btn go onClick={() => { setErr(''); setDialog('who'); }}>Say who this is</Btn><Btn busy={busy} onClick={() => move('ignore')}>Ignore</Btn></Acts></>;
    else if (blocked) bar = <>{note}{problem}<Acts><Btn go onClick={home}>OK</Btn><Btn onClick={visit.onClick}>Plan a step without email</Btn></Acts></>;
    else if (item.kind === 'text' && item.data.contact.smsConsent === 'opted_out') bar = <><p className={s.say}>{who} asked not to get texts, so you cannot text back here.</p><Acts>{onward}</Acts></>;
    else if (item.kind === 'text' && !inbox.phone?.number) bar = <><p className={s.say}>You need a phone number before you can send texts. Our team sets it up with you.</p><Acts><Btn go onClick={() => window.dispatchEvent(new CustomEvent('np:open-support'))}>Ask for a phone number</Btn></Acts></>;
    else if (item.kind === 'text' && noReply) bar = <><p className={s.say}>{item.data.window.explanation || 'The time to answer this message has passed.'}</p><Acts>{onward}</Acts></>;
    else if (noReply && item.kind === 'site') bar = <>{problem}<p className={s.say}>{item.data.phone ? `${who} left a phone number and no email address.` : `${who} left no email address or phone number.`}</p><Acts>{item.data.phone ? <a className={`${s.b} ${s.go}`} href={`tel:${item.data.phone.replace(/[^\d+]/g, '')}`}>Call {who}</a> : onward}</Acts></>;
    else if (writing) bar = <>{failed ? <p role="alert" className={s.say}><b className={s.err}>This was not sent.</b> {err} Your reply is still here.</p> : problem}<Acts><Btn go sends busy={busy || drafting === key} onClick={sendReply}>{failed ? 'Try again' : verb}</Btn>{agents && byAva[key] ? <Btn onClick={home}>Not now</Btn> : <Btn onClick={cancel}>Cancel</Btn>}{!agents && canDraft && <Text onClick={() => void draft(drafts[key] ? 'Improve this reply. Keep what it says.' : undefined)}>{drafting === key ? 'Ava is writing…' : drafts[key] ? 'Improve my reply' : 'Suggest a reply'}</Text>}{earlier[key] && drafting !== key && <Text onClick={() => { const back = earlier[key]; setEarlier(({ [key]: _, ...rest }) => rest); setDrafts(have => ({ ...have, [key]: back })); }}>Undo the change</Text>}</Acts></>;
    else if (mine || answered) bar = <>{note}{mine?.note && <p role="status" className={s.say}>{mine.note}</p>}{problem}<Acts>{onward}{item.kind === 'text' && <Btn onClick={() => { setSent(({ [key]: _, ...rest }) => rest); setWrite(key); }}>Write another text</Btn>}</Acts></>;
    else if (drafting === key) bar = <><p role="status" className={s.say}><span className={s.spin} /> Ava is writing a reply for you to check.</p><Acts><Btn onClick={() => setWrite(key)}>Write it myself</Btn></Acts></>;
    else bar = <>{note}{problem}<Acts><Btn go onClick={() => { setErr(''); setFlash(''); setWrite(key); }}>Reply to {who}</Btn></Acts></>;
    const title = blocked ? (partner?.reply.intent === 'opt_out' ? `${name} opted out` : `Emails to ${who} are off`) : name;
    return { body: <>{crumb(menu)}<Head title={title} sub={org} />{blocked && <p className={s.gap}>{partner?.reply.intent === 'opt_out' ? `${who} asked not to get emails from you, so no more emails will go to ${who} from your account.` : `No more emails will go to ${who} from your account.`}</p>}{card}{after}{visitor && canWrite && <p className={`${s.sub} ${s.gap}`}>{HEALTH}</p>}{box}</>, bar };
  };

  if (!mode) return null;
  const view = panel(), lines: Said[] = [{ text: opening() }, ...(said.at === at ? said.lines : [])], close = () => { setDialog(null); setErr(''); };
  return <>
    <Workspace name="Inbox" agentId="ava" mode={mode} status={drafting ? 'Writing' : waiting.length ? `${waiting.length} waiting` : 'Inbox'} talking={talking} onTalk={setTalking} open={open} homes={INBOX_HOMES}
      chat={<Chat agent="Ava" lines={lines} busy={!!drafting && drafting === at} placeholder={at && canDraft && !answered ? 'Tell Ava what to change' : 'Tell Ava what to do'} onSay={say} />}
      list={<ListPane label="Messages" body={listBody} bar={newEmail(empty)} phoneBar={empty} />}
      panel={<Panel label="Work" at={`${at}|${about}`} body={view.body} bar={view.bar} />} />
    {dialog === 'who' && partner && <Who inbox={inbox} email={partner.reply.fromEmail} name={partner.reply.fromName} onClose={close} onSave={contactId => act(() => inbox.onReply(partner.reply.id, 'link_contact', { contactId }))} />}
    {dialog === 'new' && <NewEmail inbox={inbox} onClose={close} onSent={text => { close(); home(); setFlash(text); }} />}
    {dialog === 'visit' && partner && <OneField title="Plan a visit" label="Which day?" kind="date" button="Save the visit" hint="This adds a note to the contact. Nothing is sent." empty="Pick a day for the visit." onClose={close} onSave={date => (date < today() ? Promise.resolve({ ok: false, error: 'This day has passed. Pick another one.' } as Result) : act(() => inbox.onReply(partner.reply.id, 'book_visit', { date }), `Your visit is saved for ${dayWhen(`${date}T12:00:00`)}.`))} />}
    {dialog === 'note' && data && (data.kind === 'reply' || data.kind === 'site') && <OneField title="Private note" label="Your note" button="Save note" hint="Only you see this. Leave out anything about a patient." empty="Write a note first." start={data.kind === 'site' ? data.data.notes || '' : ''} mayBeEmpty={data.kind === 'site'} onClose={close} onSave={text => act(() => (data.kind === 'site' ? inbox.onSite(data.data.id, { notes: text }) : inbox.onReply(data.data.reply.id, 'add_note', { text })), 'Your note is saved.')} />}
    {dialog === 'stop' && partner && <Popup title={`Stop emails to ${first}?`} onClose={close}><p>No more emails will go to {first} from your account, and any follow-ups stop. To allow them again later, you need a written request from {first}.</p>{err && <p role="alert" className={s.err}>{err}</p>}<Acts><Btn bad busy={busy} onClick={async () => { const got = await act(() => inbox.onReply(partner.reply.id, 'stop_emails'), `Emails to ${first} are off.`); if (!got.ok) setErr(got.error); }}>Stop emails</Btn><Btn onClick={close}>Keep emails on</Btn></Acts></Popup>}
    {contact && dialog === 'allow' && <AllowAgainDialog contactId={contact.id} open onClose={() => setDialog(null)} onAllowed={() => { if (at) void read(at); void inbox.load(); }} />}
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
    if (got.ok) { void inbox.load(); onSent(got.data.testTo ? `Test mode is on. Your email went only to ${got.data.testTo}, not to ${person.name}.` : `Your email to ${person.name} is sent.`); } else setErr(`This was not sent. ${got.error}`);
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
