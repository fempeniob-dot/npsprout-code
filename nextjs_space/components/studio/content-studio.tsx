'use client';
// Content Studio. In Agents mode Revi writes from a conversation; in Manual mode the member works from the list.
// Same drafts, same checks, same approval. Nothing here posts anywhere: the member copies the text and posts it.
import { useEffect, useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { CHANNEL_META } from '@/lib/advanced/content';
import { inputProblem, sensitiveInput } from '@/lib/content-studio/safety';
import { CoachTour, emitCoachEvent, startCoachTour } from '@/components/coach-tour';
import { Acts, Btn, BtnLink, Chat, Crumb, Field, Head, ListPane, Middle, More, Panel, Popup, Text, Workspace, kit as s, type Said } from '@/components/workspace-kit/kit';
import { usePageMode } from '@/components/workspace-kit/use-mode';
import { LIMIT_LINE, POSTING, asksToPost, day, insurerNames, issuesOf, kept, kindOf, marked, needsNewOk, noteFor, placeIn, placeOf, readyDrafts, scoreIsOld, stateLine, stateNames, textVersions, waitingDrafts, type Issue, type Limit, type Posting, type Revision, type StudioItem } from './plain';
import { useStudio, type Brief, type OldPost, type Trouble } from './use-studio';

export const STUDIO = '/admin/future-roadmaps/content-studio/workspace', FACTS = '/practice-info?view=form';
type Page = 'new' | 'own' | 'library' | 'calendar' | 'voice' | 'versions' | null;
/** What the action bar is asking for on an open draft. */
type Doing = null | { what: 'edit' | 'ask' | 'reject'; text: string; version: number; clash?: boolean } | { what: 'keep'; text: string; version: number; issue: Issue };
const PATIENT = 'That looks like patient information, so I did not use it. Please leave it out and ask again.';
const OLD_PLACES: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn', gbp: 'Google profile', google_business: 'Google profile' };
const oldTitle = (post: OldPost) => { const line = post.content.trim().split('\n')[0]; return line.length > 60 ? `${line.slice(0, 58).trimEnd()}…` : line || 'Calendar post'; };
const oldPlace = (post: OldPost) => OLD_PLACES[post.platform] || post.platform;
const letters = (text: string, channel: Posting | StudioItem['channel']) => `${text.length.toLocaleString('en-US')} of ${CHANNEL_META[channel].limit.toLocaleString('en-US')} characters`;

export function ContentStudio() {
  const mode = usePageMode(), studio = useStudio();
  const { items, facts, voice, busy, writing } = studio;
  const [at, setAt] = useState<string | null>(null), [page, setPage] = useState<Page>(null);
  const [talking, setTalking] = useState(false), [open, setOpen] = useState(false);
  const [doing, setDoing] = useState<Doing>(null), [ticked, setTicked] = useState<string | null>(null), [err, setErr] = useState(''), [flash, setFlash] = useState('');
  const [used, setUsed] = useState<{ id: string; how: 'copied' | 'saved' | 'blocked' } | null>(null), [dialog, setDialog] = useState<'posted' | 'checks' | null>(null);
  const [brief, setBrief] = useState<Brief>({ topic: '', channel: 'psychology_today', count: 1, variant: 'blog' }), [limit, setLimit] = useState<Limit | null>(null);
  const [own, setOwn] = useState({ title: '', body: '' }), [copiedOwn, setCopiedOwn] = useState(false);
  const [history, setHistory] = useState<{ id: string; list: Revision[]; next: number | null; at: number } | null>(null);
  const [old, setOld] = useState<{ list: OldPost[]; next: string | null } | null>(null), [oldAt, setOldAt] = useState<string | null>(null);
  const [said, setSaid] = useState<{ where: string; lines: Said[] }>({ where: '', lines: [] });

  const manual = mode === 'standard', item = items.find(one => one.id === at) || null;
  const waiting = waitingDrafts(items), ready = readyDrafts(items), first = waiting[0] || ready[0] || null;
  const issues = item && facts ? issuesOf(item, facts) : [], now = issues[0];
  const where = `${at}|${page}|${item?.status}|${writing}`;

  const clear = () => { setDoing(null); setErr(''); setFlash(''); setDialog(null); setCopiedOwn(false); };
  const show = (id: string) => { clear(); setAt(id); setPage(null); setUsed(null); setTicked(null); setOpen(true); setTalking(false); };
  const go = (next: Page) => { clear(); setLimit(null); setPage(next); if (next !== 'versions') setAt(null); setOldAt(null); setOpen(true); setTalking(false); };
  const home = () => { clear(); setAt(null); setPage(null); setLimit(null); setOpen(false); };
  const refused = (trouble: Trouble, extra = '') => setErr(trouble.limit ? LIMIT_LINE[trouble.limit] : trouble.conflict ? 'This draft was changed in another window. I loaded the newest one, so please try again.' : `${trouble.message}${extra}`);
  // The draft on screen is gone (for example after a failed load): go back to the list instead of an empty panel.
  useEffect(() => { if (at && !studio.loading && !studio.failed && !item && !writing) home(); }, [at, item, studio.loading, studio.failed, writing]);

  const loadOld = async (cursor?: string) => { const got = await studio.oldPosts(cursor); if (got.ok) setOld(before => ({ list: cursor && before ? [...before.list, ...got.data.items] : got.data.items, next: got.data.nextCursor })); else setErr(got.message); };
  const openCalendar = () => { go('calendar'); void loadOld(); };
  const loadVersions = async (id: string, before?: number) => {
    const got = await studio.versions(id, before);
    if (!got.ok) return setErr(got.message);
    setHistory(have => { const list = before && have?.id === id ? [...have.list, ...got.data.revisions] : got.data.revisions; return { id, list, next: got.data.nextBefore, at: before && have ? have.at : textVersions(list)[1]?.version ?? list[0]?.version ?? 0 }; });
  };
  const openVersions = (id: string) => { setHistory(null); go('versions'); setAt(id); void loadVersions(id); };

  const make = async (from: Brief = brief) => {
    if (from.topic.trim().length < 3) return setErr('Say what it is about.');
    if (sensitiveInput(from.topic)) return setErr('Take out the patient details. Nothing was sent to Revi.');
    const problem = inputProblem(from.topic); if (problem) return setErr(problem);
    setErr(''); setBrief(from); setAt(null); setPage('new'); setOpen(true); setTalking(false);
    const answer = await studio.write({ ...from, topic: from.topic.trim() });
    if (answer.ok) { setBrief(have => ({ ...have, topic: '', count: 1 })); if (answer.ids.length === 1) show(answer.ids[0]); else { home(); setFlash(`${answer.ids.length} new drafts are ready.`); } }
    else if (!('stopped' in answer)) { if (answer.limit) setLimit(answer.limit); else setErr(answer.message); }
  };
  const rewrite = async (note: string) => {
    if (!item) return;
    if (note.trim().length < 3) return setErr('Say what should change.');
    if (sensitiveInput(note)) return setErr('Take out the patient details. Nothing was sent.');
    const problem = inputProblem(note); if (problem) return setErr(problem);
    setErr(''); setTicked(null);
    const answer = await studio.write(brief, { item, note: note.trim() });
    if (answer.ok) setDoing(null);
    else if (!('stopped' in answer)) { setDoing({ what: 'ask', text: note, version: item.version }); refused(answer); }
  };
  const stop = async () => { const end = await studio.stopWriting(); if (end === 'finished') { home(); setFlash('It was already finished, so it is in your drafts.'); } else if (end === 'failed') setErr('I could not stop it. Check your connection and try again.'); };

  const save = async () => {
    if (doing?.what !== 'edit' || !item) return;
    const text = doing.text.trim();
    if (!text) return setErr('The text is empty. Write something, or cancel.');
    if (text === item.body && doing.version === item.version) return clear();
    const answer = await studio.command({ id: item.id, version: doing.version }, 'edit', { body: text });
    if (answer.ok) { clear(); setTicked(null); } else if (answer.conflict) { setErr(''); setDoing({ ...doing, clash: true }); } else refused(answer, ' Your text is still here.');
  };
  const saveOwn = async () => {
    if (!own.title.trim() || !own.body.trim()) return setErr('Add a title and some text.');
    if (sensitiveInput(`${own.title}\n${own.body}`)) return setErr('Take out the patient details, then save.');
    const answer = await studio.create({ title: own.title.trim(), body: own.body.trim(), channel: brief.channel });
    if (answer.ok) { setOwn({ title: '', body: '' }); show(answer.data.item.id); } else refused(answer, ' Your text is still here.');
  };
  const act = async (action: string, extra: object = {}, then?: () => void) => { if (!item) return; setErr(''); const answer = await studio.command(item, action, extra); if (answer.ok) then?.(); else refused(answer); return answer; };
  const approve = () => { if (ticked !== `${item?.id}:${item?.version}`) return setErr('Read it and tick the box first.'); void act('approve', { attested: true }, () => { setUsed(null); emitCoachEvent('content-approved'); }); };
  const keepIt = () => { if (doing?.what !== 'keep') return; if (doing.text.trim().length < 10) return setErr('Please write at least 10 characters.'); void act('dismiss', { rule: doing.issue.rule, reason: doing.text.trim() }, () => setDoing(null)); };
  const reject = () => { if (doing?.what !== 'reject') return; if (doing.text.trim().length < 3) return setErr('Give a short reason.'); void act('reject', { reason: doing.text.trim() }, () => setDoing(null)); };
  const recheck = async () => { if (!item) return; setErr(''); const answer = await studio.check(item); if (!answer.ok) refused(answer); };
  const archive = async () => { const answer = await act('archive'); if (answer?.ok) { home(); setFlash('Archived. You can find it in All posts.'); } };
  const copy = async () => {
    if (!item) return; const answer = await act('copy'); if (!answer?.ok) return;
    try { await navigator.clipboard.writeText(answer.data.item.body); setUsed({ id: item.id, how: 'copied' }); } catch { setUsed({ id: item.id, how: 'blocked' }); }
  };
  const download = async () => {
    if (!item) return; const answer = await act('export'); if (!answer?.ok) return;
    const post = answer.data.item, url = URL.createObjectURL(new Blob([`${post.title}\n${CHANNEL_META[post.channel].label}\nApproved by ${post.approval?.by}\nYou post this yourself.\n\n${post.body}`], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `approved-post-${post.id}.txt`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setUsed({ id: post.id, how: 'saved' });
  };
  const copyMine = async () => { if (doing?.what !== 'edit') return; try { await navigator.clipboard.writeText(doing.text); setCopiedOwn(true); setErr(''); } catch { setErr('Your browser blocked copying. Select your text and copy it yourself.'); } };

  const say = (text: string) => {
    const reply = (answer: string) => setSaid(have => ({ where, lines: [...(have.where === where ? have.lines : []), { me: true, text }, { text: answer }] }));
    if (sensitiveInput(text)) return reply(PATIENT);
    const problem = inputProblem(text); if (problem) return reply(problem);
    if (asksToPost(text)) return reply('I cannot post or schedule for you. Once you approve a post, copy it and post it yourself.');
    if (!studio.enabled) return reply('I cannot write right now. You can still write your own.');
    if (item && !item.archived && item.status === 'needs_review' && !page) {
      if (now?.fix === 'wait') return reply('The writing is still being checked. Tell me again in a minute.');
      if (doing?.what === 'edit') return reply('You are editing the text. Save it or cancel first.');
      void rewrite(text); return;
    }
    if (item && !page && item.status === 'ready_to_post') return reply('This one is approved. Choose Edit the text under More to change it. Then you approve it again.');
    if (text.length < 3) return reply('Tell me a little more.');
    const channel = placeIn(text) || 'facebook'; void make({ topic: text, channel, count: 1, variant: 'profile' });
  };
  const opening = (): Said[] => {
    const one = (text: string) => [{ text }];
    if (writing === 'draft') return [{ me: true, text: brief.topic }, { text: 'I am writing it now. I will tell you when it is ready.' }];
    if (writing) return one('I am rewriting it from your note.');
    if (page === 'new') return one(limit === 'full' ? 'I can write again once a few drafts are approved, rejected or archived.' : limit === 'limit' ? 'I have reached my limit for this hour. You can still write your own.' : limit === 'off' || !studio.enabled ? 'I cannot write right now. You can still write your own.' : 'Tell me the topic here, or fill in the form.');
    if (item && !page) {
      if (item.archived) return one('This one is archived. You can bring it back.');
      if (item.status === 'ready_to_post') return one('This one is approved. You can post it now.');
      if (item.status === 'posted') return one('I saved that you posted it.');
      if (item.status === 'rejected') return one('I will not use this draft. Shall I try a different topic?');
      if (now?.fix === 'wait') return one('The writing is being checked now.');
      if (now?.fix === 'facts') return one('I need your practice facts before you can approve this.');
      if (now?.fix === 'fill') return one('I left a gap for a fact I do not know.');
      if (now) return one(`Your draft is written. ${issues.length === 1 ? 'There is one thing' : `There are ${issues.length} things`} to check before you can approve it.`);
      return one(needsNewOk(item) ? 'Your practice facts changed, so I need your OK on this again.' : 'It is ready. Read it, then approve it or tell me what to change.');
    }
    return one(waiting.length ? `${waiting.length === 1 ? 'One draft needs' : `${waiting.length} drafts need`} you.` : 'What would you like to write about?');
  };

  const talk = manual ? undefined : () => setTalking(true), newPage: Page = manual ? 'own' : 'new';
  const pages = <More about="Content Studio" items={[{ label: 'All posts', onClick: () => go('library') }, { label: 'Older calendar posts', onClick: openCalendar }, { label: 'Voice and practice facts', onClick: () => go('voice') }, { label: 'Show me around', onClick: () => startCoachTour('content-studio-live') }, { label: 'Use the older layout', href: `${STUDIO}?view=older` }]} />;
  const row = (one: StudioItem, current = false) => { const line = stateLine(one, facts); return <li key={one.id}><button type="button" className={s.row} aria-current={current || undefined} onClick={() => show(one.id)}><b>{one.title}</b><span className={line.need ? s.need : undefined}>{line.text}</span></button></li>; };
  const groups = ([['Waiting for you', waiting], ['Ready to post', ready]] as const).filter(group => group[1].length);
  const listBody = <>
    <div className={s.lh}><h1 tabIndex={-1}>Content Studio</h1>{pages}</div>
    {flash && !page && !at && <p role="status" className={`${s.sub} ${s.pad}`}>{flash}</p>}
    {groups.length ? groups.map(([name, list]) => <section key={name} className={s.grp}><h2>{name}</h2><ul className={s.rows}>{list.map(one => row(one, manual && at === one.id))}</ul></section>)
      : <p className={`${s.sub} ${s.grp} ${s.pad}`}>{studio.loading ? 'Loading your drafts…' : 'No drafts yet.'}</p>}
    {studio.failed && <p role="alert" className={`${s.err} ${s.pad}`}>{studio.failed}</p>}
  </>;
  const newDraft = (primary = false) => <Btn go={primary} onClick={() => go(newPage)}>New draft</Btn>;

  /** The question or field an action opened, above the two buttons that finish it. */
  const wait = busy || !!writing;
  const empty = !item && !page && !first && !studio.loading && !studio.failed;
  const panel = (): { body: ReactNode; bar?: ReactNode } => {
    const crumb = (menu?: ReactNode, back = 'Drafts', to = home, always = !manual) => <Crumb agent="Revi" back={back} onBack={to} always={always} talk={talk}>{menu}</Crumb>;
    const middle = (title: string, sub: string, bar: ReactNode, top: ReactNode = crumb()) => ({ body: <>{top}<Middle title={title} sub={sub} /></>, bar: <Acts center>{bar}</Acts> });
    const problem = err && <p role="alert" className={`${s.say} ${s.err}`}>{err}</p>;
    if (writing) {
      const again = writing === 'rewrite', blog = again ? !!item && kindOf(item) === 'blog post' : brief.channel === 'psychology_today' && brief.variant === 'blog';
      return { body: <>{crumb()}<Head title={again ? 'Revi is rewriting it' : brief.count > 1 ? `Revi is writing ${brief.count} drafts` : 'Revi is writing your draft'} sub={again ? 'The earlier version stays saved.' : 'Stopping now saves nothing.'} />
        <ul className={`${s.steps} ${s.card}`}>{['Read your practice facts', ...(blog ? ['Look for trusted sources'] : []), 'Write', 'Check the facts and the writing'].map((step, i) => <li key={step} data-now={i === 0 ? true : undefined}>{i === 0 ? <span className={s.spin} /> : <span className={s.dot} />}{step}</li>)}</ul>
        <p className={`${s.sub} ${s.gap}`}>{blog ? 'A blog post can take a few minutes.' : 'This can take a minute.'}</p></>, bar: <>{problem}<Acts><Btn onClick={stop}>Stop</Btn></Acts></> };
    }
    if (page === 'new') {
      const shut: Limit | null = limit || (studio.enabled ? null : 'off');
      if (shut === 'full') return middle('Make room for new drafts', LIMIT_LINE.full, <Btn go onClick={home}>Go to my drafts</Btn>);
      if (shut) return middle(shut === 'off' ? 'Revi cannot write right now' : 'Revi can write again in an hour', shut === 'off' ? 'You can still write a draft yourself. The same checks run on it.' : 'You asked for 10 drafts or rewrites in the last hour, which is the limit. You can still write one yourself.', <Btn go onClick={() => go('own')}>Write it myself</Btn>);
      const set = (part: Partial<Brief>) => { setErr(''); setBrief({ ...brief, ...part }); };
      return { body: <>{crumb()}<Head title="New draft" /><div className={s.card}>
        <Field id="cs-topic" label="What is it about?" hint="Leave out anything about a patient." error={err}><textarea id="cs-topic" className={s.in} maxLength={1000} aria-invalid={!!err} value={brief.topic} onChange={event => set({ topic: event.target.value })} /></Field>
        <div className={`${s.two} ${s.gap}`}><PlacePick value={brief.channel} onChange={channel => set({ channel })} />
          <Field id="cs-count" label="How many drafts?"><select id="cs-count" className={s.in} value={brief.count} onChange={event => set({ count: Number(event.target.value) })}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n === 1 ? '1 draft' : `${n} drafts`}</option>)}</select></Field></div>
        {brief.channel === 'psychology_today' && <div className={s.gap}><Field id="cs-kind" label="What kind?"><select id="cs-kind" className={s.in} value={brief.variant} onChange={event => set({ variant: event.target.value as Brief['variant'] })}><option value="profile">Directory profile, 150 to 220 words</option><option value="blog">Blog post, 700 to 1,100 words</option></select></Field></div>}
      </div></>, bar: <Acts><Btn go busy={wait} onClick={() => make()}>{brief.count > 1 ? `Write ${brief.count} drafts` : 'Write my draft'}</Btn><Btn onClick={() => go('own')}>Write it myself</Btn></Acts> };
    }
    if (page === 'own') return { body: <>{crumb()}<Head title="Write it yourself" /><div className={s.card}>
      <PlacePick value={brief.channel} onChange={channel => setBrief({ ...brief, channel })} />
      <div className={s.gap}><Field id="cs-title" label="Title, only you see it"><input id="cs-title" className={s.in} maxLength={180} value={own.title} onChange={event => { setErr(''); setOwn({ ...own, title: event.target.value }); }} /></Field></div>
      <div className={s.gap}><Field id="cs-own" label="Text" error={err} hint={`Leave out anything about a patient. ${letters(own.body, brief.channel)}`}><textarea id="cs-own" className={s.in} rows={5} maxLength={20000} value={own.body} onChange={event => { setErr(''); setOwn({ ...own, body: event.target.value }); }} /></Field></div>
    </div></>, bar: <Acts><Btn go busy={wait} onClick={saveOwn}>Save for review</Btn><Btn onClick={() => go('new')}>Ask Revi to write it</Btn></Acts> };
    if (page === 'library') return { body: <>{crumb()}<Head title="All posts" sub={items.length ? undefined : 'No drafts yet.'} />{!!items.length && <ul className={`${s.rows} ${s.gap}`}>{items.map(one => row(one))}</ul>}{studio.more && <Text onClick={studio.loadMore}>Load more</Text>}</>, bar: <Acts>{newDraft(true)}</Acts> };
    if (page === 'calendar') {
      const post = old?.list.find(one => one.id === oldAt);
      if (post) return { body: <>{crumb(null, 'Older calendar posts', () => { setOldAt(null); setErr(''); }, true)}<Head title={oldTitle(post)} sub={oldPlace(post)} /><article className={`${s.card} ${s.read}`}>{post.content}</article></>,
        bar: <>{problem}{OLD_PLACES[post.platform] ? <Acts><Btn go busy={wait} onClick={async () => { setErr(''); const answer = await studio.copyOld(post.id); if (answer.ok) show(answer.data.item.id); else refused(answer); }}>Copy into my drafts</Btn></Acts> : <p className={s.say}>Content Studio does not write for {oldPlace(post)} yet, so this one stays in your calendar.</p>}</> };
      return { body: <>{crumb()}<Head title="Older calendar posts" sub="Copy one to use it again. The original stays here." />{old?.list.length ? <ul className={`${s.rows} ${s.gap}`}>{old.list.map(one => <li key={one.id}><button type="button" className={s.row} onClick={() => { setErr(''); setOldAt(one.id); }}><b>{oldTitle(one)}</b><span>{oldPlace(one)}</span></button></li>)}</ul> : <p className={`${s.sub} ${s.gap}`}>{err ? '' : old ? 'Your older calendar has no posts.' : 'Loading…'}</p>}{old?.next && <Text onClick={() => loadOld(old.next!)}>Load more</Text>}</>,
        bar: <>{problem}<Acts>{err ? <Btn go onClick={() => { setErr(''); void loadOld(); }}>Try again</Btn> : <BtnLink href="/content-calendar">Open the calendar</BtnLink>}</Acts></> };
    }
    if (page === 'voice') {
      const set = (part: object) => { setErr(''); setFlash(''); studio.setVoice({ ...voice, ...part }); }, missing = !facts?.practiceName || !facts.clinicianName || !facts.credentials.length || !facts.licenseStates.length;
      const fact = (name: string, value?: string, must = false) => <div><dt>{name}</dt><dd className={must && !value ? s.err : undefined}>{value || 'Not added yet'}</dd></div>;
      return { body: <>{crumb()}<Head title="Voice and practice facts" sub="Revi uses these in every draft." /><div className={s.card}>
        <Field id="cs-tone" label="How should it sound?"><select id="cs-tone" className={s.in} value={voice.tone} onChange={event => set({ tone: event.target.value })}>{['warm', 'calm', 'professional', 'approachable', 'clinical'].map(tone => <option key={tone} value={tone}>{tone[0].toUpperCase() + tone.slice(1)}</option>)}</select></Field>
        <div className={s.gap}><Field id="cs-audience" label="Who is it for?"><input id="cs-audience" className={s.in} maxLength={300} value={voice.audience} onChange={event => set({ audience: event.target.value })} /></Field></div>
        <div className={s.gap}><Field id="cs-avoid" label="Words to avoid"><input id="cs-avoid" className={s.in} maxLength={500} value={voice.avoidWords} onChange={event => set({ avoidWords: event.target.value })} /></Field></div></div>
        <dl className={`${s.facts} ${s.card}`}>{fact('Practice', facts?.practiceName, true)}{fact('Clinician', facts ? [facts.clinicianName, ...facts.credentials].filter(Boolean).join(', ') : '', true)}{fact('Licensed in', stateNames(facts), true)}{fact('Insurance', insurerNames(facts))}</dl></>,
        bar: <>{problem}{flash && <p role="status" className={s.say}>{flash}</p>}<Acts><Btn go={!missing} busy={wait} onClick={async () => { if (voice.audience.trim().length < 3) return setErr('Say who it is for.'); setErr(''); const answer = await studio.saveVoice(voice); if (answer.ok) setFlash('Saved.'); else refused(answer); }}>Save my voice</Btn><BtnLink go={missing} href={FACTS}>{missing ? 'Add practice facts' : 'Change practice facts'}</BtnLink></Acts></> };
    }
    if (page === 'versions' && item) {
      const list = history?.id === item.id ? textVersions(history.list) : [], shown = list.find(one => one.version === history?.at) || list[0], back = () => show(item.id);
      const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
      return { body: <>{crumb(null, 'Back to the draft', back, true)}<Head title="Earlier versions" sub={item.title} />{shown ? <><div className={s.gap}><Field id="cs-version" label="Version" hint={shown.version === 1 ? 'The first draft.' : 'The text was changed here.'}><select id="cs-version" className={s.in} value={shown.version} onChange={event => setHistory({ ...history!, at: Number(event.target.value) })}>{list.map((one, i) => <option key={one.version} value={one.version}>{when(one.createdAt)}{i === 0 ? ', now' : ''}</option>)}</select></Field></div><article className={`${s.card} ${s.read}`}>{shown.payload.body}</article>{history?.next && <Text onClick={() => loadVersions(item.id, history.next!)}>Load older versions</Text>}</> : !err && <p className={`${s.sub} ${s.gap}`}>Loading…</p>}</>,
        bar: <>{problem || (shown && <p className={s.say}>{shown === list[0] ? 'This is the text you have now.' : 'This is an older version. You can read it, but not change it.'}</p>)}<Acts><Btn go onClick={back}>Back to the draft</Btn></Acts></> };
    }
    if (!item) {
      const none = manual ? null : <Crumb agent="Revi">{pages}</Crumb>;
      if (studio.loading) return { body: <Middle title="Opening your drafts" sub="One moment." /> };
      if (studio.failed && !items.length) return middle('Your drafts did not load', studio.failed, <Btn go onClick={() => void studio.load(true)}>Try again</Btn>, none);
      if (!first) return middle('Write your first post', manual ? 'The checks run on every draft. You approve it and post it yourself.' : 'Revi drafts it from your practice facts. You approve it and post it yourself.', newDraft(true), none);
      if (manual) return { body: <Middle title={waiting.length ? `${waiting.length === 1 ? '1 draft needs' : `${waiting.length} drafts need`} you` : 'Nothing needs your OK'} sub={waiting.length ? 'Choose a draft, or open the first one.' : 'Your approved posts are ready to post.'} />, bar: <Acts center><Btn go onClick={() => show(first.id)}>{waiting.length ? 'Open the first draft' : 'Open the approved post'}</Btn></Acts> };
      return { body: listBody, bar: <Acts><Btn go onClick={() => show(first.id)}>{waiting.length ? 'Open the first draft' : 'Open the approved post'}</Btn>{newDraft()}</Acts> };
    }
    return draft(item, crumb, problem);
  };

  const draft = (item: StudioItem, crumb: (menu?: ReactNode) => ReactNode, problem: ReactNode): { body: ReactNode; bar: ReactNode } => {
    const review = item.status === 'needs_review' && !item.archived, live = !item.archived, checking = now?.fix === 'wait', next = [...waiting, ...ready].find(one => one.id !== item.id);
    const edit = () => { setErr(''); setDoing({ what: 'edit', text: item.body, version: item.version }); }, askRevi = () => { setErr(''); setDoing({ what: 'ask', text: noteFor(issues), version: item.version }); };
    if (doing?.what === 'edit') return { body: <>{crumb()}<Head title="Edit the text" sub={item.title} /><div className={s.gap}><Field id="cs-edit" label="Text" error={err} hint={<>Leave out anything about a patient. {letters(doing.text, item.channel)}{item.status === 'ready_to_post' ? '. Saving a change means you approve it again.' : Object.keys(item.dismissed).length ? '. Saving a change clears the reasons you saved.' : ''}</>}><textarea id="cs-edit" autoFocus className={s.in} rows={9} maxLength={20000} value={doing.text} onChange={event => { setErr(''); setDoing({ ...doing, text: event.target.value }); }} /></Field></div></>,
      bar: doing.clash ? <><p role="alert" className={s.say}><b className={s.err}>This draft was changed in another window.</b> Copy your text first, then load the newest one.</p>{copiedOwn && <p role="status" className={s.say}>Copied.</p>}<Acts>{copiedOwn ? <><Btn go onClick={clear}>Load the newest draft</Btn><Btn onClick={copyMine}>Copy again</Btn></> : <><Btn go onClick={copyMine}>Copy my text</Btn><Btn onClick={clear}>Load the newest draft</Btn></>}</Acts></>
        : <Acts><Btn go busy={wait} onClick={save}>Save changes</Btn><Btn disabled={wait} onClick={clear}>Cancel</Btn></Acts> };

    const menu = <More items={[live && ['needs_review', 'ready_to_post'].includes(item.status) && !checking && { label: 'Edit the text', onClick: edit }, review && !checking && studio.enabled && { label: 'Ask Revi for changes', onClick: askRevi }, live && { label: 'All checks', onClick: () => setDialog('checks') }, item.version > 1 && { label: 'Earlier versions', onClick: () => openVersions(item.id) }, review && !checking && { label: 'Reject', onClick: () => { setErr(''); setDoing({ what: 'reject', text: '', version: item.version }); } }, live && { label: 'Archive', onClick: archive }]} />;
    const onward = next ? <Btn go onClick={() => show(next.id)}>Next draft</Btn> : <Btn go onClick={home}>Back to drafts</Btn>;
    const type = (text: string) => { setErr(''); if (doing) setDoing({ ...doing, text }); };
    const place = CHANNEL_META[item.channel].label, tick = `${item.id}:${item.version}`, was = used?.id === item.id ? used.how : null;
    let bar: ReactNode;
    if (doing?.what === 'ask') bar = <><Field id="cs-note" label="What should Revi change?" error={err}><textarea id="cs-note" autoFocus className={s.in} rows={3} maxLength={1000} value={doing.text} onChange={event => type(event.target.value)} /></Field><div className={s.gap}><Acts><Btn go busy={wait} onClick={() => rewrite(doing.text)}>Send to Revi</Btn><Btn onClick={clear}>Cancel</Btn></Acts></div></>;
    else if (doing?.what === 'reject') bar = <><Field id="cs-why" label="Why are you rejecting it?" hint="A rejected draft can never be posted." error={err}><input id="cs-why" autoFocus className={s.in} maxLength={1000} value={doing.text} onChange={event => type(event.target.value)} /></Field><div className={s.gap}><Acts><Btn bad busy={wait} onClick={reject}>Reject this draft</Btn><Btn onClick={clear}>Cancel</Btn></Acts></div></>;
    else if (doing?.what === 'keep') bar = <><Field id="cs-keep" label={`Why should ${doing.issue.keep} stay?`} hint="Write at least 10 characters. Your reason is saved with the draft." error={err}><input id="cs-keep" autoFocus className={s.in} maxLength={1000} value={doing.text} onChange={event => type(event.target.value)} /></Field><div className={s.gap}><Acts><Btn go busy={wait} onClick={keepIt}>Save my reason</Btn><Btn onClick={clear}>Cancel</Btn></Acts></div></>;
    else if (item.archived) bar = <><p className={s.say}>This draft is archived. It needs your OK again if you bring it back.</p>{problem}<Acts><Btn go busy={wait} onClick={() => act('restore')}>Bring it back</Btn></Acts></>;
    else if (item.status === 'rejected') bar = <><p role="status" className={s.say}><b>Rejected.</b> {item.rejectReason}</p>{problem}<Acts>{onward}</Acts></>;
    else if (item.status === 'posted') bar = <><p role="status" className={s.say}>You said you posted this {day(item.postedAt)}. NP Sprout has not checked it.</p>{problem}<Acts>{onward}</Acts></>;
    else if (item.status === 'ready_to_post') bar = <>{was && <p role="status" className={s.say}>{was === 'blocked' ? <><b>Your browser blocked copying.</b> Select the text above and copy it, then post it.</> : <><b>{was === 'copied' ? 'Copied.' : 'Downloaded.'}</b> Post it on {item.channel === 'gbp' ? 'your Google profile' : place}, then come back here.</>}</p>}{problem}
      <Acts>{was ? <><Btn go onClick={() => { setErr(''); setDialog('posted'); }}>I posted it myself</Btn><Btn busy={wait} onClick={copy}>Copy again</Btn></> : <><Btn go busy={wait} onClick={copy}>Copy the text</Btn><Btn busy={wait} onClick={download}>Download</Btn></>}</Acts></>;
    else if (now?.fix === 'wait') bar = <><p role="status" className={s.say}><span className={s.spin} /> The writing is being checked. This page updates by itself.</p><Acts>{next ? <Btn onClick={() => show(next.id)}>Open another draft</Btn> : <Btn onClick={home}>Back to drafts</Btn>}</Acts></>;
    else if (now) {
      const keep = now.keep && <Btn onClick={() => { setErr(''); setDoing({ what: 'keep', text: '', version: item.version, issue: now }); }}>Keep it</Btn>, canAsk = !!now.note && studio.enabled;
      bar = <><span className={s.step}>{issues.length > 1 ? `${issues.length} things to check. First:` : 'Last thing to check:'}</span><p className={s.say}><b>{now.title}</b> {now.detail}</p>{problem}<Acts>
        {now.fix === 'facts' ? <BtnLink go href={FACTS}>Add practice facts</BtnLink> : now.fix === 'fill' ? <Btn go onClick={edit}>Fill it in</Btn> : now.fix === 'check' ? <>{studio.enabled && <Btn go busy={wait} onClick={recheck}>Check it again</Btn>}{keep}</>
          : manual || !canAsk ? <><Btn go onClick={edit}>Edit the text</Btn>{keep || (canAsk && <Btn onClick={askRevi}>Ask Revi to fix it</Btn>)}</> : <><Btn go onClick={askRevi}>Ask Revi to fix it</Btn>{keep || <Btn onClick={edit}>Edit it myself</Btn>}</>}</Acts></>;
    } else bar = <><label className={s.att}><input type="checkbox" checked={ticked === tick} onChange={event => { setErr(''); setTicked(event.target.checked ? tick : null); }} /><span>I read this {kindOf(item)}. It is accurate, within my scope of practice and has no patient information.</span></label>{problem}
      <Acts><Btn go={ticked === tick} wait={ticked !== tick} busy={wait} onClick={approve}>Approve</Btn>{studio.enabled ? <Btn onClick={askRevi}>Ask for changes</Btn> : <Btn onClick={edit}>Edit the text</Btn>}</Acts></>;

    const split = review ? marked(item.body, now?.mark) : null, reasons = review && !issues.length && facts ? kept(item, facts) : [], notes = item.engine?.postingNotes || [];
    return { body: <>{crumb(menu)}<Head title={item.title} sub={`${placeOf(item)}${item.status === 'ready_to_post' && item.approval ? `, approved by ${item.approval.by}, ${day(item.approval.at)}` : ''}`} />
      {review && needsNewOk(item) && <p className={`${s.sub} ${s.gap}`}>Your practice facts changed after you approved this. Please check it again.</p>}
      <article className={`${s.card} ${s.read}`}>{split ? <>{split[0]}<mark className={now?.must ? s.mark : s.markSoft}>{split[1]}</mark>{split[2]}</> : item.body}</article>
      {!!reasons.length && <p className={`${s.sub} ${s.gap}`}>{reasons.map(one => `You kept ${one.keep || 'this part'}: “${one.reason}”`).join(' ')}</p>}
      {!!notes.length && ['ready_to_post', 'posted'].includes(item.status) && <details className={`${s.fold} ${s.gap}`}><summary>{kindOf(item) === 'profile' ? 'Also fill in on Psychology Today' : 'Notes for when you post it'}<ChevronDown aria-hidden size={20} /></summary><ul>{notes.map(note => <li key={note}>{note}</li>)}</ul></details>}
    </>, bar };
  };

  const checks = () => {
    if (!item || !facts) return null;
    const list = issues, reasons = item.status === 'needs_review' ? kept(item, facts) : [], score = item.engine?.score, canCheck = item.status === 'needs_review' && now?.fix !== 'wait' && studio.enabled && (!item.engine || scoreIsOld(item) || ['failed', 'reviewing'].includes(item.engine.status));
    return <Popup title="All checks" onClose={() => setDialog(null)}>
      {list.length || reasons.length ? <ul className={s.plain}>{list.map(issue => <li key={issue.rule}><b>{issue.short}</b>{issue.fix === 'wait' ? 'It updates by itself' : issue.must ? 'Must be fixed' : 'Fix it, or keep it with a reason'}</li>)}{reasons.map(one => <li key={one.rule}><b>{one.short}</b>You kept it: {one.reason}</li>)}</ul> : <p className={s.say}><Check aria-hidden size={18} /> No problems found.</p>}
      {score !== undefined && <p>Writing score: {score} of 100. The aim is 90.{scoreIsOld(item) ? ' It is from before your last change.' : ''}</p>}
      <p className={s.sub}>These checks help your review. They do not prove a post follows every rule.</p>
      <Acts>{canCheck && <Btn busy={wait} onClick={() => { setDialog(null); void recheck(); }}>Check the writing</Btn>}<Btn onClick={() => setDialog(null)}>Close</Btn></Acts>
    </Popup>;
  };

  if (!mode) return null;
  const shown = panel(), lines = [...opening(), ...(said.where === where ? said.lines : [])];
  return <>
    <Workspace name="Content Studio" agentId="revi" mode={mode} coach="cs-live-workspace" status={writing ? 'Writing' : waiting.length ? `${waiting.length} ${waiting.length === 1 ? 'draft' : 'drafts'} to check` : 'Ready'} talking={talking} onTalk={setTalking} open={open}
      homes={{ agents: `${STUDIO}?view=agents`, standard: `${STUDIO}?view=manual` }} back={{ href: '/admin/future-roadmaps/content-studio', label: 'Back to Admin Hub' }}
      chat={<Chat agent="Revi" lines={lines} busy={!!writing} placeholder={item && !page && item.status === 'needs_review' ? 'Tell Revi what to change' : 'Ask Revi for a post'} onSay={say} />}
      list={<ListPane label="Your drafts" body={listBody} bar={newDraft(empty)} phoneBar={empty} />}
      panel={<Panel label="Work" at={`${at}|${page}|${oldAt}|${!!writing}|${doing?.what === 'edit'}|${limit}`} body={shown.body} bar={shown.bar} />} />
    {dialog === 'posted' && <Popup title="Did you post this yourself?" onClose={() => setDialog(null)}><p>We only save that you said so. NP Sprout does not post it and cannot check it.</p>{err && <p role="alert" className={s.err}>{err}</p>}<Acts><Btn go busy={wait} onClick={() => act('mark_posted', { attested: true }, () => setDialog(null))}>I posted it myself</Btn><Btn onClick={() => setDialog(null)}>Not yet</Btn></Acts></Popup>}
    {dialog === 'checks' && checks()}
    <CoachTour tourId="content-studio-live" />
  </>;
}

function PlacePick({ value, onChange }: { value: Posting; onChange: (value: Posting) => void }) {
  return <Field id="cs-place" label="Where will you post it?"><select id="cs-place" className={s.in} value={value} onChange={event => onChange(event.target.value as Posting)}>{POSTING.map(place => <option key={place} value={place}>{CHANNEL_META[place].label}</option>)}</select></Field>;
}
