'use client';
// The member's real website beside the conversation. It shows what visitors see, and moves to what just changed.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader2, Monitor, Pencil, Smartphone } from 'lucide-react';
import { previewPolicy } from './website-draft-preview';
import { CARD, LINK, PILL_GO } from './change-card';
import { TEAM_CHANGED } from './team-api';
import { BUILDER } from '@/lib/ai-team/builder-words';

type Site = { websiteId: string; pageId: string; live: boolean; stamp: string; unpublished: boolean; publicPath: string; editorUrl: string; pages: { id: string; name: string }[]; html: string };
const PHONE = 390, COMPUTER = 1280;

export default function LiveWebsite({ working = false, active = true, className = '' }: { working?: boolean; active?: boolean; className?: string }) {
  const [site, setSite] = useState<Site | null>(null);
  const [missing, setMissing] = useState(false), [error, setError] = useState('');
  const [pageId, setPageId] = useState('');
  const [phone, setPhone] = useState(false);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const frame = useRef<HTMLIFrameElement>(null), stage = useRef<HTMLDivElement>(null);
  const latest = useRef<Site | null>(null), seen = useRef<{ pageId: string; parts: Record<string, string> }>({ pageId: '', parts: {} }), offset = useRef(0);

  const read = useCallback(async (signal?: AbortSignal) => {
    if (document.visibilityState === 'hidden') return;
    try {
      const query = new URLSearchParams({ format: 'json', view: 'live' });
      if (pageId) query.set('pageId', pageId);
      const old = latest.current;
      if (old && (!pageId || old.pageId === pageId)) query.set('since', `${old.stamp}:${old.pageId}`);
      const response = await fetch(`/agent-website-preview?${query}`, { cache: 'no-store', signal });
      const data = await response.json();
      if (signal?.aborted) return;
      if (response.status === 404) { latest.current = null; setSite(null); setMissing(true); setError(''); return; }
      if (!response.ok) throw new Error(data.error);
      setMissing(false); setError('');
      const next = data.unchanged && old ? { ...old, ...data } : data;
      latest.current = next;
      if (!data.unchanged || old?.unpublished !== data.unpublished) setSite(next);
    } catch (cause) {
      if (signal?.aborted) return;
      // Never leave private output on screen after access is lost, or show an old page as the current one.
      latest.current = null; setSite(null); setError((cause instanceof Error && cause.message) || "I couldn't load your website.");
    }
  }, [pageId]);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController(), run = () => void read(controller.signal);
    run();
    const timer = window.setInterval(run, 6000);
    window.addEventListener(TEAM_CHANGED, run); document.addEventListener('visibilitychange', run);
    return () => { controller.abort(); window.clearInterval(timer); window.removeEventListener(TEAM_CHANGED, run); document.removeEventListener('visibilitychange', run); };
  }, [active, read]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setBox({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(element);
    return () => observer.disconnect();
  }, [!!site]);

  const loaded = () => {
    const doc = frame.current?.contentDocument, view = frame.current?.contentWindow;
    if (!doc || !view || !site) return;
    const parts = Array.from(doc.querySelectorAll<HTMLElement>('section[id],header[id],footer[id],main[id]'));
    const samePage = seen.current.pageId === site.pageId;
    const changed = samePage ? parts.find(part => seen.current.parts[part.id] !== part.outerHTML) : undefined;
    seen.current = { pageId: site.pageId, parts: Object.fromEntries(parts.map(part => [part.id, part.outerHTML])) };
    view.scrollTo(0, samePage ? offset.current : 0);
    view.addEventListener('scroll', () => { offset.current = view.scrollY || 0; });
    if (changed) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      view.scrollTo({ top: Math.max(0, changed.getBoundingClientRect().top + view.scrollY - 60), behavior: calm ? 'auto' : 'smooth' });
      changed.style.outline = '4px solid #23864F'; changed.style.outlineOffset = '-4px';
      window.setTimeout(() => { changed.style.outline = ''; changed.style.outlineOffset = ''; }, 3500);
    }
    // The page itself runs no scripts or forms; the only links that work here are the ones to its own pages.
    doc.addEventListener('click', event => {
      const link = (event.target as Element).closest?.('a');
      if (!link) return;
      event.preventDefault();
      const href = link.getAttribute('href') || '';
      if (href.startsWith('#vb-page:') && site.pages.some(page => page.id === href.slice(9))) setPageId(href.slice(9));
      else if (href.startsWith('#') && href.length > 1) doc.getElementById(href.slice(1))?.scrollIntoView();
    }, true);
    doc.addEventListener('submit', event => event.preventDefault(), true);
  };

  const width = phone ? PHONE : Math.max(COMPUTER, box.width), scale = box.width ? Math.min(1, box.width / width) : 1;
  const note = working ? 'Your team is working on it' : !site ? '' : !site.live ? 'Not online yet. Only you can see this.' : site.unpublished ? 'Live. Visitors see this. You also have saved changes that are not public yet.' : 'Live. Visitors see this.';
  const icon = 'flex h-11 w-11 items-center justify-center rounded-full border transition focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794]';
  return <section aria-label="Your website" data-live-website={site?.stamp || ''} className={`flex min-h-0 min-w-0 flex-col gap-3 ${className}`}>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-[22px] font-medium leading-tight tracking-[-0.02em] text-[#14362a]">Your website</h2>
        <p role="status" className="flex min-h-[22px] items-center gap-2 text-[14px] text-[#5d574f]">{working && <Loader2 aria-hidden className="h-4 w-4 animate-spin text-[#23864f] motion-reduce:animate-none" />}{note}</p>
      </div>
      {site && <div className="flex items-center gap-2">
        {site.pages.length > 1 && <label className="relative"><span className="sr-only">Page</span><select value={site.pageId} onChange={event => setPageId(event.target.value)} className="h-11 max-w-[150px] rounded-full border border-[#c9d3cb] bg-white pl-4 pr-8 text-[15px] text-[#14362a] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794]">{site.pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}</select></label>}
        <button type="button" aria-label="See it on a computer" aria-pressed={!phone} onClick={() => setPhone(false)} className={`${icon} hidden md:flex ${phone ? 'border-[#c9d3cb] bg-white text-[#5d574f]' : 'border-[#14362a] bg-[#14362a] text-white'}`}><Monitor className="h-[18px] w-[18px]" /></button>
        <button type="button" aria-label="See it on a phone" aria-pressed={phone} onClick={() => setPhone(true)} className={`${icon} hidden md:flex ${phone ? 'border-[#14362a] bg-[#14362a] text-white' : 'border-[#c9d3cb] bg-white text-[#5d574f]'}`}><Smartphone className="h-[18px] w-[18px]" /></button>
      </div>}
    </div>
    <div ref={stage} className={`${CARD} relative min-h-[320px] flex-1 overflow-hidden`}>
      {site && <iframe ref={frame} title="Your website" sandbox="allow-same-origin" onLoad={loaded}
        srcDoc={site.html.replace(/<script>[\s\S]*?<\/script>/g, '').replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${previewPolicy}">`)}
        className="absolute left-1/2 top-0 origin-top border-0 bg-white" style={{ width, height: box.height ? box.height / scale : '100%', transform: `translateX(-50%) scale(${scale})` }} />}
      {!site && <div className="grid h-full place-items-center p-8 text-center">
        {missing ? <div className="max-w-[340px] space-y-4"><p className="text-[16px] text-[#2b2824]">You don't have a website yet. Start it once, and your team can change it from here.</p><a href="/my-website" className={PILL_GO}>Start my website</a></div>
          : error ? <div className="space-y-3"><p role="alert" className="text-[15px] text-[#8a4a2e]">{error}</p><button type="button" onClick={() => void read()} className={LINK}>Try again</button></div>
            : <Loader2 aria-label="Loading your website" className="h-6 w-6 animate-spin text-[#23864f] motion-reduce:animate-none" />}
      </div>}
    </div>
    {site && <div className="flex flex-wrap items-center gap-x-6">
      {site.live && <a href={site.publicPath} target="_blank" rel="noopener noreferrer" className={`${LINK} gap-2`}><ExternalLink className="h-4 w-4" />Open your website</a>}
      <a href="/my-website" className={`${LINK} gap-2`}><Pencil className="h-4 w-4" />{BUILDER.edit}</a>
    </div>}
  </section>;
}
