'use client';

/**
 * NP Sprout — Website Section Builder (Stage Only)
 *
 * Usage:  <SproutBuilder websiteId="..." templateHtml="..." />
 *
 * Engine: self-hosted SproutBuilderEngine (public/builder/sprout-builder-engine.js)
 *   - Double-click any text block → inline edit (contenteditable)
 *   - Click section → toolbar: move up/down, duplicate, bg colour, delete
 *   - Click element → toolbar: edit text, change image, duplicate, delete
 *   - Drag section handle to reorder
 *   - Preview / Save (clean sprout-* HTML) / Exit
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import SproutBuilderSidebar from './SproutBuilderSidebar';
import { BrandLogo } from '@/components/brand-logo';
import '@/styles/sprout-builder.css';

interface SproutBuilderProps {
  templateHtml?: string;
  websiteId: string;
  onExit?: () => void;
}

/** FontAwesome only — no external engine dependencies. */
const STYLES = [
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css',
];

/**
 * Loaded in order: sections data first, then the engine.
 * Both files are self-hosted under /public/builder/.
 */
const SCRIPTS = [
  '/builder/sprout-sections.js?v=2',
  '/builder/sprout-builder-engine.js?v=2',
];

const scriptLoads = new Map<string, Promise<void>>();
function loadScript(src: string): Promise<void> {
  const existing = scriptLoads.get(src);
  if (existing) return existing;
  const promise = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.dataset.sproutSrc = src;
    s.onload = () => resolve();
    s.onerror = () => { s.remove(); scriptLoads.delete(src); reject(new Error(`Failed to load ${src}`)); };
    document.body.appendChild(s);
  });
  scriptLoads.set(src, promise);
  return promise;
}

function loadStyle(href: string) {
  if (document.querySelector(`link[data-sprout-href="${href}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = href;
  l.dataset.sproutHref = href;
  document.head.appendChild(l);
}

export default function SproutBuilder({ templateHtml = '', websiteId, onExit }: SproutBuilderProps) {
  const router = useRouter();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [sectionCount, setSectionCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'error'>('idle');
  const [previewMode, setPreviewMode] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const refreshCount = useCallback(() => {
    setSectionCount(canvasRef.current?.querySelectorAll(':scope > .sprout-section').length ?? 0);
  }, []);

  /* Set initial HTML once — React never re-renders the canvas directly. */
  useEffect(() => {
    if (canvasRef.current) {
      canvasRef.current.innerHTML = templateHtml;
      refreshCount();
    }
  }, [templateHtml, refreshCount]);

  /* Load FontAwesome → sections data → engine, then init. */
  useEffect(() => {
    let cancelled = false;
    STYLES.forEach(loadStyle);
    (async () => {
      try {
        for (const src of SCRIPTS) await loadScript(src);
        if (cancelled) return;
        const eng = (window as any).SproutBuilderEngine;
        if (!eng) throw new Error('SproutBuilderEngine did not load');
        eng.init(canvasRef.current, { onChange: refreshCount });
        setEngineReady(true);
      } catch (e: any) {
        console.error('[SproutBuilder] Engine load failed:', e);
        if (!cancelled) setEngineError(e?.message ?? 'Builder failed to load');
      }
    })();
    return () => { cancelled = true; (window as any).SproutBuilderEngine?.destroy(); };
  }, [refreshCount]);

  useEffect(() => {
    document.body.dataset.builderFocus = '1';
    window.dispatchEvent(new CustomEvent('np:builder-focus', { detail: true }));
    return () => {
      delete document.body.dataset.builderFocus;
      window.dispatchEvent(new CustomEvent('np:builder-focus', { detail: false }));
    };
  }, []);

  /* Watch canvas for section deletions / duplications from the engine toolbar. */
  useEffect(() => {
    if (!canvasRef.current) return;
    const obs = new MutationObserver(refreshCount);
    obs.observe(canvasRef.current, { childList: true });
    return () => obs.disconnect();
  }, [refreshCount]);

  /* ── Add section from sidebar ─────────────────────────────────────────── */
  const addSection = useCallback((html: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = html.trim();
    const node = tmp.firstElementChild as HTMLElement | null;
    if (!node) return;
    canvas.appendChild(node);
    // Engine's MutationObserver auto-attaches drag; manually trigger just in case
    (window as any).SproutBuilderEngine?.refreshDrag();
    node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    refreshCount();
  }, [refreshCount]);

  /* ── Save ──────────────────────────────────────────────────────────────── */
  const getCleanHtml = useCallback((): string => {
    const eng = (window as any).SproutBuilderEngine;
    const canvas = canvasRef.current;
    if (!canvas) return '';
    return eng ? eng.getCleanHTML(canvas) : canvas.innerHTML;
  }, []);

  const saveContent = useCallback(async () => {
    setSaving(true);
    setSaveError(null);
    try {
      (window as any).SproutBuilderEngine?.destroyEditors();
      const res = await fetch(`/api/website-builder/${websiteId}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html: getCleanHtml() }),
      });
      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        throw new Error(result.error || 'Unable to save. Please retry.');
      }
      setSaveState('saved');
    } catch (error) {
      console.error('[SproutBuilder] Save request failed:', error);
      setSaveError(error instanceof Error ? error.message : 'Unable to save. Please retry.');
      setSaveState('error');
    } finally {
      setSaving(false);
      setTimeout(() => setSaveState('idle'), 3000);
    }
  }, [websiteId, getCleanHtml]);

  /* ── Preview ───────────────────────────────────────────────────────────── */
  const togglePreview = useCallback(() => {
    const eng = (window as any).SproutBuilderEngine;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!previewMode) {
      eng?.cleanHouse(canvas);
    } else {
      eng?.restoreEdit(canvas);
    }
    setPreviewMode((p) => !p);
  }, [previewMode]);

  const handleExit = () => (onExit ? onExit() : router.back());

  return (
    <div className={`sprout-builder-wrap ${previewMode ? 'sprout-preview-active' : ''}`}>
      {previewMode && <button className="sprout-preview-return" onClick={togglePreview}>Return to editor</button>}
      {/* ── Top bar ──────────────────────────────────────────────────────── */}
      <header className="sprout-builder-topbar">
        <div className="sprout-builder-brand">
          <BrandLogo variant="white" className="h-8 w-32" />
          <span className="sprout-builder-divider">|</span>
          <span className="sprout-builder-mode">Website Builder</span>
          <span className="sprout-stage-badge">STAGE</span>
        </div>

        <div className="sprout-builder-actions">
          <button
            className={`sprout-btn sprout-btn-preview ${previewMode ? 'active' : ''}`}
            onClick={togglePreview}
            disabled={!engineReady}
          >
            <i className={`fas ${previewMode ? 'fa-edit' : 'fa-eye'}`} />
            {previewMode ? ' Edit' : ' Preview'}
          </button>
          <button
            className="sprout-btn sprout-btn-save"
            onClick={saveContent}
            disabled={saving || !engineReady}
          >
            {saving ? (<><i className="fas fa-spinner fa-spin" /> Saving…</>)
              : saveState === 'saved'  ? (<><i className="fas fa-check" /> Saved</>)
              : saveState === 'error'  ? (<><i className="fas fa-exclamation-triangle" /> Retry</>)
              : (<><i className="fas fa-save" /> Save</>)}
          </button>
          <button className="sprout-btn sprout-btn-exit" onClick={handleExit}>
            <i className="fas fa-times" /> Exit
          </button>
        </div>
      </header>

      {/* ── Body ─────────────────────────────────────────────────────────── */}
      <div className="sprout-builder-body">
        {!previewMode && (
          <SproutBuilderSidebar ready={engineReady} onAddSection={addSection} />
        )}

        <main className={`sprout-builder-canvas ${previewMode ? 'sprout-canvas-preview' : ''}`}>
          {saveError && <div className="sprout-engine-error" role="alert">{saveError}</div>}
          {engineError && (
            <div className="sprout-engine-error">
              <i className="fas fa-exclamation-circle" /> {engineError}
            </div>
          )}

          {/* Canvas — engine mutates this directly; React leaves it alone after mount */}
          <div
            id="sprout-canvas"
            ref={canvasRef}
            className="sprout-canvas-inner"
          />

          {sectionCount === 0 && !previewMode && (
            <div className="sprout-canvas-empty">
              <div className="sprout-empty-icon">🌱</div>
              <p className="sprout-empty-title">Your canvas is empty</p>
              <p className="sprout-empty-sub">Add a section from the left panel to get started</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
