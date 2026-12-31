'use client';
// Follow-ups for one named partner at a time: chosen from a list, after a separate first email, or what is left of a
// stopped run. Only "Approve" starts anything. Closing, Escape, Skip, Exit and "Not now" never do.
import { useCallback, useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { isValidEmail, normalizeEmail } from '@/lib/outreach/rules';
import { CARD } from '../change-card';
import { FollowupApproval } from './followup-approval';
import { FollowupProgress } from './followup-job';
import { Action, Actions, Calm, Heading, PANEL, Problem, Progress, StateBadge, Waiting, aboutEmails } from './parts';
import { checkReview, usePartnerReview, type FirstEmail, type FirstEmailState, type Receipt, type ReviewOf, type ReviewStage } from './use-followups';
import { APPROVED, OPEN, REVIEW, approvedLine, firstNameOf, plannedAt } from './words';

const PLACES = { address: '/practice-info?view=form', replies: '/referrals/outreach?mail=email&section=inbox', partners: '/referrals?tab=list', followups: '/referrals?tab=follow-ups' };

/** Keyboard and screen reader users land on the new heading whenever the screen changes. */
function useHeading(view: string) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [view]);
  return heading;
}

/** Draw it only while it is open. The focus goes back to the button that opened it. */
export function ReviewDialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const [opener] = useState(() => (typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)));
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); opener?.focus?.(); }}
      // A tap beside it, or in the agent panel, must not throw away the place in the list.
      onInteractOutside={event => event.preventDefault()}
      className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-[744px] overflow-y-auto rounded-2xl bg-[#f2f6f2] p-3 pt-11 sm:p-8 [&>button:last-child]:right-1 [&>button:last-child]:top-1 [&>button:last-child]:grid [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:place-items-center">
      <DialogTitle className="sr-only">{label}</DialogTitle>
      {children}
    </DialogContent>
  </Dialog>;
}

// ── Why a partner cannot be reviewed ──
interface Words { title: string; body: string; action?: { label: string; to: string } }
function blockedWords(code: string, error: string, name: string, started = false): Words {
  const first = firstNameOf(name), seeRuns = { label: REVIEW.viewFollowups, to: PLACES.followups };
  switch (code) {
    case 'missing_email': case 'invalid_email': return { title: REVIEW.missing(first), body: REVIEW.missingMore, action: { label: REVIEW.editContact, to: PLACES.partners } };
    case 'already_running': case 'existing': return { title: REVIEW.existing(first), body: REVIEW.existingMore, action: seeRuns };
    case 'plan_limit': return { title: REVIEW.plan, body: error || REVIEW.planMore, action: seeRuns };
    case 'daily_cap': case 'daily_limit': return { title: REVIEW.daily, body: error || REVIEW.cannotMore };
    case 'opted_out': case 'suppressed': return { title: APPROVED.optedOut(name), body: REVIEW.optedOutMore(first) };
    case 'no_address': return { title: REVIEW.cannot, body: error || REVIEW.cannotMore, action: { label: APPROVED.addAddress, to: PLACES.address } };
    case 'no_sender_name': return { title: REVIEW.cannot, body: error || REVIEW.cannotMore, action: { label: APPROVED.addName, to: PLACES.address } };
    case 'no_reply_address': return { title: REVIEW.cannot, body: error || REVIEW.cannotMore, action: { label: OPEN.setUpReplies, to: PLACES.replies } };
    case 'denied': return { title: REVIEW.denied, body: REVIEW.deniedMore };
    case 'no_sequence': return { title: REVIEW.noSequence, body: REVIEW.noSequenceMore };
    case 'nothing_left': return { title: REVIEW.nothingLeft, body: REVIEW.nothingLeftMore };
    case 'send_uncertain': return { title: REVIEW.cannot, body: REVIEW.stillUnsure };
    default: return { title: started ? REVIEW.startFailed : REVIEW.cannot, body: error || (started ? '' : REVIEW.cannotMore) };
  }
}

// ── One partner ──
/** The place in the list, when there is one. */
export interface InQueue { at: number; all: number; onNext: () => void; onSkip: () => void; onExit: () => void }

function QueueActions({ queue, skip }: { queue: InQueue; skip?: () => void }) {
  return <div className="border-t border-[#e7e1d6] pt-3"><Actions>
    {skip && <Action onClick={skip}>{REVIEW.skip}</Action>}
    <Action onClick={queue.onExit}>{REVIEW.exit}</Action>
  </Actions></div>;
}

export interface PartnerReviewProps {
  of: ReviewOf;
  name: string;
  practiceName?: string | null;
  queue?: InQueue;
  /** After a first email that was sent on its own: it stays visible, and the words are about the later emails. */
  receipt?: Receipt;
  /** An earlier email of this run may have arrived, and is left out. */
  unclear?: boolean;
  onStage?: (stage: ReviewStage) => void;
  onClose: () => void;
  closeLabel: string;
}

export function PartnerReview({ of, name, practiceName, queue, receipt, unclear, onStage, onClose, closeLabel }: PartnerReviewProps) {
  const { stage, prepare, approve, notNow, check, putAside } = usePartnerReview(of);
  const router = useRouter(), first = firstNameOf(name);
  // After a first email the member is told first that the later ones still wait.
  const [opened, setOpened] = useState(!receipt);
  const waits = !opened && (stage.at === 'ready' || (stage.at === 'saving' && stage.keeping));
  const heading = useHeading(`${stage.at === 'saving' && stage.keeping ? 'ready' : stage.at} ${waits}`);
  const told = useRef(onStage); told.current = onStage;
  useEffect(() => { told.current?.(stage); }, [stage]);

  const leave = (to: string) => { onClose(); router.push(to); };
  const skip = queue && (() => { putAside(); queue.onSkip(); });
  const exit = queue && { ...queue, onExit: () => { putAside(); queue.onExit(); } };
  const onward = queue ? <Action go onClick={queue.onNext}>{REVIEW.next}</Action> : <Action go onClick={onClose}>{closeLabel}</Action>;
  const top = <>
    {queue && <Progress label={REVIEW.progress(queue.at, queue.all)} at={queue.at} all={queue.all} />}
    {receipt && <ReceiptCard receipt={receipt} zone={'preview' in stage ? stage.preview?.timeZone : undefined} />}
  </>;
  const page = (content: ReactNode, footer: ReactNode = exit && <QueueActions queue={exit} />) => <div className={PANEL}>{top}{content}{footer}</div>;

  switch (stage.at) {
    case 'preparing': return page(<><Heading ref={heading} title={of.source === 'saved' ? REVIEW.loadingReview : REVIEW.preparing(first)} sub={REVIEW.preparingMore} /><Waiting /></>, exit && <QueueActions queue={exit} skip={skip} />);
    case 'ready': case 'saving': {
      const { preview } = stage, saving = stage.at === 'saving';
      if (saving && !stage.keeping) return page(<><Heading ref={heading} title={REVIEW.saving(first)} sub={REVIEW.savingMore} /><Waiting /></>, null);
      if (waits) return page(<>
        <Heading ref={heading} title={preview.test ? REVIEW.waitsTest : REVIEW.waits} sub={preview.test ? REVIEW.waitsTestMore : REVIEW.waitsMore(first)} />
        <Actions><Action go busy={saving} onClick={() => setOpened(true)}>{preview.test ? REVIEW.reviewTest : REVIEW.reviewThem}</Action><Action busy={saving} onClick={notNow}>{APPROVED.notNow}</Action></Actions>
      </>);
      // A changed review gets a new one from the server. One that only could not be read is read again.
      const reading = preview.reading?.state === 'changed' ? { ...preview.reading, again: () => void prepare(true) } : preview.reading;
      return page(<>
        {stage.note && <Calm>{REVIEW.notStarted}</Calm>}
        {unclear && <Calm>{REVIEW.unclearLeftOut}</Calm>}
        <FollowupApproval headingRef={heading} preview={{ ...preview, reading }} busy={saving} onApprove={approve} onChange={() => {}} onNotNow={notNow} onAddAddress={() => leave(PLACES.address)} onSetUpReplies={() => leave(PLACES.replies)} />
      </>, exit && !saving && <QueueActions queue={exit} skip={skip} />);
    }
    case 'approved': return page(<><Heading ref={heading} title={stage.test ? REVIEW.testMode : receipt ? REVIEW.laterApproved : REVIEW.approvedFor(name)} sub={approvedLine({ ...stage, later: !!receipt })} /><Actions>{onward}</Actions></>);
    case 'kept': return page(<><Heading ref={heading} title={receipt ? REVIEW.laterKept : REVIEW.kept} sub={receipt ? REVIEW.laterKeptMore : REVIEW.keptMore(first)} /><Actions>{onward}</Actions></>);
    case 'changed': return page(<><Heading ref={heading} alert title={REVIEW.changed} sub={REVIEW.changedMore} /><Actions><Action go onClick={() => void prepare(true)}>{REVIEW.loadFresh}</Action>{!queue && <Action onClick={onClose}>{closeLabel}</Action>}</Actions></>, exit && <QueueActions queue={exit} skip={skip} />);
    case 'unsure': return page(<>
      <Heading ref={heading} title={REVIEW.unsure} sub={REVIEW.unsureMore(first)} />
      {stage.checked && !stage.checking && <Problem>{REVIEW.stillUnsure}</Problem>}
      <Actions><Action go spin busy={stage.checking} onClick={check}>{REVIEW.checkResult}</Action>{queue ? <Action onClick={queue.onNext}>{REVIEW.next}</Action> : <Action onClick={onClose}>{closeLabel}</Action>}</Actions>
    </>);
    case 'failed': return page(<>
      <Heading ref={heading} alert title={receipt ? REVIEW.laterFailed : of.source === 'saved' ? REVIEW.openFailed : REVIEW.rowFailed} sub={receipt ? REVIEW.laterFailedMore : of.source === 'saved' ? REVIEW.openFailedMore : REVIEW.rowFailedMore} />
      <Actions><Action go onClick={() => void prepare()}>{receipt ? REVIEW.retryReview : REVIEW.tryAgain}</Action>{queue ? <Action onClick={queue.onNext}>{REVIEW.next}</Action> : <Action onClick={onClose}>{closeLabel}</Action>}</Actions>
    </>);
    case 'blocked': {
      // The run was made, and shows itself what went out and what is on hold.
      if (stage.runId) return page(<><div ref={heading} tabIndex={-1} className="focus:outline-none"><FollowupProgress runId={stage.runId} /></div><Actions>{onward}</Actions></>);
      const words = blockedWords(stage.code, stage.error, name, stage.started);
      return page(<>
        <Heading ref={heading} alert title={words.title} sub={[practiceName, words.body].filter(Boolean).join(' · ')} />
        <Actions>{words.action && <Action go={!queue} onClick={() => leave(words.action!.to)}>{words.action.label}</Action>}{queue || !words.action ? onward : <Action onClick={onClose}>{closeLabel}</Action>}</Actions>
      </>);
    }
  }
}

// ── Several partners, one after the other ──
export interface Partner { id: string; name: string; practiceName: string | null; email: string | null }
type Loaded = { state: 'loading' | 'failed' } | { state: 'ready'; partners: Partner[] };
type Outcome = { partner: Partner; stage: ReviewStage | { at: 'skipped' } };
type Step = { at: 'select' | 'review' | 'skipped' | 'ended' | 'results'; index: number };

/** The server answers with the list itself. Anything else is a failed load, never an empty list. */
function partnersOf(data: unknown): Partner[] | null {
  if (!Array.isArray(data)) return null;
  const seen = new Set<string>();
  return data.filter(item => item && typeof item.id === 'string' && !item.isSample && !seen.has(item.id) && seen.add(item.id))
    .map(item => ({ id: item.id, name: item.name || item.practiceName || item.email || 'Unknown Contact', practiceName: item.practiceName ?? null, email: item.email ?? null }));
}

export interface EnrollProps {
  sequence: { sequenceId: string; name: string } | null;
  /** Partners with follow-ups that are on, paused or held. */
  running: string[];
  /** Whether the two above are known yet. */
  page: 'loading' | 'failed' | 'ready';
  onReload: () => void;
  onStage?: (partner: Partner, stage: Outcome['stage']) => void;
  onClose: () => void;
}

export function EnrollPartners({ sequence, running, page, onReload, onStage, onClose }: EnrollProps) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' }), [picked, setPicked] = useState<string[]>([]);
  // Fixed when the review begins: an approval adds that partner to `running`, and must not change the list halfway.
  const [{ queue, problems, sequenceId }, setPlan] = useState<{ queue: Partner[]; problems: Record<string, string | null>; sequenceId: string }>({ queue: [], problems: {}, sequenceId: '' });
  const [step, setStep] = useState<Step>({ at: 'select', index: 0 }), [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const router = useRouter(), latest = useRef(0), everyone = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    setLoaded({ state: 'loading' });
    let partners: Partner[] | null = null;
    try { const response = await fetch('/api/referral-contacts', { cache: 'no-store' }); if (response.ok) partners = partnersOf(await response.json()); } catch { /* Shown as a failed load. */ }
    if (mine === latest.current) setLoaded(partners ? { state: 'ready', partners } : { state: 'failed' });
  }, []);
  useEffect(() => { void load(); return () => { latest.current += 1; }; }, [load]);

  const partners = loaded.state === 'ready' ? loaded.partners : [], loading = page === 'ready' ? loaded.state : page;
  const problemOf = (partner: Partner) => (!isValidEmail(partner.email) ? 'missing_email' : running.includes(partner.id) ? 'existing' : null);
  const some = picked.length > 0 && picked.length < partners.length;
  useEffect(() => { if (everyone.current) everyone.current.indeterminate = some; });

  const heading = useHeading(`${step.at} ${step.index} ${step.at === 'select' ? loading : ''}`);
  // A review that is open again has no result yet.
  const record = (partner: Partner, stage: Outcome['stage']) => { onStage?.(partner, stage); setOutcomes(old => {
    const { [partner.id]: before, ...rest } = old;
    return ['preparing', 'ready', 'saving', 'changed'].includes(stage.at) ? (before ? rest : old) : { ...rest, [partner.id]: { partner, stage } };
  }); };
  const leave = (to: string) => { onClose(); router.push(to); };
  const next = () => setStep(old => (old.index + 1 < queue.length ? { at: 'review', index: old.index + 1 } : { at: 'results', index: 0 }));

  if (step.at === 'select') {
    if (loading === 'ready' && !sequence) return <Message heading={heading} title={REVIEW.noSequence} body={REVIEW.noSequenceMore}><Action go onClick={onClose}>{REVIEW.back}</Action></Message>;
    if (loading === 'loading') return <div className={PANEL}><Heading ref={heading} title={REVIEW.loading} sub={REVIEW.loadingMore} /><Waiting /><Actions><Action onClick={onClose}>{REVIEW.cancel}</Action></Actions></div>;
    if (loading === 'failed' || !sequence) return <Message heading={heading} alert title={REVIEW.loadFailed} body={REVIEW.loadFailedMore}><Action go onClick={() => { if (page === 'failed') onReload(); void load(); }}>{REVIEW.tryAgain}</Action><Action onClick={onClose}>{REVIEW.cancel}</Action></Message>;
    if (!partners.length) return <Message heading={heading} title={REVIEW.noPartners} body={REVIEW.noPartnersMore}><Action go onClick={() => leave(PLACES.partners)}>{REVIEW.addPartner}</Action><Action onClick={onClose}>{REVIEW.cancel}</Action></Message>;
    const reason = (partner: Partner) => ({ missing_email: REVIEW.rowMissing, existing: REVIEW.rowExisting })[problemOf(partner)!];
    if (partners.every(problemOf)) return <div className={PANEL}>
      <Heading ref={heading} title={REVIEW.noneEligible} />
      <ul className={`${CARD} divide-y divide-[#e7e1d6]`}>{partners.map(partner => <li key={partner.id} className="px-4 py-3 [overflow-wrap:anywhere]"><strong className="font-medium text-[#14362a]">{partner.name}</strong> · {reason(partner)}</li>)}</ul>
      <Actions>{partners.some(partner => problemOf(partner) === 'missing_email') && <Action go onClick={() => leave(PLACES.partners)}>{REVIEW.editContact}</Action>}<Action onClick={onClose}>{REVIEW.cancel}</Action></Actions>
    </div>;
    const box = 'h-6 w-6 shrink-0 rounded accent-[#23864f]', row = 'flex min-h-[44px] cursor-pointer items-center gap-3 py-1.5 [overflow-wrap:anywhere]';
    return <div className={PANEL}>
      <Heading ref={heading} title={REVIEW.enroll} sub={REVIEW.choose(sequence.name)} />
      <fieldset aria-describedby="enroll-tip" className={`${CARD} min-w-0 px-4 py-3`}>
        <legend className="sr-only">Referral partners</legend>
        <label className={row}><input ref={everyone} type="checkbox" className={box} checked={picked.length === partners.length} onChange={event => setPicked(event.target.checked ? partners.map(partner => partner.id) : [])} /><strong className="font-medium text-[#14362a]">{REVIEW.selectAll}</strong></label>
        <p id="enroll-tip" className="py-1 text-[#6b655c]">{REVIEW.selectTip}</p>
        {partners.map(partner => <label key={partner.id} className={row}>
          <input type="checkbox" className={box} checked={picked.includes(partner.id)} onChange={event => { const { checked } = event.target; setPicked(old => (checked ? [...old, partner.id] : old.filter(id => id !== partner.id))); }} />
          <span className="min-w-0"><strong className="block font-medium text-[#14362a]">{partner.name}</strong><span className="text-[#6b655c]">{[partner.practiceName, reason(partner)].filter(Boolean).join(' · ')}</span></span>
        </label>)}
      </fieldset>
      <p role="status">{REVIEW.selected(picked.length)}</p>
      <Actions><Action go off={!picked.length} onClick={() => { const chosen = partners.filter(partner => picked.includes(partner.id)); setPlan({ queue: chosen, problems: Object.fromEntries(chosen.map(partner => [partner.id, problemOf(partner)])), sequenceId: sequence.sequenceId }); setStep({ at: 'review', index: 0 }); }}>{REVIEW.review}</Action><Action onClick={onClose}>{REVIEW.cancel}</Action></Actions>
    </div>;
  }

  const partner = queue[step.index], done = queue.filter(item => outcomes[item.id]).map(item => outcomes[item.id]);
  const exit = () => setStep(old => ({ ...old, at: 'ended' }));
  const place = <Progress label={REVIEW.progress(step.index + 1, queue.length)} at={step.index + 1} all={queue.length} />;
  const onward = <Actions><Action go onClick={next}>{REVIEW.next}</Action><Action onClick={exit}>{REVIEW.exit}</Action></Actions>;
  if (step.at === 'skipped') return <div className={PANEL}>{place}<Heading ref={heading} title={REVIEW.skipped(partner.name)} sub={REVIEW.skippedMore(firstNameOf(partner.name))} />{onward}</div>;
  if (step.at === 'ended') return <Message heading={heading} title={REVIEW.ended} body={REVIEW.endedMore}>{done.length > 0 && <Action go onClick={() => setStep({ at: 'results', index: 0 })}>{REVIEW.viewResults}</Action>}<Action onClick={onClose}>{REVIEW.back}</Action></Message>;
  if (step.at === 'results') return <div className={PANEL}>
    <Heading ref={heading} title={REVIEW.results} sub={REVIEW.resultsMore} />
    <ol className={`${CARD} divide-y divide-[#e7e1d6]`}>{done.map(one => <Result key={one.partner.id} {...one} onStage={stage => record(one.partner, stage.at === 'ready' ? { at: 'kept', messageId: stage.messageId } : stage)} />)}</ol>
    <Actions><Action go onClick={onClose}>{REVIEW.back}</Action></Actions>
  </div>;

  // Known before asking the server: nothing is prepared for these partners.
  const twin = queue.slice(0, step.index).find(item => item.email && partner.email && normalizeEmail(item.email) === normalizeEmail(partner.email)), problem = problems[partner.id];
  if (problem || twin) return <LocalStop key={partner.id} partner={partner} code={problem ?? 'repeated'} twin={twin} place={place} onward={onward} heading={heading} onBlocked={stage => record(partner, stage)} onLeave={leave} />;
  return <PartnerReview key={partner.id} of={{ source: 'picker', contactId: partner.id, sequenceId }} name={partner.name} practiceName={partner.practiceName}
    queue={{ at: step.index + 1, all: queue.length, onNext: next, onExit: exit, onSkip: () => { record(partner, { at: 'skipped' }); setStep(old => ({ ...old, at: 'skipped' })); } }}
    onStage={stage => record(partner, stage)} onClose={onClose} closeLabel={REVIEW.back} />;
}

function Message({ heading, alert, title, body, children }: { heading: React.Ref<HTMLHeadingElement>; alert?: boolean; title: string; body?: string; children: ReactNode }) {
  return <div className={PANEL}><Heading ref={heading} alert={alert} title={title} sub={body} /><Actions>{children}</Actions></div>;
}

function LocalStop({ partner, code, twin, place, onward, heading, onBlocked, onLeave }: { partner: Partner; code: string; twin?: Partner; place: ReactNode; onward: ReactNode; heading: React.Ref<HTMLHeadingElement>; onBlocked: (stage: ReviewStage) => void; onLeave: (to: string) => void }) {
  const words = code === 'repeated' ? { title: REVIEW.repeated, body: REVIEW.repeatedMore(twin?.name ?? '') } as Words : blockedWords(code, '', partner.name);
  const tell = useRef(onBlocked); tell.current = onBlocked;
  useEffect(() => { tell.current({ at: 'blocked', code, error: words.body }); }, [code, words.body]);
  return <div className={PANEL}>{place}<Heading ref={heading} alert title={words.title} sub={[partner.practiceName, words.body].filter(Boolean).join(' · ')} />{words.action && <Actions><Action onClick={() => onLeave(words.action!.to)}>{words.action.label}</Action></Actions>}{onward}</div>;
}

function Result({ partner, stage, onStage }: Outcome & { onStage: (stage: ReviewStage) => void }) {
  const [busy, setBusy] = useState(false), here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const [state, detail, tone] = ((): [string, string, 'good' | 'problem' | 'calm'] => {
    switch (stage.at) {
      case 'approved': return [REVIEW.rowApproved, approvedLine(stage), 'good'];
      case 'skipped': return [REVIEW.rowSkipped, REVIEW.rowSkippedMore, 'calm'];
      case 'unsure': return [REVIEW.rowUnsure, REVIEW.rowUnsureMore, 'calm'];
      case 'failed': return [REVIEW.rowFailed, REVIEW.rowFailedMore, 'problem'];
      case 'blocked': return stage.runId ? [REVIEW.onHold, REVIEW.existingMore, 'problem'] : [REVIEW.rowBlocked, stage.code === 'repeated' ? stage.error : blockedWords(stage.code, stage.error, partner.name, stage.started).body, 'problem'];
      default: return [REVIEW.kept, REVIEW.rowKeptMore, 'calm'];
    }
  })();
  const check = async () => { if (stage.at !== 'unsure' || busy) return; setBusy(true); const next = await checkReview(stage.messageId, stage.preview); if (here.current) { setBusy(false); onStage(next); } };
  return <li className="flex flex-col gap-1 px-4 py-3 [overflow-wrap:anywhere]">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><strong className="font-medium text-[#14362a]">{partner.name}</strong><StateBadge tone={tone}>{state}</StateBadge></div>
    {partner.practiceName && <p className="text-[14px] text-[#6b655c]">{partner.practiceName}</p>}
    <p role="status">{detail}</p>
    {stage.at === 'unsure' && <Actions><Action spin busy={busy} onClick={() => void check()}>{REVIEW.checkResult}</Action></Actions>}
  </li>;
}

// ── The first email, for the contact sheet and the coach dialog ──
function ReceiptCard({ receipt, zone }: { receipt: Receipt; zone?: string }) {
  const [own] = useState(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; } });
  return <div role="status" className="rounded-[20px] border border-[#e7e1d6] bg-[#e6f1ea] p-4 text-[#14362a] [overflow-wrap:anywhere]"><strong className="font-medium">{receipt.sandbox ? REVIEW.sentTest : REVIEW.sent}</strong><p>{receipt.deliveryTo} · {plannedAt(receipt.sentAt, zone ?? own)}</p></div>;
}

/** Everything after pressing Send, except the form itself. Draws nothing while the form is on screen. */
export function FirstEmailResult({ email, source, contact, onClose }: { email: FirstEmailState; source: 'contact' | 'coach'; contact: { id: string; name: string; practiceName?: string | null }; onClose: () => void }) {
  const { stage } = email, heading = useHeading(stage.at);
  if (stage.at === 'form' || stage.at === 'sending') return null;
  if (stage.at === 'notSent') return <Message heading={heading} alert title={REVIEW.notSent} body={[stage.error, REVIEW.notSentMore].filter(Boolean).join(' ')}><Action go onClick={email.toDraft}>{REVIEW.backToDraft}</Action></Message>;
  if (stage.at === 'unsure') return <div className={PANEL}>
    <Heading ref={heading} title={REVIEW.sendUnsure} sub={REVIEW.sendUnsureMore} />
    {stage.checked && <Problem>{stage.checked === 'missing' ? REVIEW.notFoundYet : REVIEW.stillUnsure}</Problem>}
    <Actions><Action go spin busy={stage.checking} onClick={() => void email.check()}>{REVIEW.checkResult}</Action>{stage.checked === 'missing' && <Action onClick={email.toDraft}>{REVIEW.backToDraft}</Action>}<Action onClick={onClose}>{REVIEW.close}</Action></Actions>
  </div>;
  if (!stage.review) return <div className={PANEL}><ReceiptCard receipt={stage.receipt} /><Heading ref={heading} title={stage.receipt.sandbox ? REVIEW.sentTest : REVIEW.sentOnly} sub={REVIEW.sentOnlyMore} /><Actions><Action go onClick={onClose}>{REVIEW.backToContact}</Action></Actions></div>;
  return <PartnerReview of={{ source, contactId: contact.id, initialEmailId: stage.receipt.emailId }} name={contact.name} practiceName={contact.practiceName} receipt={stage.receipt} onClose={onClose} closeLabel={REVIEW.backToContact} />;
}

export function AddressField({ id, value, onChange, ...rest }: { id: string; value: string; onChange: (value: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange'>) {
  const [left, setLeft] = useState(false), wrong = !!value.trim() && !isValidEmail(value) && left;
  return <div>
    <label htmlFor={id} className="mb-1 block text-sm font-medium">{REVIEW.partnerEmail}</label>
    <input {...rest} id={id} type="email" required value={value} onChange={event => onChange(event.target.value)} onBlur={() => setLeft(true)} aria-invalid={wrong || undefined} aria-describedby={wrong ? `${id}-error` : undefined}
      className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:text-sm" />
    {wrong && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-[#b42318] dark:text-red-300">{REVIEW.badAddress}</p>}
  </div>;
}

/** Where the email really goes, and what sending changes on the partner. */
export function FirstEmailRoute({ email, to, name, savedEmail }: { email: FirstEmailState; to: string; name: string; savedEmail?: string | null }) {
  const { route } = email, valid = isValidEmail(to), after = to.trim(), changes = valid && (!savedEmail || normalizeEmail(savedEmail) !== normalizeEmail(to));
  return <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm [overflow-wrap:anywhere]">
    {route.state === 'ready' && route.sandbox && <p><strong>{REVIEW.testMode}</strong> {REVIEW.testModeMore(route.deliveryTo)}</p>}
    <p className="font-medium">{REVIEW.deliversTo}</p>
    {route.state === 'loading' ? <p role="status">{REVIEW.checkingRoute}</p>
      : route.state === 'failed' ? <><p role="alert">{REVIEW.routeFailed}</p><Action onClick={() => void email.loadRoute()}>{REVIEW.tryAgain}</Action></>
      : route.state === 'ready' ? <p>{!valid ? REVIEW.noRoute : route.sandbox ? route.deliveryTo : after}</p>
      : null}
    {changes && <p className="text-muted-foreground">{savedEmail ? REVIEW.updates(firstNameOf(name), savedEmail, after) : REVIEW.noAddressYet(firstNameOf(name), after)}</p>}
  </div>;
}

/** Unticked whenever the dialog opens or shows another partner. */
export function ReviewAfterBox({ email, id }: { email: FirstEmailState; id: string }) {
  const sending = email.stage.at === 'sending';
  return <div className="rounded-lg border bg-muted/40 p-3 text-sm">
    <label className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" checked={email.wantsReview} disabled={sending} aria-describedby={`${id}-hint`} onChange={event => email.setWantsReview(event.target.checked)} className="h-5 w-5 shrink-0 accent-[#23864f]" /><span className="font-medium">{REVIEW.box}</span></label>
    <p id={`${id}-hint`} className="text-muted-foreground">{REVIEW.boxHint}</p>
    {sending && <p role="status" className="mt-2 font-medium">{REVIEW.sending}</p>}
  </div>;
}

export const canSendFirst = (email: FirstEmailState, draft: FirstEmail) => email.stage.at === 'form' && email.route.state === 'ready' && isValidEmail(draft.recipientEmail) && !!draft.subject.trim() && !!draft.message.trim();

/** For the question an on-screen agent asks before it presses Send. Any change to the draft, the address or test mode is another question. */
export function aboutFirst(email: FirstEmailState, contact: { id?: string; name: string }, draft: FirstEmail) {
  const { route } = email, test = route.state === 'ready' && route.sandbox;
  return aboutEmails({ count: 1, contactName: contact.name, to: draft.recipientEmail, test, now: 'first' }, [contact.id, draft, route, email.wantsReview]);
}
