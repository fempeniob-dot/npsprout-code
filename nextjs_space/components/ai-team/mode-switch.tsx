'use client';
// Agents | Manual. The same account and the same work, two ways to use it.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAiTeam } from './primitives';
import { TEAM_CHANGED } from './team-api';

/** 'standard' is the older name of Manual mode. It is kept in saved settings, so nobody's choice is lost. */
export type WorkMode = 'agents' | 'standard';
export const MODE_LABEL: Record<WorkMode, { short: string; full: string }> = { agents: { short: 'Agents', full: 'Agents mode' }, standard: { short: 'Manual', full: 'Manual mode' } };
export const WORK_MODE_KEY = 'np-work-mode';
const MODE = WORK_MODE_KEY, OPENED = 'np-work-mode-opened';
const HOME: Record<WorkMode, string> = { agents: '/agents', standard: '/dashboard' };
export const modeFor = (pathname: string | null | undefined): WorkMode => (pathname === '/agents' || pathname?.startsWith('/agents/') ? 'agents' : 'standard');

/** Opens the app the way it was last used. Only the first time Home opens in a tab: after that, Home is Home. */
export function useRememberedMode() {
  const pathname = usePathname(), router = useRouter();
  useEffect(() => {
    try {
      const first = !sessionStorage.getItem(OPENED);
      if (first) sessionStorage.setItem(OPENED, '1');
      if (first && pathname === '/dashboard' && !window.location.search && !window.location.hash && localStorage.getItem(MODE) === 'agents') router.replace(HOME.agents);
    } catch { /* storage unavailable: stay where they are */ }
  }, []);
}

/** The Inbox has both ways of working on one page, so its switch stays on that page. */
export const INBOX_HOMES: Record<WorkMode, string> = { agents: '/inbox?view=agents', standard: '/inbox?view=manual' };

export function ModeSwitch({ wide = false, mode: given, homes }: { wide?: boolean; mode?: WorkMode; homes?: Record<WorkMode, string> }) {
  const pathname = usePathname(), mode = given ?? modeFor(pathname), home = homes ?? (pathname === '/inbox' ? INBOX_HOMES : HOME);
  return <nav aria-label="How you want to work" data-mode-switch={mode} className={`flex shrink-0 gap-0.5 rounded-full bg-[#f2f6f2] p-1 ring-1 ring-[#e7e1d6] ${wide ? 'w-full' : ''}`}>
    {(['agents', 'standard'] as const).map(item => <Link key={item} href={home[item]} aria-label={MODE_LABEL[item].full} aria-current={item === mode ? 'page' : undefined} onClick={() => { try { localStorage.setItem(MODE, item); } catch { /* storage unavailable */ } }}
      className={`flex items-center justify-center rounded-full px-3 text-[14px] ${wide ? 'min-h-[44px] flex-1' : 'min-h-[36px]'} font-medium transition focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794] sm:px-5 sm:text-[15px] ${item === mode ? 'bg-[#14362a] text-white' : 'text-[#14362a] hover:bg-white'}`}>{MODE_LABEL[item].short}</Link>)}
  </nav>;
}

export function OkPill() {
  const { state, refresh } = useAiTeam(true, 30000), count = state?.approvals ?? 0;
  useEffect(() => { const changed = () => void refresh(); window.addEventListener(TEAM_CHANGED, changed); return () => window.removeEventListener(TEAM_CHANGED, changed); }, [refresh]);
  return <Link href="/needs-ok" aria-label={`Needs your OK: ${count}`} className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-[#e7e1d6] bg-white px-3 text-[14px] font-medium text-[#14362a] transition hover:bg-[#f2f6f2] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794] sm:px-4 sm:text-[15px]">
    <span className="hidden xl:inline">Needs your OK</span><span className="xl:hidden">Your OK</span>
    <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[13px] font-semibold ${count ? 'bg-[#f6eae2] text-[#8a4a2e]' : 'bg-[#f2f6f2] text-[#5d574f]'}`}>{count}</span>
  </Link>;
}
