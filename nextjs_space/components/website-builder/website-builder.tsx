'use client';
// The one website builder. Webster writes, the member points and decides, and nothing goes live without a yes.
// What Webster is doing comes from the saved jobs, so closing this page and coming back shows the same thing.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, Image as ImageIcon, Loader2, PenLine } from 'lucide-react';
import type { BuilderChat } from '@/components/ai-team/agent-chat';
import AgentChatDeck from '@/components/ai-team/agent-chat-deck';
import { LINK, PILL, PILL_QUIET } from '@/components/ai-team/change-card';
import { OPEN_AGENT } from '@/components/ai-team/finished-notice';
import { useAiTeam } from '@/components/ai-team/primitives';
import { TEAM_CHANGED, teamChanged } from '@/components/ai-team/team-api';
import { act as jobAct, useJobs, useWatching } from '@/components/ai-team/use-jobs';
import { CutOffCard } from '@/components/ai-team/waiting-card';
import { useBuilderFocus } from '@/components/dashboard-shell';
import { getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { focusOf, isChanging, nextView, outcomeOf, outlined, stripOf, workOf } from '@/lib/ai-team/builder-state';
import { BUILDER, FIRST, MOVE, PHOTO, SCREEN_SIZE, VERSIONS } from '@/lib/ai-team/builder-words';
import { isActive, type JobView } from '@/lib/ai-team/jobs';
import type { WorkspaceSite } from '@/lib/ai-team/workspace-site';
import BuilderFrame, { useSideBySide } from './builder-frame';
import { Card, DoneCard, DrawHint, FailedCard, FoundCard, isFirstTime, PartList, PublishCard, VersionsCard, WorkingNote, WrongCard } from './builder-cards';
import { FirstDraftCard, LiveCard } from './first-cards';
import { AddingCard, ExampleCard, NotAddedCard, PhotoDoneCard, RefusedCard, UseCard, WhereCard } from './picture-cards';
import { isPictureJob, usePhoto, type Spot, type Use } from './use-photo';
import { useDroppedPhoto } from './use-dropped-photo';
import { ChooseCard, MakingCard, useVersions } from './versions';
import LiveFrame from './move/live-frame';
import { CannotMoveCard, MovedCard, MovingCard, NotMovedCard, OfferCard } from './move/move-cards';
import { GoneCard, NoSitePlaceholder, StartNewBox } from './move/start-new';
import { START_NEW } from './move/start-new-words';
import { useMove } from './move/use-move';
import { useStartNew } from './move/use-start-new';
import StartScreen from '@/components/website-start/start-screen';
import SitePreview from './site-preview';

type Id = AiAgent['id'];

export default function WebsiteBuilder({ userId, firstName }: { userId: string; firstName: string }) {
  const router = useRouter(), wide = useSideBySide(), { setBare } = useBuilderFocus();
  const [site, setSite] = useState<WorkspaceSite | null>(null), [error, setError] = useState(''), [pageId, setPageId] = useState('');
  const [view, act] = useReducer(nextView, { name: 'idle' });
  const [selected, setSelected] = useState<Id>('webster'), [draft, setDraft] = useState<{ agent: Id; text: string } | null>(null);
  const [ended, setEnded] = useState<JobView>(), [notice, setNotice] = useState(''), [stopping, setStopping] = useState(false);
  const [command, setCommand] = useState<BuilderChat['command']>(null);
  const [showNow, setShowNow] = useState(false), [olderPage, setOlderPage] = useState(''), [wantsLive, setWantsLive] = useState(false);
  const [looked, setLooked] = useState(false), [asPhone, setAsPhone] = useState(false);
  const latest = useRef<WorkspaceSite | null>(null), dismissed = useRef(''), aimedAt = useRef<{ ref: string; label: string; revision: number } | null>(null);
  const { refresh, statusOf } = useAiTeam(true, 8000), jobs = useJobs();
  const read = useCallback(async (signal?: AbortSignal): Promise<WorkspaceSite | null> => {
    if (document.visibilityState === 'hidden') return latest.current;
    const old = latest.current?.state === 'ready' ? latest.current : null;
    try {
      const query = new URLSearchParams(pageId ? { pageId } : {});
      if (old && (!pageId || pageId === old.pageId)) { query.set('pageId', old.pageId); query.set('since', `${old.stamp}:${old.pageId}`); }
      const response = await fetch(`/api/website-workspace?${query}`, { cache: 'no-store', signal }), data = await response.json();
      if (signal?.aborted) return null;
      if (response.status === 409 && old) return latest.current;
      if (!response.ok) throw new Error(data.error);
      setError('');
      if (!data.unchanged) { latest.current = data; setSite(data); }
      return latest.current;
    } catch (cause) {
      if (signal?.aborted) return null;
      // Never leave a private draft on screen after access is lost, or show an old page as the current one.
      latest.current = null; setSite(null); setError((cause instanceof Error && cause.message) || BUILDER.notLoaded);
      return null;
    }
  }, [pageId]);
  const startNew = useStartNew(read);
  const older = startNew.held ?? (site?.state === 'older' ? site : null);
  const ready = !startNew.held && site?.state === 'ready' ? site : null;
  const gone = startNew.step.name === 'gone';
  const moved = ready?.moved, compare = !!moved?.olderLive, live = !!ready?.live || compare;
  const work = workOf(jobs, ended), changing = !!work.running && isChanging(work.running), versionsRunning = work.running?.task === 'versions';
  useWatching('webster', wide || selected === 'webster');
  const photo = usePhoto(ready?.websiteId, jobs), picker = useRef<HTMLInputElement>(null), others = useVersions(ready, jobs);
  useEffect(() => { setBare(true); return () => setBare(false); }, [setBare]);

  useEffect(() => {
    const controller = new AbortController(), run = () => { void read(controller.signal); void refresh(); };
    run();
    const timer = window.setInterval(() => void read(controller.signal), 6000);
    window.addEventListener(TEAM_CHANGED, run); document.addEventListener('visibilitychange', run);
    return () => { controller.abort(); window.clearInterval(timer); window.removeEventListener(TEAM_CHANGED, run); document.removeEventListener('visibilitychange', run); };
  }, [read, refresh]);
  const move = useMove(useCallback(async () => { await read(); }, [read]));
  const retryMove = async () => { await read(); const now = latest.current; if (now?.state === 'older' && now.move.can) void move.start(now); };
  useEffect(() => { if (!compare) setShowNow(false); }, [compare]);
  // Another page or a newer draft: a circled part may not be the same part any more.
  useEffect(() => { act({ type: 'moved' }); }, [ready?.pageId, ready?.revision]);

  const open = useCallback((id: Id, text?: string) => { setSelected(id); if (text) setDraft({ agent: id, text: text.slice(0, 2000) }); }, []);
  useEffect(() => {
    // A task handed over from another screen lands in the box, never sent by itself.
    const query = new URLSearchParams(window.location.search), asked = query.get('ask'), agent = query.get('agent');
    if (asked) open('webster', asked);
    else if (agent && getAiAgent(agent as Id).available) open(getAiAgent(agent as Id).id);
    // "Put it live" from the settings page: the member still says yes to the list here.
    if (query.get('live')) setWantsLive(true);
    if (asked || agent || query.get('live')) window.history.replaceState(null, '', window.location.pathname);
    const fromNotice = (event: Event) => { event.preventDefault(); open((event as CustomEvent<{ agentId: Id }>).detail.agentId); };
    const fromApp = (event: Event) => { const detail = (event as CustomEvent).detail || {}, agent = getAiAgent(detail.agent); if (agent.available) open(agent.id, typeof detail.draft === 'string' ? detail.draft : undefined); };
    window.addEventListener(OPEN_AGENT, fromNotice); window.addEventListener('np:open-ai-team', fromApp);
    return () => { window.removeEventListener(OPEN_AGENT, fromNotice); window.removeEventListener('np:open-ai-team', fromApp); };
  }, [open]);
  useEffect(() => {
    if (view.name !== 'draw') return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') act({ type: 'close' }); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [view.name]);

  useEffect(() => { if (wantsLive && ready) { setWantsLive(false); if (!ready.live || ready.changes.length) act({ type: 'publish' }); } }, [wantsLive, !!ready]);

  const tell = (type: NonNullable<BuilderChat['command']>['type'], text?: string) => setCommand(old => ({ id: (old?.id || 0) + 1, type, text }));
  // The list drops a job once it was seen. Its card stays until the member moves on.
  const fresh = jobs.filter(job => job.agentId === 'webster' && !isActive(job)).at(-1), redone = !!ended && jobs.some(job => job.id === ended.id && isActive(job));
  useEffect(() => { setStopping(false); if (work.running) { dismissed.current = ''; setEnded(undefined); setNotice(''); others.setUsed(null); } }, [work.running?.id]);
  useEffect(() => { if (redone) setEnded(undefined); }, [redone]);
  useEffect(() => {
    if (!fresh || work.running || fresh.id === dismissed.current) return;
    setEnded(fresh); setNotice('');
    // A request made with a button has no words of the member's to give back.
    if (fresh.state === 'failed' && !fresh.task) tell('words', fresh.words);
    const parts = fresh.reply?.change?.parts, at = parts?.find(item => item.pageId), here = latest.current?.state === 'ready' ? latest.current.pageId : '';
    if (at?.pageId && !parts?.some(item => item.pageId === here)) setPageId(at.pageId);
  }, [fresh?.id, fresh?.state, work.running?.id]);

  const dismiss = () => { dismissed.current = ended?.id || dismissed.current; setEnded(undefined); others.setUsed(null); };
  const go = (event: Parameters<typeof act>[0]) => { setNotice(''); setSelected('webster'); act(event); };
  /** The request is only begun: the member finishes it and sends it. */
  const add = (part: keyof typeof FIRST.add) => { go({ type: 'close' }); open('webster', FIRST.add[part]); tell('focus'); };
  // The box has the words by now, so the same ones can be put there again later.
  useEffect(() => { if (draft?.agent === 'webster') setDraft(null); }, [draft]);
  const compareWith = (now: boolean) => { setShowNow(now); if (now) act({ type: 'close' }); };
  const keepIt = async () => {
    try {
      const response = await fetch('/api/website-workspace', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'checked' }) });
      const answer = await response.json();
      if (!response.ok || !answer.ok) return answer.error || MOVE.notChecked;
      await read(); return '';
    } catch { return MOVE.notChecked; }
  };
  const fix = () => { open('webster', MOVE.fixWords((moved?.checks || []).map(item => `${item.page}: ${item.text}`).join(' '))); tell('focus'); };
  const circle = () => { dismiss(); go({ type: view.name === 'draw' ? 'close' : 'circle' }); };
  /** While a picture waits for its place, the circled part is that place, and the picture is sent. */
  const sendThere = (ref: string) => {
    if (photo.step?.name !== 'circle' || !ready) return false;
    go({ type: 'close' });
    void photo.send(photo.step.use, { at: { ref, revision: ready.revision }, label: part(ref)?.label });
    return true;
  };
  const choose = (ref: string) => { dismiss(); if (sendThere(ref)) return; go({ type: 'choose', ref }); tell('focus'); };
  const showVersions = (ref: string) => { dismiss(); go({ type: 'close' }); photo.clear(); void others.make(ref); };
  const pickPhoto = () => picker.current?.click();
  const choosePhoto = (file: File) => {
    dismiss();
    // A part circled already is the place.
    const circled = focusOf(view), spot: Spot | undefined = circled && ready ? { at: { ref: circled, revision: ready.revision }, label: part(circled)?.label } : undefined;
    go({ type: 'close' });
    void photo.choose(file, spot);
  };
  /** Back to the button it came from. */
  const cancelPhoto = () => { photo.clear(); photo.forget(); document.querySelector?.<HTMLElement>('[data-add-photo]')?.focus(); };
  const photoOff = !ready || showNow;
  useDroppedPhoto(wide && selected === 'webster' && !photoOff, choosePhoto);
  const part = (ref?: string) => ready?.parts.find(item => item.ref === ref);
  /** Where a job's part is on this page now. Unsure means no outline, never a guess. */
  const refOf = (label?: string) => {
    if (!label || !ready) return undefined;
    const sent = aimedAt.current;
    if (sent?.label === label && sent.revision === ready.revision && part(sent.ref)) return sent.ref;
    const same = ready.parts.filter(item => item.label === label);
    return same.length === 1 ? same[0].ref : undefined;
  };
  const stop = async () => {
    setStopping(true);
    try { const response = await fetch('/api/ai-team/stop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agentId: 'webster' }) }); if (!response.ok) setStopping(false); } catch { setStopping(false); }
  };

  const ref = focusOf(view), resting = view.name === 'idle', outcome = work.ended && outcomeOf(work.ended), change = work.ended?.reply?.change;
  const copying = move.step.name === 'copying' || move.step.name === 'sending';
  const stage = older ? (gone ? 'gone' : !older.move.can ? 'cannot' : copying ? 'moving' : move.step.name === 'failed' ? 'failed' : 'offer') : null;
  // The draft he has just made, before the member changed anything in it.
  const draftNew = !!ready && ready.first && !ready.live && ready.revision === 1 && !ready.moved;
  const goingLive = !!ready && view.name === 'publish' && isFirstTime(ready);
  // Just published for the first time, before the website is read again.
  const justLive = notice === FIRST.liveTitle && !ready?.live;
  // Webster's line at the top of the conversation says where the move stands.
  const greeting = older ? (stage === 'failed' && !older.live ? MOVE.sayNeverLive.failed
    : stage === 'gone' ? START_NEW.say.gone
    : stage === 'offer' && older.startNew ? START_NEW.say.offer
    : stage === 'cannot' && older.startNew ? START_NEW.say.cannot
    : MOVE.say[stage!])
    : moved && view.name === 'publish' ? MOVE.say.live
    : moved && !moved.closed ? (compare ? MOVE.say.moved : MOVE.sayNeverLive.moved)
    : goingLive ? (ready!.missing.length ? FIRST.tell : FIRST.check)
    : notice === FIRST.liveTitle ? FIRST.live
    : draftNew ? (ready!.missing.length ? FIRST.made : FIRST.madeAll) : BUILDER.greeting;
  const builderFor = (id: Id): BuilderChat => id !== 'webster' ? {} : {
    greeting, starters: wide && ready ? BUILDER.starters : [],
    placeholder: ref && wide ? BUILDER.placeholderPart : wide ? BUILDER.placeholder : ready ? PHOTO.ask : BUILDER.placeholderShort,
    disabled: !!older, barOnly: !wide, command, replyId: outcome === 'reply' ? work.ended?.reply?.id : undefined,
    focus: ready && ref ? { websiteId: ready.websiteId, ref, revision: ready.revision } : undefined,
    circle: wide ? undefined : { on: view.name === 'draw', disabled: !ready || showNow, press: circle },
    photo: wide || !ready ? undefined : { disabled: photoOff, press: pickPhoto },
    shownChangeId: photo.step ? undefined : others.used?.change.id ?? (outcome === 'done' ? change?.id : undefined),
    // Hidden only while the card beside the preview is the one that says it.
    hideWorking: (changing || versionsRunning) && !photo.step && (resting || !wide), hideCutOff: outcome === 'interrupted' && !photo.step && (resting || !wide),
    onSent: () => { dismiss(); setNotice(''); const at = part(ref); if (at && ready) aimedAt.current = { ref: at.ref, label: at.label, revision: ready.revision }; act({ type: 'sent' }); },
  };

  const pointed = outlined(view), changed = outcome === 'done' && change?.status === 'done' ? change.parts?.find(item => item.ref && item.pageId === ready?.pageId)?.ref : undefined;
  const at = changing ? refOf(work.running!.part) : outcome === 'failed' ? refOf(work.ended!.part) : undefined;
  const mark = pointed ? (part(pointed) ? { ref: pointed, label: part(pointed)!.label } : null)
    : !resting ? null : at ? { ref: at, label: changing ? BUILDER.tagWorking : BUILDER.tagFailed } : !changing && changed ? { ref: changed, label: BUILDER.tagDone } : null;

  const again = async () => {
    const done = await jobAct('again', work.ended!.id);
    if (done) { tell('taken', work.ended!.words); dismiss(); }
    return done;
  };
  const sendTo = (use: Use) => (at: Spot['at'], label?: string) => void photo.send(use, { at, label });
  const pictureCard = () => {
    const step = photo.step;
    if (!ready || !step) return null;
    if (step.name === 'preparing') return <Card title={PHOTO.preparing} role="status" busy />;
    if (step.name === 'refused') return <RefusedCard code={step.code} onAnother={pickPhoto} onCancel={cancelPhoto} />;
    // No "Stop" here: his job is not there yet.
    if (step.name === 'sending') return step.use === 'website' ? <AddingCard place={step.label} live={live} stopping={false} />
      : <Card title={BUILDER.working()} role="status" busy>{live && <p>{BUILDER.liveStays}</p>}</Card>;
    if (step.name === 'failed') return <NotAddedCard title={step.use === 'website' ? PHOTO.failed : BUILDER.failed} words={step.error} onRetry={() => { photo.resend(step.use); }} onCancel={cancelPhoto} />;
    if (step.name === 'use') {
      const picked = (use: Use) => (step.spot ? void photo.send(use, step.spot) : photo.ask(use));
      return <UseCard url={photo.url} onWebsite={() => picked('website')} onExample={() => picked('example')} onCancel={cancelPhoto} />;
    }
    // Also while circling, once the pen is put away again.
    const onCircle = () => { photo.circle(step.use); go({ type: 'circle' }); };
    return step.use === 'website' ? <WhereCard url={photo.url} places={ready.places} onPlace={sendTo('website')} onCircle={onCircle} onCancel={cancelPhoto} />
      : <ExampleCard url={photo.url} top={ready.places[0]} onTop={sendTo('example')} onWhole={() => sendTo('example')({ whole: true })} onCircle={onCircle} onCancel={cancelPhoto} />;
  };
  /** A picture job that failed: the same picture again, or what the server kept. */
  const retryPicture = async (use: Use) => {
    if (!photo.resend(use)) return again();
    dismiss();
    return true;
  };
  // A card for a button's job stays closed once the member closed it, also while the job is still in the list.
  const failedTask = outcome === 'failed' && work.ended!.id !== dismissed.current ? work.ended!.task : undefined;
  const notMade = (words: string, onRetry: () => Promise<unknown> | void, onCancel: () => void) => <NotAddedCard title={VERSIONS.failed} words={words} onRetry={onRetry} onCancel={onCancel} />;
  const card = !ready ? null
    : view.name === 'draw' ? <DrawHint onList={() => go({ type: 'list' })} onCancel={() => go({ type: 'close' })} />
    : view.name === 'found' && part(view.ref) ? <FoundCard part={part(view.ref)!} onYes={() => { if (sendThere(view.ref)) return; go({ type: 'yes' }); tell('focus'); }} onNo={() => go({ type: 'no' })} onVersions={photo.step?.name === 'circle' ? undefined : () => showVersions(view.ref)} />
    : view.name === 'wrong' ? <WrongCard options={view.others.flatMap(item => part(item) || [])} onChoose={choose} onAgain={() => go({ type: 'circle' })} onAll={() => go({ type: 'list' })} />
    : view.name === 'list' ? <PartList parts={ready.parts} onChoose={choose} onCancel={() => go({ type: 'close' })} />
    // Also here, so the list reaches the other versions the way the pen does.
    : view.name === 'chosen' ? <Card title={BUILDER.placeholderPart} role="status"><div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => showVersions(view.ref)} className={PILL_QUIET}>{VERSIONS.show}</button><button type="button" onClick={() => go({ type: 'close' })} className={PILL_QUIET}>{BUILDER.cancel}</button></div></Card>
    : view.name === 'publish' ? <PublishCard key={ready.stamp} site={ready} onClose={() => go({ type: 'close' })} onAdd={add} onPublished={first => { dismiss(); act({ type: 'close' }); setNotice(first ? FIRST.liveTitle : BUILDER.published); teamChanged({ agentId: 'webster' }); }} />
    : view.name === 'versions' ? <VersionsCard site={ready} onClose={() => go({ type: 'close' })} onRestored={() => { dismiss(); act({ type: 'close' }); setNotice(BUILDER.restored); teamChanged({ agentId: 'webster' }); }} />
    : photo.step ? pictureCard()
    : others.asking?.name === 'sending' ? <MakingCard />
    : others.asking?.name === 'failed' ? notMade(others.asking.error, () => { void others.make(others.asking!.ref); }, others.cancel)
    : versionsRunning ? <MakingCard stopping={stopping} onStop={() => void stop()} />
    : work.running?.task === 'photo' ? <AddingCard place={work.running.part} live={live} stopping={stopping} onStop={() => void stop()} />
    : changing ? <WorkingNote part={work.running!.part} live={live} stopping={stopping} onStop={() => void stop()} />
    : others.choosing ? <ChooseCard key={others.choosing.reply!.id} messageId={others.choosing.reply!.id} versions={others.choosing.reply!.versions!} wide={wide} asPhone={asPhone}
      onAnswered={change => { dismissed.current = others.choosing!.id; setEnded(undefined); others.answered(others.choosing!.reply!.id, change); teamChanged({ agentId: 'webster' }); }} />
    : others.used ? <DoneCard key={others.used.change.id} messageId={others.used.messageId} change={others.used.change} onChange={change => others.setUsed({ messageId: others.used!.messageId, change })} onVersions={() => go({ type: 'versions' })} />
    : notice === FIRST.liveTitle ? <LiveCard address={ready.address} href={ready.publicPath} />
    : notice ? <Card title={notice} role="status">{notice === BUILDER.published && <div><a href={ready.publicPath} target="_blank" rel="noopener noreferrer" className={`${LINK} gap-2`}><ExternalLink aria-hidden className="h-4 w-4" />{BUILDER.open}</a></div>}</Card>
    : outcome === 'interrupted' ? <CutOffCard job={work.ended!} />
    : failedTask === 'versions' ? notMade(VERSIONS.failedMore, async () => { if (!others.remake()) return again(); dismiss(); }, dismiss)
    : failedTask === 'photo' ? <NotAddedCard title={PHOTO.failed} words={PHOTO.failedMore} onRetry={() => retryPicture('website')} onCancel={() => { dismiss(); photo.forget(); }} />
    : failedTask === 'example' ? <NotAddedCard title={BUILDER.failed} words={BUILDER.failedOther} onRetry={() => retryPicture('example')} onCancel={() => { dismiss(); photo.forget(); }} />
    : outcome === 'failed' && !work.ended!.task ? <FailedCard check={!!work.ended!.check} noAnswer={!!work.ended!.noAnswer} onRetry={again} onReword={() => { const old = refOf(work.ended!.part); if (old) choose(old); else { dismiss(); tell('focus'); } }} />
    : draftNew && !looked && resting ? <FirstDraftCard count={ready.missing.length} onAdd={() => go({ type: 'publish' })} onLook={() => setLooked(true)} />
    : outcome === 'done' && change?.photo ? <PhotoDoneCard key={change.id} messageId={work.ended!.reply!.id} change={change} onChange={next => setEnded(old => old?.reply ? { ...old, reply: { ...old.reply, change: next } } : old)} />
    : outcome === 'done' && change ? <DoneCard key={change.id} messageId={work.ended!.reply!.id} change={change} onChange={next => setEnded(old => old?.reply ? { ...old, reply: { ...old.reply, change: next } } : old)} onVersions={() => go({ type: 'versions' })} />
    : moved && !moved.closed ? <MovedCard key={ready.websiteId} checks={moved.checks} onFix={fix} onLeave={keepIt} />
    : null;
  const offerStartNew = older?.startNew ? () => startNew.open(older) : undefined;
  const moveCard = !older ? null
    : stage === 'gone' ? <GoneCard starting={startNew.starting} onStart={() => void startNew.start()} />
    : stage === 'cannot' ? <CannotMoveCard live={older.live} onStartNew={offerStartNew} startNewRef={startNew.backRef} />
    : stage === 'moving' ? <MovingCard live={older.live} onStop={move.step.name === 'copying' ? move.stop : undefined} />
    : move.step.name === 'failed' ? <NotMovedCard live={older.live} error={move.step.error} onRetry={() => void retryMove()} />
    : <OfferCard live={older.live} changes={older.move.changes} onMove={() => void move.start(older)} onStartNew={offerStartNew} startNewRef={startNew.backRef} />;

  // The older website as visitors see it, or, if it never was live, as its owner does.
  const olderPages = older && !gone ? older.move.pages.filter(page => page.visible) : [], olderShown = olderPages.find(page => page.id === olderPage) || olderPages[0];
  const readyShown = ready?.pages.find(page => page.id === ready.pageId);
  const now = older && olderShown ? { src: older.live ? `${older.publicPath}${olderShown.slug ? `/${olderShown.slug}` : ''}` : olderShown.path, name: olderShown.name }
    : ready && showNow && readyShown ? { src: `${ready.publicPath}${readyShown.slug ? `/${readyShown.slug}` : ''}`, name: readyShown.name } : null;
  const SHOW = `${PILL} !border-0 font-medium`;
  const showTop = compare || gone || (!!older?.startNew && older.live) || (wide && (ready || older));

  const preview = <>
    {showTop && <div className="flex flex-wrap items-center gap-2.5 max-lg:justify-center">
      {compare && <div role="group" aria-label={MOVE.show} className="inline-flex rounded-full border border-[#e7e1d6] bg-white p-[3px]">
        {[false, true].map(value => <button key={String(value)} type="button" aria-pressed={showNow === value} onClick={() => compareWith(value)} className={`${SHOW} ${showNow === value ? 'bg-[#14362a] text-white' : 'bg-white text-[#14362a]'}`}>{value ? MOVE.now : MOVE.copy}</button>)}
      </div>}
      {gone ? <span className="text-[14px] text-[#6b655c]">{START_NEW.noSiteTitle}</span> : older?.live && <span className="text-[14px] text-[#6b655c]">{MOVE.liveCaption}</span>}
      {wide && (ready || (older && !gone)) && <div role="group" aria-label={SCREEN_SIZE.label} className="inline-flex rounded-full border border-[#e7e1d6] bg-white p-[3px]">
        {[false, true].map(value => <button key={String(value)} type="button" aria-pressed={asPhone === value} onClick={() => setAsPhone(value)} className={`${SHOW} ${asPhone === value ? 'bg-[#14362a] text-white' : 'bg-white text-[#14362a]'}`}>{value ? SCREEN_SIZE.phone : SCREEN_SIZE.computer}</button>)}
      </div>}
      {wide && ready && <button type="button" data-add-photo disabled={photoOff} onClick={pickPhoto} className={`${PILL_QUIET} ml-auto disabled:!opacity-40`}><ImageIcon aria-hidden className="h-5 w-5" />{PHOTO.add}</button>}
      {wide && ready && <button type="button" disabled={showNow} aria-pressed={view.name === 'draw'} onClick={circle} className={`${PILL_QUIET} disabled:!opacity-40 ${view.name === 'draw' ? '!border-[#14362a] !bg-[#14362a] !text-white' : ''}`}><PenLine aria-hidden className="h-5 w-5" />{BUILDER.circle}</button>}
    </div>}
    {now ? <LiveFrame key={now.src} src={now.src} title={MOVE.preview(now.name)} asPhone={wide && asPhone} />
      : ready ? <SitePreview site={ready} asPhone={wide && asPhone} drawing={view.name === 'draw'} showStroke={view.name === 'found'} mark={mark} onDrawn={pick => act({ type: 'drawn', pick })} onPage={setPageId} />
      : gone ? <NoSitePlaceholder />
      : <div className="grid min-h-0 flex-1 place-items-center p-6">
        {older ? null
          : error ? <div className="space-y-2 text-center"><p role="alert" className="text-[#8a4a2e]">{error}</p><button type="button" onClick={() => void read()} className={LINK}>{BUILDER.retry}</button></div>
          : <Loader2 aria-label="Loading your website" className="h-6 w-6 animate-spin text-[#23864f] motion-reduce:animate-none" />}
      </div>}
    {/* Three versions side by side need more room than one question. */}
    {(card || moveCard) && <div className={`w-full flex-none self-center ${others.choosing && wide ? 'max-w-[900px]' : 'max-w-[620px]'}`}>{card || moveCard}</div>}
    {older && startNew.step.name !== 'idle' && startNew.step.name !== 'gone' && <StartNewBox live={older.live} reviews={!!older.startNew?.reviews} step={startNew.step} back={startNew.backRef} skipBack={startNew.skipBackRef} onConfirm={() => void startNew.confirm()} onClose={startNew.close} onAskSupport={startNew.askSupport} />}
    {/* The phone's or computer's own photo chooser. */}
    {ready && <input ref={picker} data-photo-input type="file" accept="image/*" tabIndex={-1} aria-hidden className="hidden" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) choosePhoto(file); }} />}
    {/* Always one press away, also right after publishing, because the publish card points to it. */}
    {ready && resting && outcome !== 'done' && !changing && <div className="-my-1 flex-none"><button type="button" onClick={() => go({ type: 'versions' })} className={LINK}>{BUILDER.versions}</button></div>}
  </>;

  const line = stripOf(work), strip = line && { busy: line.busy, text: line.line === 'working' ? BUILDER.stripWorking(line.part) : line.line === 'done' ? BUILDER.stripDone(line.part) : line.line === 'ask' ? BUILDER.stripAsk : line.line === 'failed' ? BUILDER.stripFailed : BUILDER.stripUnknown };
  const statusNow = (id: Id) => (jobs.some(job => job.agentId === id && job.state === 'running') || (id === 'webster' && stage === 'moving') ? 'working' as const : statusOf(id));
  // No website yet: the start fills the page. With another agent chosen it stays beside their conversation.
  const start = !startNew.held && site?.state === 'none' ? <StartScreen info={site.start} focusOnMount={startNew.focusStart} onChanged={() => read()} /> : null;
  if (start && selected === 'webster') return <BuilderFrame wide={wide} agent={getAiAgent('webster')} statusOf={statusNow} onAgent={id => open(id)} page={start} pageLabel={BUILDER.start} />;
  return <BuilderFrame wide={wide} agent={getAiAgent(selected)} statusOf={statusNow} onAgent={id => open(id)} strip={strip} onSite={() => setSelected('webster')}
    pages={ready?.pages || olderPages} pageId={ready?.pageId || olderShown?.id || ''} onPage={older ? setOlderPage : setPageId}
    onSettings={ready ? () => router.push('/my-website/settings') : undefined}
    status={!ready || justLive ? '' : compare ? MOVE.status : !ready.live ? (ready.first === false ? BUILDER.offline : BUILDER.neverLive) : ready.changes.length ? BUILDER.waiting(ready.changes.length) : ''}
    live={{ show: !!ready && (!ready.live || ready.changes.length > 0) && !(moved && view.name === 'publish') && !(goingLive && !ready.missing.length) && !justLive, strong: view.name !== 'publish', disabled: changing, press: () => { setShowNow(false); go({ type: 'publish' }); } }}
    preview={start ? <div className="min-h-0 flex-1 overflow-y-auto">{start}</div> : preview}
    chat={<AgentChatDeck userId={userId} firstName={firstName} agent={getAiAgent(selected)} pathname="/my-website" simple showLiveFeed={false} className={wide || selected !== 'webster' ? 'min-h-0 flex-1' : ''} draft={draft?.agent === selected ? draft.text : null} builderFor={builderFor}
      onSwitchAgent={id => open(id)} onOpenLink={path => router.push(path)} onTalkToHuman={() => window.dispatchEvent(new CustomEvent('np:open-support'))} onTurn={() => void refresh()} />} />;
}
