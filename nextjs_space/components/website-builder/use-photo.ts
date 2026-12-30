'use client';
// A picture on its way to Webster: chosen, what it is for, where it goes, sent. Nothing leaves the browser
// before a place is chosen. Once he has it, the saved job says how it goes, also after leaving the page.
import { useEffect, useRef, useState } from 'react';
import { refreshJobs } from '@/components/ai-team/use-jobs';
import { PHOTO } from '@/lib/ai-team/builder-words';
import type { JobView } from '@/lib/ai-team/jobs';
import type { PhotoRequest, TaskAnswer, TaskPlace } from '@/lib/website-workspace/contract';
import { preparePhoto } from './photo';

export type Use = PhotoRequest['use'];
export type Spot = { at: TaskPlace; label?: string };
export type PhotoStep =
  | { name: 'preparing' }
  | { name: 'refused'; code: 'type' | 'big' }
  /** `spot` is a part the member had circled already, so there is no question about the place. */
  | { name: 'use'; spot?: Spot }
  | { name: 'place'; use: Use }
  | { name: 'circle'; use: Use }
  | { name: 'sending'; use: Use; label?: string }
  | { name: 'failed'; use: Use; error: string };

export const isPictureJob = (job: Pick<JobView, 'task'>) => job.task === 'photo' || job.task === 'example';

export function usePhoto(websiteId: string | undefined, jobs: JobView[]) {
  const [step, setStep] = useState<PhotoStep | null>(null), [url, setUrl] = useState('');
  const picture = useRef<Blob | null>(null), turn = useRef(0), before = useRef(new Set<string>());
  /** Kept while the page is open, so "Try again" can send the same picture to the same place. */
  const last = useRef<{ blob: Blob; use: Use; spot: Spot } | null>(null);
  const appeared = (list: JobView[]) => list.some(job => isPictureJob(job) && !before.current.has(job.id));

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  // His job is in the list now, and the card follows that.
  useEffect(() => { if (step?.name === 'sending' && appeared(jobs)) { setStep(null); setUrl(''); } }, [jobs, step?.name]);

  const clear = () => { turn.current += 1; picture.current = null; setStep(null); setUrl(''); };
  const choose = async (file: File, spot?: Spot) => {
    const mine = ++turn.current;
    picture.current = null; setUrl(''); setStep({ name: 'preparing' });
    const result = await preparePhoto(file);
    if (mine !== turn.current) return;
    if (!result.ok) { setStep({ name: 'refused', code: result.code }); return; }
    picture.current = result.blob; setUrl(URL.createObjectURL(result.blob)); setStep({ name: 'use', spot });
  };
  const send = async (use: Use, spot: Spot) => {
    const blob = picture.current || last.current?.blob;
    if (!blob || !websiteId) return;
    const mine = ++turn.current;
    last.current = { blob, use, spot }; before.current = new Set(jobs.map(job => job.id));
    setStep({ name: 'sending', use, label: spot.label });
    const form = new FormData();
    form.set('photo', blob, blob.type === 'image/png' ? 'photo.png' : 'photo.jpg');
    form.set('request', JSON.stringify({ websiteId, use, at: spot.at } satisfies PhotoRequest));
    try {
      const response = await fetch('/api/website-workspace/photo', { method: 'POST', body: form });
      const answer: TaskAnswer = await response.json();
      if (mine !== turn.current) return;
      if (answer.ok) { await refreshJobs(); return; }
      if (answer.code === 'type' || answer.code === 'big') { picture.current = null; setUrl(''); setStep({ name: 'refused', code: answer.code }); }
      else setStep({ name: 'failed', use, error: answer.error });
    } catch {
      // The connection broke. If the picture arrived, its job is there.
      const list = await refreshJobs();
      if (mine === turn.current && !appeared(list)) setStep({ name: 'failed', use, error: PHOTO.unsure });
    }
  };
  /** False when the picture is not here any more, so the server has to try the job again. */
  const resend = (use: Use) => {
    if (last.current?.use !== use) return false;
    picture.current = last.current.blob;
    void send(use, last.current.spot);
    return true;
  };
  return {
    step, url, choose, send, clear, resend,
    ask: (use: Use) => setStep({ name: 'place', use }),
    circle: (use: Use) => setStep({ name: 'circle', use }),
    forget: () => { last.current = null; },
  };
}
