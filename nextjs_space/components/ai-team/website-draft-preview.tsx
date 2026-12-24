'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { validPreviewHint } from '@/lib/ai-team/website-preview';
import styles from './agent-workspace.module.css';
type Draft = { websiteId: string; revision: number; pageId: string; pages: { id: string; name: string }[]; html: string };
const previewPolicy = "default-src 'none'; img-src https: data: 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; media-src https:; frame-src 'none'; script-src 'none'; form-action 'none'; base-uri 'none'";
/** A read-only projection of the authoritative saved draft, never a second editor or task runner. */
export default function WebsiteDraftPreview({ websiteId, taskId, active = true }: { websiteId?: string; taskId?: string; active?: boolean }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [phone, setPhone] = useState(false);
  const [target, setTarget] = useState({ pageId: '', sectionId: '' });
  const [sections, setSections] = useState<{ id: string; name: string }[]>([]);
  const [refresh, setRefresh] = useState(0);
  const iframe = useRef<HTMLIFrameElement>(null);
  const latest = useRef<Draft | null>(null);
  const pinned = useRef(websiteId);
  const priorSections = useRef<Record<string, string>>({});
  const priorPage = useRef('');
  const scrollOffset = useRef(0);
  useEffect(() => {
    pinned.current = websiteId; latest.current = null; priorSections.current = {}; priorPage.current = '';
    setDraft(null); setError(''); setSections([]); setTarget({ pageId: '', sectionId: '' });
  }, [websiteId, taskId]);
  useEffect(() => {
    if (!taskId) return;
    const hint = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || !validPreviewHint(event.data, taskId, pinned.current)) return;
      const source = Array.from(document.querySelectorAll<HTMLIFrameElement>('iframe[data-agent-execution-frame]'))
        .find(frame => frame.contentWindow === event.source && new URL(frame.src, window.location.href).searchParams.get('agent-execution') === taskId);
      if (!source) return;
      pinned.current = event.data.websiteId;
      setTarget({ pageId: event.data.pageId, sectionId: event.data.sectionId });
      setRefresh(value => value + 1);
    };
    window.addEventListener('message', hint);
    return () => window.removeEventListener('message', hint);
  }, [taskId]);
  useEffect(() => {
    if (!active) return;
    let disposed = false, pending = false;
    const controller = new AbortController();
    const read = async () => {
      if (pending || document.visibilityState === 'hidden') return;
      pending = true;
      try {
        const query = new URLSearchParams({ format: 'json' });
        if (pinned.current) query.set('websiteId', pinned.current);
        if (target.pageId) query.set('pageId', target.pageId);
        const old = latest.current;
        if (old && (!target.pageId || old.pageId === target.pageId)) query.set('since', String(old.revision));
        const response = await fetch(`/agent-website-preview?${query}`, { cache: 'no-store', signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Saved draft unavailable. Retry to check the latest revision.');
        if (disposed) return;
        if ((pinned.current && data.websiteId !== pinned.current) || (target.pageId && data.pageId !== target.pageId) || !Number.isSafeInteger(data.revision)) throw new Error('The preview response does not match this selected draft.');
        if (data.unchanged) {
          if (!old || data.revision !== old.revision || data.pageId !== old.pageId) throw new Error('The saved preview could not be confirmed.');
        } else {
          if (typeof data.html !== 'string' || !Array.isArray(data.pages)) throw new Error('The saved preview response is incomplete.');
          pinned.current = data.websiteId; latest.current = data; setDraft(data);
        }
        setError('');
      } catch (err) {
        if (disposed) return;
        console.error('[WebsiteDraftPreview]', err);
        // Never keep private output visible after access loss, or present stale HTML as current.
        latest.current = null; setDraft(null); setSections([]);
        setError(err instanceof Error ? err.message : 'Saved draft unavailable.');
      } finally { pending = false; }
    };
    void read();
    const timer = window.setInterval(() => void read(), 5000);
    const visible = () => { if (document.visibilityState === 'visible') void read(); };
    document.addEventListener('visibilitychange', visible);
    return () => { disposed = true; controller.abort(); window.clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [active, websiteId, taskId, target.pageId, refresh]);
  const scrollToSection = useCallback((id: string) => {
    const element = iframe.current?.contentDocument?.getElementById(id);
    if (element) iframe.current?.contentWindow?.scrollTo({ top: Math.max(0, element.getBoundingClientRect().top + (iframe.current.contentWindow?.scrollY || 0) - 8), behavior: 'instant' });
  }, []);
  useEffect(() => { if (target.sectionId) scrollToSection(target.sectionId); }, [target.sectionId, scrollToSection]);
  const loaded = () => {
    const doc = iframe.current?.contentDocument;
    if (!doc || !draft) return;
    const elements = Array.from(doc.querySelectorAll<HTMLElement>('section[id],header[id],footer[id],main[id]'));
    const current = Object.fromEntries(elements.map(el => [el.id, el.outerHTML]));
    const changed = priorPage.current === draft.pageId ? elements.find(el => priorSections.current[el.id] !== el.outerHTML)?.id : undefined;
    const scroll = priorPage.current === draft.pageId ? scrollOffset.current : 0;
    iframe.current?.contentWindow?.addEventListener('scroll', () => { scrollOffset.current = iframe.current?.contentWindow?.scrollY || 0; });
    setSections(elements.map(el => ({ id: el.id, name: (el.querySelector('h1,h2,h3')?.textContent || el.getAttribute('aria-label') || el.id).slice(0,100) })));
    priorSections.current = current; priorPage.current = draft.pageId;
    if (target.sectionId || changed) scrollToSection(target.sectionId || changed!);
    else iframe.current?.contentWindow?.scrollTo(0, scroll);
    // Sandbox disables scripts/forms/popups; these parent-installed handlers allow only draft page/anchor navigation.
    doc.addEventListener('click', event => {
      const link = (event.target as Element).closest?.('a');
      if (!link) return;
      event.preventDefault();
      const href = link.getAttribute('href') || '';
      if (href.startsWith('#vb-page:') && draft.pages.some(page => page.id === href.slice(9))) setTarget({ pageId: href.slice(9), sectionId: '' });
      else if (href.startsWith('#')) scrollToSection(href.slice(1));
    }, true);
    doc.addEventListener('submit', event => event.preventDefault(), true);
  };
  return <section className={styles.draftPreview} aria-label="Website draft preview" data-website-preview={draft?.websiteId || websiteId || ''} data-draft-revision={draft?.revision ?? ''}>
    <div className={styles.surfaceBar}><strong>Saved website draft</strong><button type="button" onClick={() => setPhone(value => !value)} aria-pressed={phone}>{phone ? 'Full width' : 'Phone width'}</button><button type="button" onClick={() => setRefresh(value => value + 1)}>Refresh preview</button></div>
    <p className={styles.surfaceNote} role="status">{error || (draft ? `Saved revision ${draft.revision} · Visual builder · Not published by this preview. Direct changes appear after saving; no clicks are simulated.` : 'Loading the saved visual-builder draft…')}</p>
    {error && target.pageId && <button type="button" className={styles.surfaceNote} onClick={() => setTarget({ pageId: '', sectionId: '' })}>Show saved homepage</button>}
    {draft && <>
      <div className={styles.surfaceBar}><label>Preview page<select aria-label="Preview page" value={draft.pageId} onChange={event => { setDraft(null); setTarget({ pageId: event.target.value, sectionId: '' }); }}>{draft.pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}</select></label>
      {sections.length > 0 && <label>View section<select aria-label="Preview section" value={target.sectionId} onChange={event => { setTarget(value => ({ ...value, sectionId: event.target.value })); scrollToSection(event.target.value); }}><option value="">Choose section</option>{sections.map(section => <option key={section.id} value={section.id}>{section.name}</option>)}</select></label>}</div>
      <iframe ref={iframe} title="Your saved website draft" sandbox="allow-same-origin" onLoad={loaded} srcDoc={draft.html.replace(/<script>[\s\S]*?<\/script>/g, '').replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${previewPolicy}">`)} className={styles.draftFrame} style={{ maxWidth: phone ? 390 : undefined }} />
    </>}
  </section>;
}
