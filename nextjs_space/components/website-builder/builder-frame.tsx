'use client';
// The frame of the website builder, and nothing else: header, agents, conversation, preview.
// From the approved design 2026-12-30_graphic-artist_ui_website-builder-simple.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronDown, Loader2, Menu, SlidersHorizontal } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { LINK, PILL } from '@/components/ai-team/change-card';
import { AgentAvatar } from '@/components/ai-team/primitives';
import { AI_AGENTS, STATUS_LABEL, type AiAgent, type AiAgentStatus } from '@/lib/ai-team/agents';
import { BUILDER, SETTINGS } from '@/lib/ai-team/builder-words';

/** True when the conversation and the preview fit side by side. */
export function useSideBySide() {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)'), fit = () => setWide(media.matches);
    fit(); media.addEventListener('change', fit);
    return () => media.removeEventListener('change', fit);
  }, []);
  return wide;
}

type Id = AiAgent['id'];
type Agents = { agent: AiAgent; statusOf: (id: Id) => AiAgentStatus; onAgent: (id: Id) => void };
const FOCUS = 'focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794]';
const EDGE = 'border-[#14362a]/55 bg-white text-[#14362a] hover:bg-[#f2f6f2]';
const TEAM = AI_AGENTS.filter(item => !item.standby);
/** The words come from the app's own status, never typed in for one agent. */
const said = (id: Id, status: AiAgentStatus) => (id === 'sage' && status === 'ready' ? 'Team lead' : STATUS_LABEL[status]);
const tone = (status: AiAgentStatus) => (status === 'working' ? 'font-medium text-[#1c6d41]' : status === 'needs_approval' ? 'text-[#8a4a2e]' : 'text-[#6b655c]');

function AgentList({ agent, statusOf, onAgent }: Agents) {
  return <nav aria-label={BUILDER.agents} className="flex w-[104px] shrink-0 flex-col gap-2 overflow-y-auto px-2 py-4">
    {TEAM.map(item => {
      const status = statusOf(item.id), on = item.id === agent.id;
      return <button key={item.id} type="button" aria-current={on || undefined} disabled={!item.available} onClick={() => onAgent(item.id)} className={`flex flex-col items-center rounded-[14px] py-2 text-[14px] font-medium leading-[1.35] text-[#14362a] ${FOCUS} ${on ? 'bg-[#e6f1ea]' : 'enabled:hover:bg-[#f2f6f2]'}`}>
        <AgentAvatar agent={item} size={46} dim={!item.available} />{item.name}<span className={`text-[13px] font-normal ${tone(status)}`}>{said(item.id, status)}</span>
      </button>;
    })}
  </nav>;
}

/** A list behind one button: open or closed, closed with Escape or by pressing elsewhere. */
function usePopup() {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', escape); };
  }, [open]);
  /** A choice closes the list and leaves the focus on its button. */
  const pick = (choose: () => void) => { setOpen(false); choose(); button.current?.focus(); };
  return { open, setOpen, box, button, pick };
}

const POPUP = 'absolute z-40 rounded-[20px] border border-[#e7e1d6] bg-white p-2 shadow-[0_12px_32px_-8px_rgba(31,28,22,.35)]';

/** The same list on a phone, behind one button. A plain list of buttons. */
function AgentPicker({ agent, statusOf, onAgent }: Agents) {
  const { open, setOpen, box, button, pick } = usePopup();
  return <div ref={box} className="shrink-0">
    <button ref={button} type="button" aria-label={BUILDER.picker(agent.name)} aria-expanded={open} onClick={() => setOpen(value => !value)} className={`${PILL} ${EDGE} !gap-1 !pl-[5px] !pr-2.5`}><AgentAvatar agent={agent} size={34} /><ChevronDown aria-hidden className="h-5 w-5" /></button>
    {open && <div role="group" aria-label={BUILDER.agents} className={`${POPUP} inset-x-2.5 top-[62px]`}>
      {TEAM.map(item => {
        const status = statusOf(item.id), on = item.id === agent.id;
        return <button key={item.id} type="button" aria-current={on || undefined} disabled={!item.available} onClick={() => pick(() => onAgent(item.id))} className={`flex min-h-[56px] w-full items-center gap-3 rounded-[14px] px-3 py-1 text-left text-[16px] font-medium text-[#14362a] ${FOCUS} ${on ? 'bg-[#e6f1ea]' : ''}`}>
          <AgentAvatar agent={item} size={40} dim={!item.available} />{item.name}<span className={`ml-auto text-[14px] font-normal ${tone(status)}`}>{said(item.id, status)}</span>
        </button>;
      })}
    </div>}
  </div>;
}

/** The website's pages, and the way into its settings. */
function PageMenu({ pages, pageId, onPage, onSettings }: { pages: { id: string; name: string }[]; pageId: string; onPage: (id: string) => void; onSettings?: () => void }) {
  const { open, setOpen, box, button, pick } = usePopup();
  const current = pages.find(page => page.id === pageId) || pages[0];
  const ITEM = `flex min-h-[48px] w-full items-center gap-3 rounded-[14px] px-3 py-1 text-left text-[16px] font-medium text-[#14362a] ${FOCUS}`;
  return <div ref={box} className="min-w-0 lg:relative">
    <button ref={button} type="button" aria-label={`${BUILDER.page}: ${current.name}`} aria-expanded={open} onClick={() => setOpen(value => !value)} className={`${PILL} ${EDGE} !min-w-0 max-w-[220px] !gap-1.5 font-medium max-lg:!px-3`}><span className="truncate">{current.name}</span><ChevronDown aria-hidden className="h-5 w-5 shrink-0" /></button>
    {open && <div role="group" aria-label={BUILDER.page} className={`${POPUP} max-h-[60vh] overflow-y-auto max-lg:inset-x-2.5 max-lg:top-[62px] lg:left-0 lg:top-[50px] lg:w-[280px]`}>
      {pages.map(page => <button key={page.id} type="button" aria-current={page.id === current.id || undefined} onClick={() => pick(() => onPage(page.id))} className={`${ITEM} [overflow-wrap:anywhere] ${page.id === current.id ? 'bg-[#e6f1ea]' : 'hover:bg-[#f2f6f2]'}`}>{page.name}</button>)}
      {onSettings && <div className="mt-1.5 border-t border-[#e7e1d6] pt-1.5"><button type="button" onClick={() => pick(onSettings)} className={`${ITEM} hover:bg-[#f2f6f2]`}><SlidersHorizontal aria-hidden className="h-5 w-5 shrink-0" />{SETTINGS.menu}</button></div>}
    </div>}
  </div>;
}

export type Strip = { busy: boolean; text: string };
type Website = {
  pages: { id: string; name: string }[]; pageId: string; onPage: (id: string) => void; onSettings?: () => void;
  status: string; live: { show: boolean; strong: boolean; disabled: boolean; press: () => void };
  strip: Strip | null; onSite: () => void;
  chat: ReactNode; preview: ReactNode;
};
/** Either the website with its conversation, or a page of its own inside the same frame. */
type Props = Agents & { wide: boolean } & (Website & { page?: undefined; pageLabel?: undefined; onBack?: undefined } | Partial<Website> & { page: ReactNode; pageLabel?: string; onBack?: () => void });

export default function BuilderFrame(props: Props) {
  const { wide, agent, statusOf, onAgent } = props;
  const { pages = [], pageId = '', onPage = () => {}, status = '', live, strip = null, onSite, chat, preview } = props;
  const his = agent.id === 'webster', site = wide || his, team = { agent, statusOf, onAgent };
  return <div data-website-builder className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[#faf8f4] text-[16px] text-[#2b2824]">
    <header className="flex h-14 shrink-0 items-center gap-1.5 border-b border-[#e7e1d6] px-2.5 lg:h-[60px] lg:gap-3 lg:px-4">
      <button type="button" aria-label={BUILDER.menu} onClick={() => window.dispatchEvent(new Event(OPEN_MENU))} className={`${PILL} ${EDGE} w-11 shrink-0 !px-0`}><Menu aria-hidden className="h-5 w-5" /></button>
      {wide ? <BrandLogo className="h-7 w-auto shrink-0" /> : <AgentPicker {...team} />}
      {props.page !== undefined ? props.onBack && <button type="button" onClick={props.onBack} className={`${PILL} ${EDGE} shrink-0 font-medium`}><ArrowLeft aria-hidden className="h-5 w-5" />{SETTINGS.back}</button>
        : site && !!pages.length && <PageMenu pages={pages} pageId={pageId} onPage={onPage} onSettings={props.onSettings} />}
      <span className="flex-1" />
      {/* Always in the page, so a screen reader hears it change. A phone has no room to show it. */}
      <span role="status" className={wide ? (status ? 'shrink-0 rounded-full bg-[#f6eae2] px-3 py-1 text-[14px] font-medium text-[#7a4129]' : '') : 'sr-only'}>{status}</span>
      {live?.show && <button type="button" disabled={live.disabled} onClick={live.press} className={`${PILL} shrink-0 whitespace-nowrap font-medium max-lg:!px-[13px] ${live.strong ? 'border-[#23864f] bg-[#23864f] text-white hover:bg-[#1c6d41]' : EDGE}`}>{BUILDER.live}</button>}
    </header>
    <main className="flex min-h-0 flex-1 max-lg:flex-col">
      {wide && <AgentList {...team} />}
      {props.page !== undefined ? <section aria-label={props.pageLabel || SETTINGS.title} data-page-agent-ignore className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#f2f6f2] px-3 pb-6 pt-4 lg:border-l lg:border-[#e7e1d6] lg:px-8 lg:pt-7">{props.page}</section> : <>
        <section aria-label={BUILDER.talk(agent.name)} className={`flex min-h-0 min-w-0 flex-col ${wide ? 'w-[360px] shrink-0 border-x border-[#e7e1d6]' : his ? 'order-last shrink-0' : 'flex-1'}`}>
          {wide && <div className="flex shrink-0 items-center gap-2 border-b border-[#e7e1d6] px-4 py-2.5"><AgentAvatar agent={agent} size={32} /><b className="font-semibold">{agent.name}</b></div>}
          {!wide && !his && <div role="status" className={strip ? 'mx-2.5 mt-2.5 flex shrink-0 items-center gap-2.5 rounded-[14px] border border-[#e7e1d6] bg-white py-2 pl-3.5 pr-2 text-[15px]' : 'sr-only'}>
            {strip && <>{strip.busy && <Loader2 aria-hidden className="h-5 w-5 shrink-0 animate-spin text-[#23864f] motion-reduce:animate-none" />}<span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{strip.text}</span><button type="button" onClick={onSite} className={`${LINK} shrink-0 px-2`}>{BUILDER.see}</button></>}
          </div>}
          {chat}
        </section>
        <section aria-label={BUILDER.yourWebsite} data-page-agent-ignore className={`min-h-0 min-w-0 flex-1 flex-col gap-2 bg-[#f2f6f2] px-2.5 pb-2.5 pt-2 lg:gap-3 lg:px-5 lg:pb-5 lg:pt-3 ${site ? 'flex' : 'hidden'}`}>{preview}</section>
      </>}
    </main>
  </div>;
}
/** The app's own menu opens on this: while the website is on screen there is no other header. */
export const OPEN_MENU = 'np:open-menu';
