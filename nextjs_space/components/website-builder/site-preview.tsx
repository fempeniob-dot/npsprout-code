'use client';
// The saved draft, drawn exactly as visitors would see it, with a pen on top. Scripts, forms and embeds are off.
import { useCallback, useEffect, useRef, useState } from 'react';
import { previewPolicy } from '@/components/ai-team/website-draft-preview';
import type { ReadySite } from '@/lib/ai-team/workspace-site';
import { REF_ATTRIBUTE } from '@/lib/visual-builder/ref-attribute';
import { pickPart, type Box, type Pick, type Point } from '@/lib/visual-builder/pen';
import { BUILDER } from '@/lib/ai-team/builder-words';

const PHONE = 390, COMPUTER = 1280, NARROW = 700;
type Mark = { ref: string; label: string };
type Props = {
  /** Show the real page as wide as a phone, also where there is room for a computer's. */
  asPhone?: boolean;
  site: ReadySite; drawing: boolean; showStroke: boolean; mark: Mark | null;
  onDrawn: (pick: Pick | null) => void; onPage: (id: string) => void;
};

export default function SitePreview({ site, asPhone = false, drawing, showStroke, mark, onDrawn, onPage }: Props) {
  const stage = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [stroke, setStroke] = useState<Point[]>([]);
  const [outline, setOutline] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [loads, setLoads] = useState(0);
  const pen = useRef<{ id: number; points: Point[] } | null>(null), seen = useRef({ pageId: '', y: 0 });

  const phone = asPhone || (size.width > 0 && size.width < NARROW);
  const width = phone ? PHONE : Math.max(COMPUTER, size.width), scale = size.width ? Math.min(1, size.width / width) : 1;
  const left = Math.max(0, (size.width - width * scale) / 2);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const clear = useCallback(() => { pen.current = null; setStroke([]); }, []);
  // A stroke only means something over the exact view it was drawn on.
  useEffect(clear, [clear, width, scale, site.pageId, site.revision]);
  useEffect(() => { if (drawing) clear(); }, [clear, drawing]);

  const find = useCallback((ref: string) => Array.from(frame.current?.contentDocument?.querySelectorAll<HTMLElement>(`[${REF_ATTRIBUTE}]`) || []).find(element => element.getAttribute(REF_ATTRIBUTE) === ref), []);
  const place = useCallback(() => {
    const element = mark && find(mark.ref);
    if (!element) { setOutline(null); return; }
    const box = element.getBoundingClientRect();
    setOutline({ x: box.left * scale, y: box.top * scale, width: box.width * scale, height: box.height * scale });
  }, [find, mark?.ref, scale]);
  useEffect(place, [place, loads, size, width]);
  // A part picked from the list, or just changed, may be further down the page.
  useEffect(() => {
    const element = mark && find(mark.ref), view = frame.current?.contentWindow;
    if (!element || !view) return;
    const box = element.getBoundingClientRect();
    if (box.bottom > 40 && box.top < view.innerHeight - 40) return;
    view.scrollTo({ top: Math.max(0, box.top + view.scrollY - 60), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [find, mark?.ref, mark?.label, loads]);

  const moved = useRef(() => {}); moved.current = () => { clear(); place(); };
  const loaded = () => {
    const doc = frame.current?.contentDocument, view = frame.current?.contentWindow;
    if (!doc || !view) return;
    view.scrollTo(0, seen.current.pageId === site.pageId ? seen.current.y : 0);
    seen.current = { pageId: site.pageId, y: view.scrollY };
    view.addEventListener('scroll', () => { seen.current.y = view.scrollY; moved.current(); });
    doc.addEventListener('click', event => {
      const link = (event.target as Element).closest?.('a');
      if (!link) return;
      event.preventDefault();
      const href = link.getAttribute('href') || '', page = href.startsWith('#vb-page:') ? href.slice(9).split('#')[0] : '';
      if (page && site.pages.some(item => item.id === page)) onPage(page);
      else if (/^#[^#]/.test(href) && !page) doc.getElementById(href.slice(1))?.scrollIntoView();
    }, true);
    doc.addEventListener('submit', event => event.preventDefault(), true);
    // Pictures and fonts arrive after the page does and move things, so the outline follows them.
    if (doc.body) { const observer = new ResizeObserver(() => moved.current()); observer.observe(doc.body); }
    setLoads(count => count + 1);
  };

  const boxes = (): Box[] => {
    const at = new Map(site.parts.map(part => [part.ref, part])), doc = frame.current?.contentDocument;
    return !doc ? [] : Array.from(doc.querySelectorAll<HTMLElement>(`[${REF_ATTRIBUTE}]`)).flatMap(element => {
      const part = at.get(element.getAttribute(REF_ATTRIBUTE) || '');
      if (!part) return [];
      let box = element.getBoundingClientRect();
      // A short line sits in a box as wide as the page. What people circle is the words.
      if (part.leaf && element.tagName !== 'IMG') { const range = doc.createRange(); range.selectNodeContents(element); const words = range.getBoundingClientRect(); if (words.width && words.height) box = words; }
      return [{ ref: part.ref, parent: part.parent, section: part.section, leaf: part.leaf, x: box.left * scale, y: box.top * scale, width: box.width * scale, height: box.height * scale }];
    });
  };
  const point = (event: React.PointerEvent): Point => { const box = event.currentTarget.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  const start = (event: React.PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId);
    pen.current = { id: event.pointerId, points: [point(event)] }; setStroke(pen.current.points);
  };
  const draw = (event: React.PointerEvent) => {
    if (pen.current?.id !== event.pointerId) return;
    pen.current.points = [...pen.current.points, point(event)]; setStroke(pen.current.points);
  };
  const stop = (event: React.PointerEvent) => {
    if (pen.current?.id !== event.pointerId) return;
    const { points } = pen.current; pen.current = null;
    const pick = pickPart(points, boxes());
    if (!pick) setStroke([]);
    onDrawn(pick);
  };

  return <div ref={stage} className="relative min-h-[220px] flex-1 overflow-hidden rounded-[14px] border border-[#e7e1d6] bg-white">
    <iframe ref={frame} title={`${BUILDER.yourWebsite}: ${site.pages.find(page => page.id === site.pageId)?.name || ''}`} sandbox="allow-same-origin" onLoad={loaded}
      srcDoc={site.html.replace(/<script>[\s\S]*?<\/script>/g, '').replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${previewPolicy}">`)}
      className="absolute top-0 origin-top-left border-0 bg-white" style={{ left, width, height: size.height ? size.height / scale : '100%', transform: `scale(${scale})` }} />
    <div aria-hidden data-pen={drawing ? 'on' : 'off'} className={`absolute inset-y-0 overflow-hidden ${drawing ? 'cursor-crosshair touch-none select-none' : 'pointer-events-none'}`} style={{ left, width: width * scale }}
      onPointerDown={drawing ? start : undefined} onPointerMove={drawing ? draw : undefined} onPointerUp={drawing ? stop : undefined} onPointerCancel={drawing ? clear : undefined}
      onWheel={drawing ? event => frame.current?.contentWindow?.scrollBy(0, event.deltaY / scale) : undefined}>
      {outline && mark && <div className="absolute rounded-[10px] border-[3px] border-[#23864f]" style={{ left: Math.max(2, outline.x - 6), top: outline.y - 6, width: Math.min(outline.width + 12, width * scale - Math.max(2, outline.x - 6) - 2), height: outline.height + 12 }}>
        <span className="absolute right-2 top-0 max-w-full truncate rounded-b-lg bg-[#1c6d41] px-2.5 py-0.5 text-[13px] font-semibold text-white">{mark.label}</span>
      </div>}
      {(drawing || showStroke) && stroke.length > 1 && <svg className="absolute inset-0 h-full w-full overflow-visible"><polyline points={stroke.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} fill="none" stroke="#a35a3b" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" /></svg>}
    </div>
  </div>;
}
