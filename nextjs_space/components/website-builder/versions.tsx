'use client';
// Two other versions of one part: asked for, made, compared, and one chosen or neither. The draft changes only
// with a choice. The job carries the versions until then, so leaving the page loses nothing.
import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { PILL_GO, PILL_QUIET } from '@/components/ai-team/change-card';
import { previewPolicy } from '@/components/ai-team/website-draft-preview';
import { refreshJobs } from '@/components/ai-team/use-jobs';
import { VERSIONS } from '@/lib/ai-team/builder-words';
import type { PublicChange } from '@/lib/ai-team/direct-changes';
import { isActive, type JobView } from '@/lib/ai-team/jobs';
import type { TaskAnswer, VersionAnswer, VersionsRequest } from '@/lib/website-workspace/contract';
import { Card } from './builder-cards';

const ROW = 'flex flex-wrap items-center gap-2';
const post = (body: VersionsRequest) => fetch('/api/website-workspace/versions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

type Asking = { name: 'sending'; ref: string } | { name: 'failed'; ref: string; error: string };

export function useVersions(site: { websiteId: string; revision: number } | null, jobs: JobView[]) {
  const [asking, setAsking] = useState<Asking | null>(null), [answered, setAnswered] = useState<string[]>([]);
  const [used, setUsed] = useState<{ messageId: string; change: PublicChange } | null>(null);
  const turn = useRef(0), before = useRef(new Set<string>()), last = useRef<{ ref: string; revision: number } | null>(null);
  const appeared = (list: JobView[]) => list.some(job => job.task === 'versions' && !before.current.has(job.id));
  useEffect(() => { if (asking?.name === 'sending' && appeared(jobs)) setAsking(null); }, [jobs, asking?.name]);

  const make = async (ref: string) => {
    if (!site) return;
    const mine = ++turn.current;
    last.current = { ref, revision: site.revision }; before.current = new Set(jobs.map(job => job.id));
    setUsed(null); setAsking({ name: 'sending', ref });
    try {
      const response = await post({ action: 'make', websiteId: site.websiteId, ref, revision: site.revision });
      const answer: TaskAnswer = await response.json();
      if (mine !== turn.current) return;
      if (answer.ok) await refreshJobs();
      else setAsking({ name: 'failed', ref, error: answer.error });
    } catch {
      const list = await refreshJobs();
      if (mine === turn.current && !appeared(list)) setAsking({ name: 'failed', ref, error: VERSIONS.unsure });
    }
  };
  /** The newest finished job whose versions still wait for a choice. */
  const choosing = jobs.filter(job => job.task === 'versions' && !isActive(job) && !!job.reply?.versions && !answered.includes(job.reply.id)).at(-1);
  /** False when the part asked about is not known here, so the server has to try the job again. */
  const remake = () => {
    const asked = last.current;
    if (!asked || asked.revision !== site?.revision) return false;
    void make(asked.ref);
    return true;
  };
  return {
    asking, choosing, used, make, remake,
    cancel: () => { turn.current += 1; setAsking(null); },
    answered: (messageId: string, change?: PublicChange) => { setAnswered(list => [...list, messageId]); setUsed(change ? { messageId, change } : null); },
    setUsed,
  };
}

/** A whole page that shows one part, drawn at its real width and made to fit. No script runs in it. */
function PartFrame({ html, width, title }: { html: string; width: number; title: string }) {
  const stage = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [room, setRoom] = useState(0), [tall, setTall] = useState(width / 2);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const scale = room ? Math.min(1, room / width) : 1;
  const loaded = () => { const height = frame.current?.contentDocument?.body?.scrollHeight; if (height) setTall(height); };
  // A tall part scrolls here, so the buttons under it stay in reach.
  return <div ref={stage} tabIndex={0} role="region" aria-label={title} className="max-h-[22vh] w-full overflow-y-auto overflow-x-hidden rounded-xl border border-[#e7e1d6] bg-white focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794] lg:max-h-[28vh]">
    <div className="relative overflow-hidden" style={{ height: tall * scale }}>
      <iframe ref={frame} title={title} sandbox="allow-same-origin" tabIndex={-1} onLoad={loaded}
        srcDoc={html.replace(/<script[\s\S]*?<\/script>/gi, '').replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${previewPolicy}">`)}
        className="pointer-events-none absolute left-0 top-0 origin-top-left border-0 bg-white" style={{ width, height: tall, transform: `scale(${scale})` }} />
    </div>
  </div>;
}

/** On a computer all three side by side, as wide as the website is shown: a computer's or a phone's. */
export function ChooseCard({ messageId, versions, wide, asPhone, onAnswered }: { messageId: string; versions: NonNullable<NonNullable<JobView['reply']>['versions']>; wide: boolean; asPhone: boolean; onAnswered: (change?: PublicChange) => void }) {
  const [at, setAt] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const answer = async (versionId?: string) => {
    setBusy(true); setError('');
    try {
      const response = await post(versionId ? { action: 'use', messageId, versionId } : { action: 'keep', messageId });
      const result: VersionAnswer = await response.json();
      if (result.ok) { onAnswered(versionId ? result.change : undefined); return; }
      setError(result.error || VERSIONS.notChosen);
    } catch { setError(VERSIONS.notChosen); }
    setBusy(false);
  };
  const use = (index: number, go?: boolean) => <button type="button" disabled={busy} onClick={() => void answer(versions.options[index].id)} className={go ? PILL_GO : PILL_QUIET}>{VERSIONS.use(index + 1)}</button>;
  const columns = [
    { name: VERSIONS.now, html: versions.now, button: <button type="button" disabled={busy} onClick={() => void answer()} className={PILL_QUIET}>{VERSIONS.keep}</button> },
    ...versions.options.map((option, index) => ({ name: VERSIONS.version(index + 1), html: option.html, button: use(index) })),
  ];
  const shown = Math.min(at, versions.options.length - 1);
  return <Card title={wide ? VERSIONS.title : VERSIONS.count(shown + 1)} label={VERSIONS.dialog} role="dialog" ask>
    {wide ? <>
      <p>{VERSIONS.more}</p>
      <div className="grid grid-cols-3 gap-3">{columns.map(column => <div key={column.name} role="group" aria-label={column.name} className="flex min-w-0 flex-col gap-2">
        <p className="font-semibold text-[#14362a]">{column.name}</p>
        <PartFrame html={column.html} width={asPhone ? 390 : 1280} title={column.name} />
        <div>{column.button}</div>
      </div>)}</div>
    </> : <div role="group" aria-label={VERSIONS.version(shown + 1)} className="flex flex-col gap-2">
      <PartFrame key={versions.options[shown].id} html={versions.options[shown].html} width={390} title={VERSIONS.version(shown + 1)} />
      <div className={ROW}>{use(shown, true)}<button type="button" onClick={() => setAt(shown ? 0 : 1)} className={PILL_QUIET}>{shown ? VERSIONS.previous : VERSIONS.next}</button></div>
      <div className={ROW}><button type="button" disabled={busy} onClick={() => void answer()} className={PILL_QUIET}>{VERSIONS.keepMine}</button></div>
    </div>}
    {busy && <Loader2 aria-label={VERSIONS.saving} className="h-5 w-5 animate-spin text-[#23864f] motion-reduce:animate-none" />}
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
  </Card>;
}

/** No "Stop" until his job is there to be stopped. */
export function MakingCard({ stopping = false, onStop }: { stopping?: boolean; onStop?: () => void }) {
  return <Card title={VERSIONS.making} role="status" busy>
    <p>{VERSIONS.makingMore}</p>
    {onStop && <div className={ROW}><button type="button" disabled={stopping} onClick={onStop} className={PILL_QUIET}>{VERSIONS.stop}</button></div>}
  </Card>;
}
