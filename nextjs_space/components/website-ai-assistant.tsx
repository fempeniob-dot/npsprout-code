'use client';

/**
 * Floating, movable Site assistant for the website editor.
 *
 * It is the ONE place to highlight and edit the page:
 * - Taskbar: Select (V), Encircle (L), Add (A), Undo (Ctrl/⌘+Z), Redo (Ctrl/⌘+Shift+Z), Clear (Esc).
 * - Named chips for everything marked on the page, each removable.
 * - One text box for copy, layouts, backgrounds, fonts, colors, videos and photos.
 * - Suggestions that follow the selection, plus an on-demand "Find what to improve".
 * - Stationary in the lower-right corner, next to the chat icon (not draggable).
 * - Ctrl/⌘+J toggles open. Shortcuts are ignored while typing in a field or on the page.
 * Tools: Select click-marks regions; Encircle lassos an area; Add inserts sections/video/photos.
 *
 * This is NOT a second chat widget: it only drives on-page website edits.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Sparkles, Send, Loader2, X, ChevronDown, MousePointer2, Lasso, Plus, Undo2, Redo2, Eraser, Wand2, Square, Check, CircleAlert, ImagePlus, Lightbulb } from 'lucide-react';

/** One field the assistant changed in a request, with its previous value so it can be put back on its own. */
export type AppliedField = { key: string; label: string; before: unknown; after: unknown };
export type AssistantResult = {
  changes: any; summary: string; notes: string; ok?: boolean;
  /** Clarifying question (the assistant did not guess) and optional short answer choices. */
  ask?: string; options?: string[];
  /** The request failed to reach the service even after an automatic retry; offer "Try again". */
  retry?: boolean;
  /** Plan steps the service had finished before the connection dropped (nothing was applied). */
  partial?: string[];
  /** Per-field before/after for everything that changed. */
  applied?: AppliedField[];
} | null;
export type AssistantTool = 'none' | 'select' | 'lasso';
export type AssistantProgressStep = { label: string; why?: string; status: 'pending' | 'running' | 'done' | 'error' };
export type PhotoAnalysis = { palette: string[]; tone: string; facts: { phone?: string; email?: string; address?: string; hours?: string; services?: string[] }; headlineIdeas: string[] };

interface QuickAction {
  label: string;
  prompt: string;
}

interface HistoryItem {
  prompt: string;
  note: string;
  ok: boolean;
  ts: number;
  ask?: string;
  options?: string[];
  retry?: boolean;
  partial?: string[];
  applied?: AppliedField[];
}

/** Short, readable preview of a field value for the before/after card. */
function previewValue(v: unknown): string {
  if (v === null || v === undefined || v === '') return '(empty)';
  if (typeof v === 'string') return v.length > 90 ? v.slice(0, 87).trimEnd() + '…' : v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return `${v.length} item${v.length === 1 ? '' : 's'}`;
  return 'Updated';
}

interface Props {
  onSubmit: (instruction: string) => Promise<AssistantResult>;
  quickActions?: QuickAction[];
  /** Fallback single label when no chips are provided. */
  contextLabel?: string | null;
  onClearContext?: () => void;
  tool?: AssistantTool;
  onToolChange?: (tool: AssistantTool) => void;
  chips?: Array<{ key: string; label: string }>;
  /** Read-only snapshot of what is currently on the page for the marked parts (shown above the input, never pre-filled into it). */
  currentContent?: Array<{ key: string; label: string; text: string; editable?: boolean }>;
  /** Save edited text for one marked field directly (no AI credits). */
  onEditText?: (key: string, text: string) => void;
  onRemoveChip?: (key: string) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  /** Content of the Add menu (sections / video / image). `close` hides it. */
  renderAdd?: (close: () => void) => ReactNode;
  onFindImprovements?: () => Promise<AssistantResult>;
  allowanceText?: string | null;
  /** Put text in the box (e.g. from the Add → Image menu). Bump `n` to re-apply. */
  prefill?: { text: string; n: number; submit?: boolean } | null;
  /** Fired when something is marked on the page: open the panel and (optionally) focus the box. Bump `n` each time. */
  markSignal?: { n: number; focus: boolean } | null;
  /** Live plan checklist while a request streams (null when idle). */
  progress?: AssistantProgressStep[] | null;
  /** Abort the in-flight request (shown as a Stop button while busy). */
  onStop?: () => void;
  /** Analyze an uploaded photo (brand colours, contact facts, headline ideas). */
  onAnalyzePhoto?: (file: File) => Promise<PhotoAnalysis | null>;
  /** Put one field back to its value from before the last assistant change. */
  onRevertField?: (key: string, value: unknown) => void;
}

const LS_OPEN = 'website_assistant_open_v1';

const DEFAULT_QUICK: QuickAction[] = [
  { label: 'Warmer tone', prompt: 'Make the overall tone warmer and more inviting, without inventing any facts.' },
  { label: 'Shorter hero', prompt: 'Make the hero headline and subtitle shorter and punchier.' },
  { label: 'Add FAQ', prompt: 'Add a helpful FAQ section with common questions a new patient would ask.' },
  { label: 'Polish About', prompt: 'Polish the About section so it reads warm, trustworthy and concise.' },
  { label: 'Rewrite in my voice', prompt: 'Rewrite my whole page in my saved voice, keeping every fact the same.' },
  { label: 'Local search ideas', prompt: 'Suggest local search keywords, a local search title and description, and local FAQ questions for my practice.' },
];

function ToolBtn({ active, onClick, disabled, label, kbd, children }: { active?: boolean; onClick: () => void; disabled?: boolean; label: string; kbd: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active === undefined ? undefined : active}
      aria-label={`${label} (${kbd})`}
      title={`${label} (${kbd})`}
      className={cn(
        'flex h-9 min-w-9 flex-col items-center justify-center rounded-lg px-1.5 text-[10px] leading-none transition-colors disabled:opacity-35',
        active ? 'bg-[#23864f] text-white shadow-sm' : 'text-gray-600 hover:bg-[#23864f]/10 hover:text-[#1c6d41]',
      )}
    >
      {children}
    </button>
  );
}

/** Manual, no-AI edit box for one marked text field. Owns its own draft so several can render at once. */
function ManualEditBox({ item, multiple, onSave }: { item: { key: string; label: string; text: string }; multiple: boolean; onSave: (key: string, text: string) => void }) {
  const [draft, setDraft] = useState(item.text);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setDraft(item.text); setSaved(false); }, [item.key, item.text]);
  const save = () => { if (draft === item.text) return; onSave(item.key, draft.trim()); setSaved(true); };
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2" data-testid="assistant-edit-text">
      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-gray-500">{multiple ? `Edit ${item.label}` : 'Edit the text on the page'}</label>
      <textarea
        value={draft}
        onChange={(e) => { setDraft(e.target.value); setSaved(false); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } }}
        rows={Math.min(6, Math.max(2, Math.ceil((draft.length || 1) / 42)))}
        className="w-full resize-y rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-sm text-[#0b102e] outline-none focus:border-[#23864f] focus:ring-1 focus:ring-[#23864f]"
      />
      <div className="mt-1.5 flex items-center gap-2">
        <Button size="sm" className="h-8 px-3 text-xs" onClick={save} disabled={draft === item.text}>Save text</Button>
        <button type="button" onClick={() => { setDraft(item.text); setSaved(false); }} disabled={draft === item.text} className="text-xs text-gray-500 hover:text-[#1c6d41] disabled:opacity-40">Reset</button>
        <span className="ml-auto text-[10px] text-gray-500" aria-live="polite">{saved ? <span className="inline-flex items-center gap-1 text-emerald-700"><Check className="w-3 h-3" /> Saved</span> : 'No AI credits used'}</span>
      </div>
    </div>
  );
}

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

export function WebsiteAiAssistant({
  onSubmit, quickActions, contextLabel, onClearContext, tool = 'none', onToolChange, chips, currentContent, onEditText, onRemoveChip,
  onUndo, onRedo, canUndo, canRedo, renderAdd, onFindImprovements, allowanceText, prefill, markSignal, progress, onStop, onAnalyzePhoto, onRevertField }: Props) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const hasSelection = !!(chips && chips.length) || !!contextLabel;
  /** Every directly-editable text in the selection — manual editing is ALWAYS the first option (no AI credits). */
  const editItems = onEditText ? (currentContent || []).filter((c) => c.editable) : [];
  /** Parts of the selection that cannot be edited directly here (headings/sections set by the template). */
  const nonEditable = (currentContent || []).filter((c) => !c.editable);
  const [showIdeas, setShowIdeas] = useState(false);

  /* ---- mount + restore ---- */
  useEffect(() => {
    setMounted(true);
    try {
      const o = localStorage.getItem(LS_OPEN);
      if (o === '0') setOpen(false);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!prefill?.text) return;
    setInput(prefill.text);
    setOpen(true);
    if (prefill.submit) { void submit(prefill.text); return; }
    setTimeout(() => inputRef.current?.focus(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill?.n, prefill?.text]);

  const persistOpen = useCallback((o: boolean) => {
    try { localStorage.setItem(LS_OPEN, o ? '1' : '0'); } catch {}
  }, []);

  const setToolSafe = useCallback((t: AssistantTool) => { onToolChange?.(t); }, [onToolChange]);

  /* ---- something was marked on the page: open + focus the box ---- */
  useEffect(() => {
    if (!markSignal) return;
    setOpen(true);
    persistOpen(true);
    // When the marked text is directly editable, don't steal focus — the pre-filled box is ready to edit.
    if (markSignal.focus && !editItems.length) setTimeout(() => inputRef.current?.focus(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markSignal?.n]);

  /* ---- keyboard shortcuts ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === 'j' || e.key === 'J')) {
        e.preventDefault();
        setOpen((o) => { persistOpen(!o); if (!o) setTimeout(() => inputRef.current?.focus(), 0); return !o; });
        return;
      }
      const typing = isTyping(e.target);
      if (mod && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
        if (typing) return; // keep the browser's own undo inside fields
        e.preventDefault();
        if (e.shiftKey) { if (canRedo) onRedo?.(); } else if (canUndo) onUndo?.();
        return;
      }
      if (mod && !e.altKey && (e.key === 'y' || e.key === 'Y') && !typing) {
        e.preventDefault();
        if (canRedo) onRedo?.();
        return;
      }
      if (e.key === 'Escape') {
        if (addOpen) { setAddOpen(false); return; }
        if (hasSelection || tool !== 'none') { onClearContext?.(); setToolSafe('none'); return; }
        if (open && !typing) { setOpen(false); persistOpen(false); }
        return;
      }
      if (typing || mod || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'v' && onToolChange) { e.preventDefault(); setToolSafe(tool === 'select' ? 'none' : 'select'); }
      else if (k === 'l' && onToolChange) { e.preventDefault(); setToolSafe(tool === 'lasso' ? 'none' : 'lasso'); }
      else if (k === 'a' && renderAdd) { e.preventDefault(); setOpen(true); persistOpen(true); setAddOpen((a) => !a); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, addOpen, tool, hasSelection, canUndo, canRedo, onUndo, onRedo, onClearContext, onToolChange, renderAdd, persistOpen, setToolSafe]);

  const record = (prompt: string, result: AssistantResult) => {
    const ok = !!(result && (result.ok || (result.changes && Object.keys(result.changes).length > 0)));
    const ask = result?.ask?.trim() || undefined;
    const note = ok ? (result?.summary || 'Done.') : (ask || result?.notes || 'No change made. Try rephrasing.');
    setHistory((h) => [{
      prompt, note, ok, ts: Date.now(),
      ask,
      options: ask && result?.options?.length ? result.options.slice(0, 4) : undefined,
      retry: result?.retry || undefined,
      partial: result?.retry && result?.partial?.length ? result.partial : undefined,
      applied: ok && result?.applied?.length ? result.applied : undefined,
    }, ...h].slice(0, 8));
    return ok;
  };

  /** Undo a single field from the latest change card (keeps the rest). */
  const revertField = (ts: number, f: AppliedField) => {
    onRevertField?.(f.key, f.before);
    setHistory((h) => h.map((it) => (it.ts === ts && it.applied ? { ...it, applied: it.applied.filter((x) => x.key !== f.key) } : it)));
  };
  const keepAll = (ts: number) => setHistory((h) => h.map((it) => (it.ts === ts ? { ...it, applied: undefined } : it)));
  const dismissRetry = (ts: number) => setHistory((h) => h.map((it) => (it.ts === ts ? { ...it, retry: undefined, partial: undefined } : it)));

  const submit = async (text: string) => {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      const result = await onSubmit(value);
      if (record(value, result)) setInput('');
    } finally {
      setBusy(false);
    }
  };

  const [analysis, setAnalysis] = useState<PhotoAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const analyzePhoto = async (file: File) => {
    if (!onAnalyzePhoto || analyzing) return;
    setAnalyzing(true);
    try {
      const r = await onAnalyzePhoto(file);
      setAnalysis(r);
      if (r) setShowIdeas(true);
      if (!r) setHistory((h) => [{ prompt: 'Analyze a photo', note: 'I couldn’t read that photo. Try a clearer image (JPG/PNG, under 10 MB).', ok: false, ts: Date.now() }, ...h].slice(0, 8));
    } finally {
      setAnalyzing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const analysisChips: QuickAction[] = analysis ? [
    ...(analysis.palette.length ? [{ label: 'Use these colours', prompt: `Use ${analysis.palette[0]} as my brand colour (from my photo${analysis.palette[1] ? `; alternatives: ${analysis.palette.slice(1, 3).join(', ')}` : ''}).` }] : []),
    ...((analysis.facts.phone || analysis.facts.email) ? [{ label: 'Fill contact details', prompt: `Set my contact details from my photo: ${[analysis.facts.phone ? `phone ${analysis.facts.phone}` : '', analysis.facts.email ? `email ${analysis.facts.email}` : ''].filter(Boolean).join(', ')}.` }] : []),
    ...(analysis.headlineIdeas.length ? [{ label: 'Draft headline', prompt: `Set my hero headline to: "${analysis.headlineIdeas[0]}" (keep every fact the same).` }] : []),
  ] : [];

  const findImprovements = async () => {
    if (!onFindImprovements || busy) return;
    setBusy(true);
    try {
      record('Find what to improve', await onFindImprovements());
    } finally {
      setBusy(false);
    }
  };

  const actions = quickActions && quickActions.length ? quickActions : DEFAULT_QUICK;

  if (!mounted) return null;

  /* ---- collapsed: no floating launcher (it added clutter to the editor).
     The panel still opens on click-to-mark or the ⌘/Ctrl+J shortcut. ---- */
  if (!open) return null;

  /* ---- open panel ---- */
  return createPortal((
    <div
      ref={panelRef}
      data-floating-widget
      className="guide-hide-when-drawer fixed bottom-24 right-5 z-[65] flex w-[360px] max-w-[calc(100vw-40px)] max-h-[calc(100dvh-120px)] flex-col rounded-md border border-[#23864f]/25 bg-white shadow-2xl overflow-hidden"
      role="dialog"
      aria-label="Website AI assistant"
    >
      {/* header */}
      <div className="flex items-center gap-2 px-3 py-2.5 bg-gradient-to-r from-[#23864f] to-[#2f9a62] text-white select-none">
        <Sparkles className="w-4 h-4" aria-hidden="true" />
        <span className="text-sm font-semibold flex-1">Site assistant</span>
        <button onClick={() => { setOpen(false); persistOpen(false); }} className="p-1 rounded hover:bg-white/15" title="Collapse (Esc)" aria-label="Collapse assistant">
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {/* taskbar */}
      {onToolChange && (
        <div role="toolbar" aria-label="Editing tools" className="flex items-center gap-0.5 border-b border-gray-100 bg-gray-50/70 px-2 py-1.5">
          <ToolBtn active={tool === 'select'} onClick={() => setToolSafe(tool === 'select' ? 'none' : 'select')} label="Select" kbd="V"><MousePointer2 className="w-4 h-4" /><span className="mt-0.5">Select</span></ToolBtn>
          <ToolBtn active={tool === 'lasso'} onClick={() => setToolSafe(tool === 'lasso' ? 'none' : 'lasso')} label="Encircle" kbd="L"><Lasso className="w-4 h-4" /><span className="mt-0.5">Circle</span></ToolBtn>
          {renderAdd && <ToolBtn active={addOpen} onClick={() => setAddOpen((a) => !a)} label="Add section, video or image" kbd="A"><Plus className="w-4 h-4" /><span className="mt-0.5">Add</span></ToolBtn>}
          <span className="mx-1 h-6 w-px bg-gray-200" aria-hidden="true" />
          <ToolBtn onClick={() => onUndo?.()} disabled={!canUndo} label="Undo" kbd="Ctrl/⌘+Z"><Undo2 className="w-4 h-4" /><span className="mt-0.5">Undo</span></ToolBtn>
          <ToolBtn onClick={() => onRedo?.()} disabled={!canRedo} label="Redo" kbd="Ctrl/⌘+Shift+Z"><Redo2 className="w-4 h-4" /><span className="mt-0.5">Redo</span></ToolBtn>
          <span className="mx-1 h-6 w-px bg-gray-200" aria-hidden="true" />
          <ToolBtn onClick={() => { onClearContext?.(); setToolSafe('none'); setAddOpen(false); }} disabled={!hasSelection && tool === 'none' && !addOpen} label="Clear" kbd="Esc"><Eraser className="w-4 h-4" /><span className="mt-0.5">Clear</span></ToolBtn>
        </div>
      )}

      <div className="p-3 space-y-3 overflow-y-auto">
        {tool !== 'none' ? (
          <p className="text-[11px] text-[#1c6d41] bg-[#23864f]/5 rounded-lg px-2.5 py-1.5" aria-live="polite">
            {tool === 'select' ? 'Click text, photos, backgrounds or videos to mark them. Click again to unmark.' : 'Draw a loop around what you want to change. Everything inside lights up.'}
          </p>
        ) : !hasSelection ? (
          <p className="text-[11px] text-[#1c6d41] bg-[#23864f]/5 rounded-lg px-2.5 py-1.5">
            Click anything on the page to mark it, or drag to circle an area. Shift-click adds more.
          </p>
        ) : null}

        {addOpen && renderAdd && (
          <div className="rounded-xl border border-[#23864f]/20 bg-[#23864f]/[0.03] p-2.5">{renderAdd(() => setAddOpen(false))}</div>
        )}

        {/* marked items */}
        {chips && chips.length > 0 ? (
          <div className="rounded-lg bg-[#23864f]/5 px-2.5 py-2" aria-label="Marked on the page">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[#1c6d41]" aria-live="polite">Editing{chips.length > 1 ? ` · ${chips.length} parts` : ''}</span>
              {onClearContext && (
                <button onClick={onClearContext} className="ml-auto text-[11px] font-medium text-gray-500 hover:text-[#1c6d41]">Clear</button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {chips.map((c) => (
                <span key={c.key} className="inline-flex items-center gap-1 rounded-full border border-[#23864f]/20 bg-white py-0.5 pl-2 pr-1 text-xs text-[#1c6d41]">
                  <span className="max-w-[150px] truncate">{c.label}</span>
                  {onRemoveChip && (
                    <button onClick={() => onRemoveChip(c.key)} className="rounded-full p-0.5 hover:bg-[#23864f]/20" aria-label={`Unmark ${c.label}`}>
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        ) : contextLabel ? (
          <div className="flex items-center gap-2 text-xs bg-[#23864f]/10 text-[#1c6d41] rounded-lg px-2.5 py-1.5">
            <span className="font-medium truncate">Editing: {contextLabel}</span>
            {onClearContext && (
              <button onClick={onClearContext} className="ml-auto p-0.5 rounded hover:bg-[#23864f]/20" aria-label="Clear selection"><X className="w-3.5 h-3.5" /></button>
            )}
          </div>
        ) : null}

        {/* Manual editing — ALWAYS the first option for any editable text. Never uses AI credits. */}
        {hasSelection && editItems.length > 0 && (
          <div className="space-y-2">
            {editItems.map((it) => (
              <ManualEditBox key={it.key} item={it} multiple={editItems.length > 1} onSave={(k, t) => onEditText?.(k, t)} />
            ))}
          </div>
        )}
        {/* Read-only reference for parts that are not directly editable here (headings/sections set by the template). */}
        {hasSelection && nonEditable.length > 0 && (
          <div className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2" data-testid="assistant-current-content">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">Currently on the page</p>
            <ul className="max-h-24 space-y-1 overflow-y-auto">
              {nonEditable.slice(0, 4).map((c) => (
                <li key={c.key} className="text-xs leading-snug text-[#0b102e]">
                  {nonEditable.length > 1 && <span className="font-medium text-gray-500">{c.label}: </span>}
                  <span className="line-clamp-2">{c.text}</span>
                </li>
              ))}
              {nonEditable.length > 4 && <li className="text-[11px] text-gray-500">+{nonEditable.length - 4} more marked</li>}
            </ul>
            <p className="mt-1 text-[10px] text-gray-500">
              {nonEditable.length === 1 && nonEditable[0].key.startsWith('heading:')
                ? 'This text is set by the design template — ask AI below to change it, or change it in Settings.'
                : 'Not directly editable here — ask AI below to change it (optional).'}
            </p>
          </div>
        )}
        {/* AI is optional — a suggestion tool you choose on purpose. */}
        {hasSelection && editItems.length > 0 && (
          <p className="px-0.5 text-[11px] text-gray-500">Prefer AI to write it? Describe a change below (uses AI credits) — otherwise your manual edit above is all you need.</p>
        )}

        {/* input */}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(input); }
            }}
            rows={2}
            aria-label="Tell the assistant what to change"
            placeholder={editItems.length ? 'Optional — ask AI to change it…' : hasSelection ? 'What should change in the marked part?' : 'Tell me what to change… text, photos, backgrounds, layout'}
            className="flex-1 resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#23864f] focus:ring-1 focus:ring-[#23864f] placeholder:text-gray-400"
            disabled={busy}
          />
          {busy && onStop ? (
            <Button size="sm" variant="outline" className="h-11 min-h-[44px] px-3 flex-shrink-0 border-red-200 text-red-700 hover:bg-red-50" onClick={onStop} aria-label="Stop">
              <Square className="w-3.5 h-3.5 fill-current" /> <span className="ml-1 text-xs">Stop</span>
            </Button>
          ) : (
            <Button size="sm" className="h-9 px-3 flex-shrink-0" onClick={() => submit(input)} disabled={busy || !input.trim()} aria-label="Send">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          )}
        </div>

        {/* live plan checklist (streaming) */}
        {progress && progress.length > 0 && (
          <ol className="rounded-xl border border-[#23864f]/20 bg-[#23864f]/5 px-3 py-2 space-y-1" aria-live="polite" aria-label="Plan progress">
            {progress.map((st, i) => (
              <li key={i} className={cn('flex items-start gap-2 text-xs', st.status === 'done' ? 'text-emerald-700' : st.status === 'error' ? 'text-amber-700' : st.status === 'running' ? 'text-[#1c6d41]' : 'text-gray-500')}>
                <span className="mt-0.5 w-3.5 h-3.5 flex-shrink-0">
                  {st.status === 'done' ? <Check className="w-3.5 h-3.5" /> : st.status === 'error' ? <CircleAlert className="w-3.5 h-3.5" /> : st.status === 'running' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span className="block w-2 h-2 mt-0.5 ml-0.5 rounded-full border border-current" />}
                </span>
                <span><span className="font-medium">{st.label}</span>{st.why ? <span className="text-gray-500"> — {st.why}</span> : null}</span>
              </li>
            ))}
          </ol>
        )}

        {/* ideas & tools — collapsed by default to keep the panel calm */}
        <div className="rounded-xl border border-gray-100">
          <button
            type="button"
            onClick={() => setShowIdeas((s) => !s)}
            aria-expanded={showIdeas}
            className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-gray-600 hover:text-[#1c6d41]"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#23864f]" />
            <span>Ideas &amp; tools</span>
            <ChevronDown className={cn('ml-auto w-4 h-4 transition-transform', showIdeas && 'rotate-180')} />
          </button>
          {showIdeas && (
          <div className="border-t border-gray-100 p-3 space-y-2.5">
        {/* suggestions (follow the selection) */}
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Quick ideas</p>
          <div className="flex flex-wrap gap-1.5">
            {actions.map((a) => (
              <button
                key={a.label}
                onClick={() => submit(a.prompt)}
                disabled={busy}
                className="text-xs rounded-full border border-[#23864f]/30 text-[#1c6d41] px-2.5 py-1 hover:bg-[#23864f]/10 disabled:opacity-50"
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        {/* photo understanding */}
        {onAnalyzePhoto && (
          <div className="space-y-1.5">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) analyzePhoto(f); }} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy || analyzing}
              className="flex w-full min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#23864f]/40 px-3 py-2 text-xs font-medium text-[#1c6d41] hover:bg-[#23864f]/5 disabled:opacity-50"
            >
              {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />} {analyzing ? 'Reading your photo…' : 'Analyze a photo (logo, card, flyer)'}
            </button>
            {analysis && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {analysis.palette.slice(0, 5).map((c) => <span key={c} title={c} className="inline-block w-5 h-5 rounded-full border border-black/10" style={{ backgroundColor: c }} />)}
                  {analysis.tone ? <span className="text-gray-600">{analysis.tone}</span> : null}
                  <button type="button" onClick={() => setAnalysis(null)} className="ml-auto p-1 rounded hover:bg-gray-200" aria-label="Dismiss photo analysis"><X className="w-3.5 h-3.5" /></button>
                </div>
                {(analysis.facts.phone || analysis.facts.email || analysis.facts.address) && (
                  <div className="text-gray-600">{[analysis.facts.phone, analysis.facts.email, analysis.facts.address].filter(Boolean).join(' · ')}</div>
                )}
                {analysisChips.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {analysisChips.map((a) => (
                      <button key={a.label} onClick={() => submit(a.prompt)} disabled={busy} className="text-xs rounded-full border border-[#23864f]/30 bg-white text-[#1c6d41] px-2.5 py-1 hover:bg-[#23864f]/10 disabled:opacity-50">{a.label}</button>
                    ))}
                  </div>
                ) : <div className="text-gray-500">Nothing usable found in that photo.</div>}
                <div className="text-[10px] text-gray-400">Nothing is applied until you accept the preview.</div>
              </div>
            )}
          </div>
        )}

        {onFindImprovements && (
          <button
            onClick={findImprovements}
            disabled={busy}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#23864f]/40 px-3 py-2 text-xs font-medium text-[#1c6d41] hover:bg-[#23864f]/5 disabled:opacity-50"
          >
            <Wand2 className="w-3.5 h-3.5" /> Find what to improve
          </button>
        )}
          </div>
          )}
        </div>

        {/* history */}
        {history.length > 0 && (
          <div className={cn('pt-1 border-t border-gray-100 overflow-y-auto space-y-2', history[0]?.applied || history[0]?.retry || history[0]?.options ? 'max-h-72' : 'max-h-40')} aria-live="polite">
            {history.map((h, i) => (
              <div key={h.ts + '-' + i} className="text-xs">
                <div className="text-gray-700 font-medium truncate">“{h.prompt}”</div>
                <div className={cn('mt-0.5', h.ok ? 'text-emerald-600' : 'text-amber-600')}>{h.note}</div>
                {/* clarifying question: answer with one tap (latest entry only) */}
                {i === 0 && h.options && h.options.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Answer choices">
                    {h.options.map((o) => (
                      <button key={o} type="button" onClick={() => submit(o)} disabled={busy} className="min-h-[44px] rounded-full border border-[#23864f]/40 bg-white px-3 py-1.5 text-xs font-medium text-[#1c6d41] hover:bg-[#23864f]/10 disabled:opacity-50">{o}</button>
                    ))}
                  </div>
                )}
                {/* connection failed after an automatic retry */}
                {i === 0 && h.retry && (
                  <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 space-y-1.5">
                    {h.partial && h.partial.length > 0 ? (
                      <p className="text-amber-800">Connection dropped after: {h.partial.join(', ')}. Nothing was applied to your page.</p>
                    ) : (
                      <p className="text-amber-800">Nothing was applied to your page.</p>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => { dismissRetry(h.ts); submit(h.prompt); }} disabled={busy} className="min-h-[44px] rounded-full bg-[#23864f] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1c6d41] disabled:opacity-50">Try again</button>
                      <button type="button" onClick={() => dismissRetry(h.ts)} className="min-h-[44px] rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Dismiss</button>
                    </div>
                  </div>
                )}
                {/* what changed, field by field (latest entry only) */}
                {i === 0 && h.applied && h.applied.length > 0 && (
                  <div className="mt-1.5 rounded-xl border border-[#23864f]/20 bg-[#23864f]/5 px-2.5 py-2 space-y-1.5" aria-label="What changed">
                    <p className="text-[10px] uppercase tracking-wide text-gray-500">What changed</p>
                    <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                      {h.applied.map((f) => (
                        <li key={f.key} className="rounded-lg bg-white border border-gray-100 px-2 py-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-medium text-gray-800">{f.label}</span>
                            {onRevertField && (
                              <button type="button" onClick={() => revertField(h.ts, f)} className="flex-shrink-0 min-h-[44px] -my-2 rounded-md px-2 text-[11px] font-medium text-[#1c6d41] hover:bg-[#23864f]/10" aria-label={`Undo change to ${f.label}`}>Undo this</button>
                            )}
                          </div>
                          <div className="mt-0.5 text-gray-400 line-through break-words">{previewValue(f.before)}</div>
                          <div className="text-gray-700 break-words">{previewValue(f.after)}</div>
                        </li>
                      ))}
                    </ul>
                    <button type="button" onClick={() => keepAll(h.ts)} className="min-h-[44px] w-full rounded-full border border-[#23864f]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#1c6d41] hover:bg-[#23864f]/10">Keep all</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <p className="text-[10px] text-gray-400 leading-snug">
          {allowanceText ? <span className="block text-gray-500">{allowanceText}</span> : null}
          Nothing goes live until you publish. Ctrl/⌘+J hides me.
        </p>
      </div>
    </div>
  ) as any, document.body) as any;
}
