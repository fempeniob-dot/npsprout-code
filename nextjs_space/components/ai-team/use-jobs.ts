'use client';
// One shared list of what the agents are doing, read from the server, so every open screen says the same
// and a page that was closed picks it up again.
import { useEffect, useSyncExternalStore } from 'react';
import type { AiAgent } from '@/lib/ai-team/agents';
import { isActive, needsLook, type JobView } from '@/lib/ai-team/jobs';
import { TEAM_CHANGED, teamChanged } from './team-api';

const BUSY_MS = 2500, QUIET_MS = 20_000;
let jobs: JobView[] = [], reading: Promise<JobView[]> | null = null, again = false, users = 0, timer: ReturnType<typeof setTimeout> | undefined, looked = 0;
const none: JobView[] = [], listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

function accept(next: JobView[]) {
  const key = (list: JobView[]) => list.map(job => `${job.id}:${job.state}`).join();
  const moved = key(next) !== key(jobs);
  if (JSON.stringify(next) !== JSON.stringify(jobs)) { jobs = next; listeners.forEach(listener => listener()); }
  // Statuses, the preview and the open chats read again only when a job started or ended.
  if (moved) teamChanged({ source: 'jobs' });
}
export async function refreshJobs(): Promise<JobView[]> {
  if (reading) { again = true; return reading; }
  const read = async () => {
    try {
      do {
        again = false;
        const response = await fetch('/api/ai-team/jobs', { cache: 'no-store' });
        if (response.status === 401) { accept([]); break; }
        if (response.ok) accept((await response.json()).jobs);
      } while (again);
      // The server that had this work went away. Ask once in a while, never in a tight loop.
      if (needsLook(jobs) && Date.now() - looked > 10_000) { looked = Date.now(); await act('look'); }
    } catch { /* offline: keep what is known and try again */ }
    return jobs;
  };
  reading = read().finally(() => { reading = null; });
  return reading;
}
/** False when the server says it was too late, for example to cancel a request that already started. */
export async function act(action: 'look' | 'cancel' | 'again' | 'seen', id?: string): Promise<boolean | null> {
  try {
    const response = await fetch('/api/ai-team/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, id }) });
    const data = await response.json();
    if (Array.isArray(data.jobs)) accept(data.jobs);
    return data.ok === true;
  } catch { return null; }
}

function tick() {
  clearTimeout(timer);
  if (!users) return;
  timer = setTimeout(() => { if (document.visibilityState === 'visible') void refreshJobs().then(tick); else tick(); }, jobs.some(isActive) ? BUSY_MS : QUIET_MS);
}
const changed = (event: Event) => { if ((event as CustomEvent).detail?.source !== 'jobs') void refreshJobs().then(tick); };
const back = () => { if (document.visibilityState === 'visible') void refreshJobs().then(tick); };

export function useJobs(): JobView[] {
  useEffect(() => {
    users += 1;
    if (users === 1) { window.addEventListener(TEAM_CHANGED, changed); document.addEventListener('visibilitychange', back); void refreshJobs().then(tick); }
    return () => { users -= 1; if (!users) { clearTimeout(timer); window.removeEventListener(TEAM_CHANGED, changed); document.removeEventListener('visibilitychange', back); } };
  }, []);
  return useSyncExternalStore(subscribe, () => jobs, () => none);
}

// Whose result is on screen right now. A notice about it would tell the member what they are already reading.
const watched = new Map<AiAgent['id'], number>();
export const isWatched = (id: AiAgent['id']) => (watched.get(id) || 0) > 0 && document.visibilityState === 'visible';
export function useWatching(id: AiAgent['id'], on: boolean) {
  useEffect(() => {
    if (!on) return;
    watched.set(id, (watched.get(id) || 0) + 1);
    listeners.forEach(listener => listener());
    return () => { watched.set(id, (watched.get(id) || 1) - 1); };
  }, [id, on]);
}
