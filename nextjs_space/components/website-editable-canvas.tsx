'use client';

import { useEffect, useRef, useState, useCallback, Dispatch, SetStateAction } from 'react';
import { brandAttributes, validEmbedUrl } from '@/lib/website-experience';
import brandStyles from './website-brand.module.css';
import { PremiumPracticeHero } from '@/components/premium-practice-hero';
import { parseArchitecture } from '@/lib/website-architecture';
import { WebsitePageNavigation } from '@/components/website-page-navigation';
import architectureStyles from './website-architecture.module.css';
import { WebsiteContactSection, WebsiteClosingSections, WebsiteExpectSection } from '@/components/public-site-view';
import { getDesignKit } from '@/lib/website-design-kits';
import { phoneValidationError } from '@/lib/phone-validation';
import { getGlassDesign } from '@/lib/website-glass-designs';
import glassStyles from './glass-practice.module.css';
import { getPw150kDesign } from '@/lib/website-pw150k-designs';
import pwStyles from './pw150k-practice.module.css';
import { isPremiumDesign } from '@/lib/website-template-gallery';
import Image from 'next/image';
import { useSession } from 'next-auth/react';
import { websitePlanAllows } from '@/lib/website-plan';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS as DndCSS } from '@dnd-kit/utilities';
import {
  ChevronUp, ChevronDown, EyeOff, Wand2, Loader2, Settings, Plus, Trash2,
  Calendar, Phone, Shield, CheckCircle2, Star,
  Palette, Type, Image as ImageIcon, UploadCloud, Check, LayoutTemplate,
  Sparkles, X, RotateCcw, Film, Paintbrush, Undo2, Crosshair, MapPin, GripVertical, ZoomIn, Move,
  MessageSquare, Quote, Megaphone,
} from 'lucide-react';
import { toast } from 'sonner';
import { THEME_PALETTES, FONT_PAIRINGS, getFontPairing, fontVars } from '@/lib/website-theme-presets';
import { displayProviderName, isPlaceholderTestimonial } from '@/lib/website-placeholder-testimonials';
import {
  SECTION_VARIANTS, IMAGE_LIBRARY, variantOf, hasVariants,
} from '@/lib/website-section-variants';
import { WebsiteAiAssistant, type AssistantTool, type AssistantResult, type AssistantProgressStep, type PhotoAnalysis, type AppliedField } from '@/components/website-ai-assistant';
import { SECTION_FIELDS, targetLabel, resolveTarget, sectionName } from '@/lib/website-editor-targets';
import { useReferralPool, poolAreaLabel } from '@/hooks/use-referral-pool';
import {
  resolveSectionBackground, sectionBgPresets, imageAdjustStyle, STYLABLE_SECTIONS,
  type SectionStyle, type ImageMeta,
} from '@/lib/website-section-styles';
import { WebsiteVideoEmbed } from '@/components/website-video-embed';
import { parseVideoUrl, type VideoBlock, type ParseResult } from '@/lib/video-embed';
import { executeAgentActions, type AgentHandlers, type AgentResponse } from '@/lib/website-agent-executor';

/**
 * The phone preview is a 390px box inside a wide browser window, so Tailwind's
 * sm:/md: breakpoints (which read the real window width) would still apply.
 * Undo them inside the mobile frame so it lays out like the live site on a phone.
 * Specificity (0,2,0)+ beats Tailwind's (0,1,0); design-module !important rules
 * (premium heroes) still win, exactly as on a real phone.
 */
const MOBILE_PREVIEW_CSS = [
  '[data-preview="mobile"] :is(.md\\:grid-cols-2,.md\\:grid-cols-5,.sm\\:grid-cols-2,.sm\\:grid-cols-3){grid-template-columns:minmax(0,1fr)}',
  '[data-preview="mobile"] :is(.md\\:col-span-2,.md\\:col-span-3){grid-column:auto}',
  '[data-preview="mobile"] .grid>*{min-width:0}',
  '[data-preview="mobile"] .sm\\:flex-row{flex-direction:column}',
  '[data-preview="mobile"] h1.sm\\:text-5xl{font-size:2.25rem;line-height:2.5rem}',
  '[data-preview="mobile"] .sm\\:text-3xl{font-size:1.5rem;line-height:2rem}',
  '[data-preview="mobile"] .sm\\:text-xl{font-size:1.125rem;line-height:1.75rem}',
  '[data-preview="mobile"] .py-20.sm\\:py-24{padding-top:5rem;padding-bottom:5rem}',
  '[data-preview="mobile"] .py-16.sm\\:py-20{padding-top:4rem;padding-bottom:4rem}',
  '[data-preview="mobile"][data-brand-spacing="airy"] section{padding-block:4rem !important}',
  '[data-preview="mobile"] :is(h1,h2,h3,h4,p,li,blockquote){overflow-wrap:break-word}',
].join('');

type AnyForm = {
  slug: string;
  heroTitle: string;
  heroSubtitle: string;
  aboutContent: string;
  servicesContent: string;
  contactEmail: string;
  contactPhone: string;
  primaryColor: string;
  bookingUrl: string;
  enabledSections: string[];
  testimonials: any[];
  faqItems: any[];
  brandStyle?: Record<string,string> | null;
  sectionVariants?: Record<string, string> | null;
  fontPairing?: string | null;
  heroImageUrl?: string | null;
  providerPhotoUrl?: string | null;
  videoBlocks?: VideoBlock[];
  [k: string]: any;
};

interface SectionMeta { id: string; label: string; icon: any; required?: boolean }

interface Props {
  onPreviewPage?: (slug: string) => void;
  canUseAi?: boolean;
  canEmbedBooking?: boolean;
  onSelectSection?: (id: string) => void;
  form: AnyForm;
  setForm: Dispatch<SetStateAction<AnyForm>>;
  settings: any;
  allSections: SectionMeta[];
  previewMode: 'desktop' | 'mobile';
  onAutosave: () => void;
  moveSectionUp: (id: string) => void;
  moveSectionDown: (id: string) => void;
  toggleSection: (id: string) => void;
  applyAiEdit: (instruction: string, opts?: { audit?: boolean }) => Promise<{ changes: any; summary: string; notes: string; intent?: any } | null>;
  requestScopedEdit?: (instruction: string, scope: string[]) => Promise<{ changes: any; summary: string; notes: string; warnings: string[]; intent?: any } | null>;
  onReviewSuggestion?: (args: { changes: any; summary: string; notes: string; warnings: string[]; instruction: string }) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  /** Fields applied from the review dialog; `n` bumps on every apply so the canvas can glow them. */
  appliedKeys?: { keys: string[]; n: number };
  /** Free navigation target from the agent: 'section:<id>' | 'panel:<id>' | 'view:<id>' | 'video:<id>'. */
  onNavigate?: (to: string) => void;
  /** Publish / unpublish from the agent (owns its own single confirmation). */
  onPublish?: (op: 'publish' | 'unpublish') => Promise<{ ok: boolean; note: string }>;
  /** Service pages the agent may update, as {id,title}. */
  servicePages?: { id: string; title: string }[];
  /** Called after the agent creates/updates a service page so the builder can refresh its list. */
  onPagesChanged?: () => void;
}

type SelKind = 'text' | 'image' | 'background' | 'video' | 'section';

/** How a mark was made: plain click replaces the selection, Shift-click / Select mode adds to it. */
export type MarkOpts = { additive?: boolean; focus?: boolean };

/**
 * Outline style per target type: dashed for text, corner frame for photos/videos, tint for backgrounds.
 * Marking is always on: the innermost markable item under the pointer gets `data-hover` (set by the
 * canvas frame) and shows a soft outline, so there is no tool to pick first.
 */
function selClass(kind: SelKind, selected: boolean, selectMode: boolean): string {
  if (kind === 'text') {
    if (selected) return 'outline-dashed outline-2 outline-offset-2 outline-[#23864f] bg-[#23864f]/[0.05]';
    return cn(
      'data-[hover]:outline-dashed data-[hover]:outline-1 data-[hover]:outline-offset-2 data-[hover]:outline-[#23864f]/70',
      selectMode && 'outline-dashed outline-1 outline-offset-2 outline-[#23864f]/40',
    );
  }
  if (kind === 'background') {
    if (selected) return 'after:absolute after:inset-0 after:bg-[#23864f]/10 after:ring-[3px] after:ring-inset after:ring-[#23864f] after:pointer-events-none';
    return cn(
      'data-[hover]:after:absolute data-[hover]:after:inset-0 data-[hover]:after:ring-2 data-[hover]:after:ring-inset data-[hover]:after:ring-[#23864f]/60 data-[hover]:after:pointer-events-none',
      selectMode && 'after:absolute after:inset-0 after:ring-1 after:ring-inset after:ring-[#23864f]/30 after:pointer-events-none',
    );
  }
  if (selected) return 'outline outline-2 -outline-offset-2 outline-[#23864f]';
  return cn(
    'data-[hover]:outline data-[hover]:outline-1 data-[hover]:-outline-offset-1 data-[hover]:outline-[#23864f]/70',
    selectMode && 'outline outline-1 -outline-offset-1 outline-[#23864f]/40',
  );
}

function CornerFrame() {
  const c = 'absolute w-5 h-5 border-[#23864f] pointer-events-none z-10';
  return (
    <>
      <span aria-hidden className={cn(c, 'top-1.5 left-1.5 border-t-[3px] border-l-[3px] rounded-tl-md')} />
      <span aria-hidden className={cn(c, 'top-1.5 right-1.5 border-t-[3px] border-r-[3px] rounded-tr-md')} />
      <span aria-hidden className={cn(c, 'bottom-1.5 left-1.5 border-b-[3px] border-l-[3px] rounded-bl-md')} />
      <span aria-hidden className={cn(c, 'bottom-1.5 right-1.5 border-b-[3px] border-r-[3px] rounded-br-md')} />
    </>
  );
}

/**
 * Innermost selectable wins: a click only selects the closest marked element.
 * Controls tagged `data-no-mark` (image pickers, edit popovers) never mark anything — marking
 * would focus the Site Assistant box and instantly close the popover they open.
 */
function isOwnTarget(e: React.SyntheticEvent, el: Element | null): boolean {
  const t = e.target as HTMLElement | null;
  return !!el && !!t?.closest && !t.closest('[data-no-mark]') && t.closest('[data-sel]') === el;
}

/* ------------------------- content helpers -------------------------- */
function toItems(text?: string | null): string[] {
  if (!text) return [];
  return text
    .split('\n')
    .map((l) => l.replace(/^[\s\-\u2022*]+/, '').trim())
    .filter(Boolean);
}

/** Ray-casting point-in-polygon test (canvas-relative coordinates). */
function pointInPoly(x: number, y: number, poly: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/** True when the segment p→q touches the rectangle (an endpoint inside, or it crosses an edge). */
function segCrossesRect(p: { x: number; y: number }, q: { x: number; y: number }, L: number, T: number, R: number, B: number): boolean {
  const inside = (a: { x: number; y: number }) => a.x >= L && a.x <= R && a.y >= T && a.y <= B;
  if (inside(p) || inside(q)) return true;
  const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => {
    const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (!d) return false;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d;
    const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  };
  return cross(p.x, p.y, q.x, q.y, L, T, R, T) || cross(p.x, p.y, q.x, q.y, R, T, R, B)
    || cross(p.x, p.y, q.x, q.y, R, B, L, B) || cross(p.x, p.y, q.x, q.y, L, B, L, T);
}

/* ----------------------- Inline editable text ------------------------ */
/** One FAQ card that can be dragged by its grip (pointer, 150 ms touch press, or keyboard). */
function SortableFaqItem({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div ref={setNodeRef} style={{ transform: DndCSS.Transform.toString(transform), transition }} className={cn('p-4 pl-10 bg-white rounded-lg shadow-sm relative group/faq', isDragging && 'z-10 opacity-80 shadow-lg')}>
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        data-sel="skip"
        aria-label="Drag to reorder this question"
        title="Drag to reorder"
        className="absolute left-0 top-0 flex h-full min-h-11 w-9 cursor-grab touch-none items-center justify-center rounded-l-lg text-gray-300 hover:bg-gray-50 hover:text-gray-500 active:cursor-grabbing"
      >
        <GripVertical className="w-4 h-4" />
      </button>
      {children}
    </div>
  );
}

function EditableText({
  value, onCommit, as: Tag = 'div', className, style, placeholder, singleLine,
  selField, selectMode, selected, onSelectToggle, registerEl,
}: {
  value: string;
  onCommit: (v: string) => void;
  as?: any;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  singleLine?: boolean;
  selField?: string;
  selectMode?: boolean;
  selected?: boolean;
  onSelectToggle?: (field: string, opts?: MarkOpts) => void;
  registerEl?: (field: string, el: HTMLElement | null) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  // While editing, the box uses a fixed light background + dark text so the text
  // stays readable no matter what the section behind it looks like (e.g. white hero text).
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.innerText !== (value ?? '')) {
      el.innerText = value ?? '';
    }
  }, [value]);
  useEffect(() => {
    if (!selField || !registerEl) return;
    registerEl(selField, ref.current);
    return () => registerEl(selField, null);
  }, [selField, registerEl]);
  return (
    <Tag
      ref={ref as any}
      contentEditable={!selectMode}
      suppressContentEditableWarning
      spellCheck
      role="textbox"
      aria-label={placeholder || 'Editable text'}
      data-ph={placeholder}
      data-sel={selField ? '1' : undefined}
      data-field={selField}
      onKeyDown={(e: any) => {
        if (singleLine && e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
      }}
      onClickCapture={(e: any) => {
        if (!selField || !isOwnTarget(e, ref.current)) return;
        if (selectMode) { e.preventDefault(); e.stopPropagation(); onSelectToggle?.(selField, { additive: true }); return; }
        // Always-on marking: a plain click marks this text (and still lets you type in it).
        onSelectToggle?.(selField, { additive: e.shiftKey, focus: false });
      }}
      onFocus={() => { if (!selectMode) setEditing(true); }}
      onBlur={(e: any) => {
        setEditing(false);
        const text = e.currentTarget.innerText.trim();
        const error = selField === 'contactPhone' ? phoneValidationError(text) : null;
        if (error) { e.currentTarget.innerText = value; toast.error(error); return; }
        onCommit(text);
      }}
      className={cn(
        'outline-none rounded-md px-1 -mx-1 transition-shadow',
        selectMode ? 'cursor-pointer' : 'cursor-text',
        !selectMode && 'hover:bg-[#23864f]/[0.04]',
        editing && 'ring-2 ring-[#23864f] shadow-lg',
        'empty:before:content-[attr(data-ph)] empty:before:text-gray-300 empty:before:italic',
        selField && selClass('text', !!selected, !!selectMode),
        className,
      )}
      style={editing ? { ...style, color: '#14362a', backgroundColor: '#ffffff', WebkitTextFillColor: '#14362a', textShadow: 'none' } : style}
    />
  );
}

/* ---- Selectable wrapper for non-text regions (e.g. Services) ---- */
function SelectableRegion({
  field, kind = 'text', selectMode, selected, onSelectToggle, registerEl, className, style, children,
}: {
  field: string;
  kind?: SelKind;
  selectMode?: boolean;
  selected?: boolean;
  onSelectToggle?: (field: string, opts?: MarkOpts) => void;
  registerEl?: (field: string, el: HTMLElement | null) => void;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!registerEl) return;
    registerEl(field, ref.current);
    return () => registerEl(field, null);
  }, [field, registerEl]);
  return (
    <div
      ref={ref}
      data-sel="1"
      onClickCapture={(e) => {
        if (!isOwnTarget(e, ref.current)) return;
        if (selectMode) { e.preventDefault(); e.stopPropagation(); onSelectToggle?.(field, { additive: true }); return; }
        // Always-on marking: click marks it; Shift-click adds it to what is already marked.
        onSelectToggle?.(field, { additive: e.shiftKey, focus: true });
      }}
      className={cn(
        'relative transition-shadow',
        kind !== 'background' && 'rounded-xl',
        selectMode && 'cursor-pointer',
        selClass(kind, !!selected, !!selectMode),
        className,
      )}
      style={style}
    >
      {children}
      {selected && (kind === 'image' || kind === 'video') && <CornerFrame />}
    </div>
  );
}

/* --------------------------- Image picker --------------------------- */
function ImagePicker({
  value, onChange, label, align = 'start', purpose = 'hero', aiSlot, practiceName, specialty, meta, onMeta,
}: {
  purpose?: 'hero' | 'provider';
  value?: string | null;
  onChange: (url: string | null) => void;
  label: string;
  align?: 'start' | 'center' | 'end';
  aiSlot?: 'hero' | 'about' | 'service' | 'generic';
  practiceName?: string;
  specialty?: string;
  meta?: ImageMeta;
  onMeta?: (m: ImageMeta) => void;
}) {
  const { data: session } = useSession() || {};
  const aiPlan = websitePlanAllows((session?.user as any)?.plan, 'photo-uploads');
  const canUpload = purpose === 'provider' || aiPlan;
  // AI generation/editing is offered on the same plans as photo uploads, never for the provider headshot slot.
  const canGenerate = purpose !== 'provider' && aiPlan;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [genBusy, setGenBusy] = useState(false);
  const [genPrompt, setGenPrompt] = useState('');
  const [didGenerate, setDidGenerate] = useState(false);
  const [genRemaining, setGenRemaining] = useState<number | null>(null);
  const [altDraft, setAltDraft] = useState(meta?.alt || '');
  const [altBusy, setAltBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { setAltDraft(meta?.alt || ''); }, [meta?.alt]);

  const writeAlt = async () => {
    if (!value) return;
    setAltBusy(true);
    try {
      const res = await fetch('/api/website-photo-generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'alt', imageUrl: value, purpose }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.alt) { toast.error(data?.error || 'Could not describe that photo. Please try again.'); return; }
      setAltDraft(data.alt);
      onMeta?.({ ...(meta || {}), alt: data.alt });
      toast.success('Alt text added');
    } catch {
      toast.error('Could not describe that photo. Please try again.');
    } finally {
      setAltBusy(false);
    }
  };

  const generate = async (edit = false) => {
    if (edit && !genPrompt.trim()) { toast.error('Describe how the photo should change first.'); return; }
    setGenBusy(true);
    try {
      const res = await fetch('/api/website-photo-generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: aiSlot || (purpose === 'hero' ? 'hero' : 'generic'),
          aspect: aiSlot === 'about' ? '4:3' : aiSlot === 'service' ? '3:2' : purpose === 'hero' ? '16:9' : '3:2',
          instruction: genPrompt.trim(),
          practiceName: practiceName || '',
          specialty: specialty || '',
          ...(edit && value ? { sourceUrl: value } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.error || 'Photo generation failed. Please try again.');
        return;
      }
      if (!data?.url) { toast.error('No image came back. Please try again.'); return; }
      onChange(data.url);
      setDidGenerate(true);
      setGenRemaining(typeof data.remaining === 'number' ? data.remaining : null);
      toast.success(
        (edit ? 'Photo edited' : 'AI photo added') + (typeof data.remaining === 'number' ? ` · ${data.remaining} left this month` : ''),
      );
    } catch {
      toast.error('Photo generation failed. Please try again.');
    } finally {
      setGenBusy(false);
    }
  };

  const upload = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) { toast.error('Please choose a photo smaller than 10 MB.'); return; }
    setBusy(true);
    try {
      const presRes = await fetch('/api/website-photo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'presign', purpose, fileName: file.name, contentType: file.type }),
      });
      if (!presRes.ok) {
        const err = await presRes.json().catch(() => ({}));
        if (presRes.status === 403 && err?.upgrade) {
          toast.error(err.error || 'Photo uploads are part of the Starter website.', {
            description: 'You can still pick from the image library on the Basic site.',
          });
          return;
        }
        throw new Error('presign');
      }
      const { uploadUrl, cloud_storage_path } = await presRes.json();
      const put = await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      if (!put.ok) throw new Error('put');
      const compRes = await fetch('/api/website-photo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'complete', purpose, cloud_storage_path, contentType: file.type }),
      });
      if (!compRes.ok) throw new Error('complete');
      const { url } = await compRes.json();
      if (!url) throw new Error('missing image URL');
      onChange(url); setOpen(false); toast.success('Image updated');
    } catch {
      toast.error('That upload did not go through. Please try a JPG, PNG or WEBP.');
    } finally {
      setBusy(false);
    }
  };

  // Drag (or click) within the preview to set the focal point — the part of the
  // photo that must stay in view when it is cropped to fill its frame.
  const startRepos = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onMeta) return;
    const el = e.currentTarget;
    const base = meta || {};
    const apply = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      const fx = Math.round(Math.min(100, Math.max(0, ((cx - r.left) / r.width) * 100)));
      const fy = Math.round(Math.min(100, Math.max(0, ((cy - r.top) / r.height) * 100)));
      onMeta({ ...base, focalX: fx, focalY: fy });
    };
    apply(e.clientX, e.clientY);
    const move = (ev: PointerEvent) => apply(ev.clientX, ev.clientY);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button data-no-mark data-sel="skip" className="wb-img-change inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 backdrop-blur border shadow-md text-xs font-medium text-[#23864f] hover:bg-white transition-colors">
          <ImageIcon className="w-3.5 h-3.5" /> {value ? 'Edit/Change image' : label}
        </button>
      </PopoverTrigger>
      <PopoverContent
        data-no-mark
        data-sel="skip"
        onFocusOutside={(e) => e.preventDefault()}
        className="w-72 p-3 max-h-[80vh] overflow-y-auto"
        align={align}
      >
        <p className="text-xs font-semibold text-gray-700 mb-2">Choose an image</p>
        <div className="grid grid-cols-2 gap-2">
          {(purpose === 'provider' ? [] : IMAGE_LIBRARY).map((img) => (
            <button
              key={img.id}
              onClick={() => { onChange(img.url); setOpen(false); }}
              className="relative aspect-video rounded-lg overflow-hidden border hover:ring-2 hover:ring-[#23864f]/40"
              title={img.label}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.label} className="absolute inset-0 w-full h-full object-cover" />
              {value === img.url && (
                <span className="absolute inset-0 bg-[#23864f]/45 flex items-center justify-center">
                  <Check className="w-5 h-5 text-white" />
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 mt-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }}
          />
          <Button size="sm" variant="outline" className="flex-1 gap-1.5" disabled={busy || !canUpload} onClick={() => fileRef.current?.click()}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />} {canUpload ? 'Upload' : 'Hero upload · Expanded'}
          </Button>
          {value && (
            <Button size="sm" variant="ghost" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => { onChange(null); setOpen(false); }}>
              Remove
            </Button>
          )}
        </div>

        {canGenerate && (
          <div className="mt-3 pt-3 border-t">
            <p className="text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#23864f]" /> Generate with AI
            </p>
            <textarea
              value={genPrompt}
              onChange={(e) => setGenPrompt(e.target.value)}
              rows={2}
              placeholder="Describe the photo, e.g. a calm sunlit therapy office"
              className="w-full text-xs rounded-lg border px-2.5 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-[#23864f]/40"
            />
            <div className="flex items-center gap-2 mt-2">
              <Button
                size="sm"
                className="flex-1 gap-1.5 bg-[#23864f] hover:bg-[#1c6d41] text-white"
                disabled={genBusy}
                onClick={() => generate(false)}
              >
                {genBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {genBusy ? 'Working…' : didGenerate ? 'Try another' : 'New photo'}
              </Button>
              {value && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 gap-1.5 text-[#23864f] border-[#23864f]/40"
                  disabled={genBusy}
                  onClick={() => generate(true)}
                  title="Keep this photo and change it with AI, e.g. make it brighter"
                >
                  <Wand2 className="w-3.5 h-3.5" /> Edit this photo
                </Button>
              )}
            </div>
            <p className="text-[10px] leading-snug text-gray-400 mt-1.5">
              {genRemaining !== null
                ? `${genRemaining} AI photos left this month. `
                : ''}
              Each new or edited photo uses 1 from your monthly allowance. Calm, healthcare-safe stock-style photos; AI images are illustrative.
            </p>
          </div>
        )}

        {value && onMeta && (
          <div className="mt-3 pt-3 border-t space-y-2">
            <p className="text-xs font-semibold text-gray-700">Photo details</p>
            <label className="block text-[11px] font-medium text-gray-500" htmlFor={`alt-${purpose}`}>Alt text (for screen readers)</label>
            <div className="flex items-center gap-1.5">
              <Input
                id={`alt-${purpose}`}
                value={altDraft}
                maxLength={160}
                onChange={(e) => setAltDraft(e.target.value)}
                onBlur={() => { if ((meta?.alt || '') !== altDraft.trim()) onMeta({ ...(meta || {}), alt: altDraft.trim() }); }}
                placeholder="Describe what the photo shows"
                className="h-8 text-xs"
              />
              {aiPlan && (
                <Button size="sm" variant="outline" className="h-8 px-2 gap-1 text-[11px] text-[#23864f] flex-shrink-0" disabled={altBusy} onClick={writeAlt} title="Write alt text with AI (free)">
                  {altBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />} AI
                </Button>
              )}
            </div>
            <div className="pt-0.5">
              <p className="text-[11px] font-medium text-gray-500 flex items-center gap-1 mb-1.5"><Crosshair className="w-3 h-3" /> Reposition &amp; fit</p>
              <div className="flex items-center gap-1 mb-2">
                {([['cover', 'Fill frame'], ['contain', 'Fit whole photo']] as const).map(([val, lbl]) => {
                  const active = (meta?.fit === 'contain' ? 'contain' : 'cover') === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onMeta({ ...(meta || {}), fit: val })}
                      className={cn(
                        'flex-1 text-[11px] rounded-md border px-2 py-1 transition-colors',
                        active ? 'border-[#23864f] bg-[#23864f]/10 text-[#23864f] font-medium' : 'border-gray-200 text-gray-500 hover:bg-gray-50',
                      )}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
              <div
                role="button"
                tabIndex={0}
                aria-label="Drag to reposition the photo"
                className="relative block w-full aspect-video rounded-lg overflow-hidden border cursor-move bg-gray-100 select-none touch-none"
                onPointerDown={startRepos}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={value} alt="" className="absolute inset-0 w-full h-full pointer-events-none" style={imageAdjustStyle(meta)} draggable={false} />
                {meta?.fit !== 'contain' && (
                  <span
                    aria-hidden
                    className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white bg-[#23864f] shadow pointer-events-none"
                    style={{ left: `${meta?.focalX ?? 50}%`, top: `${meta?.focalY ?? 50}%` }}
                  />
                )}
              </div>
              <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1"><Move className="w-2.5 h-2.5" /> Drag the photo to choose what stays in view.</p>
              <div className="flex items-center gap-2 mt-2">
                <ZoomIn className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                <input
                  type="range" min={1} max={2.5} step={0.05}
                  value={meta?.zoom ?? 1}
                  onChange={(e) => onMeta({ ...(meta || {}), zoom: parseFloat(e.target.value) })}
                  className="flex-1 accent-[#23864f] cursor-pointer"
                  aria-label="Zoom"
                />
                <button
                  type="button"
                  onClick={() => onMeta({ ...(meta || {}), focalX: 50, focalY: 50, zoom: 1, fit: 'cover' })}
                  className="text-[11px] text-[#23864f] hover:underline flex-shrink-0"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/* ----------------------- Design toolbar ----------------------------- */
function DesignBar({ form, commit }: { form: AnyForm; commit: (p: Partial<AnyForm>) => void }) {
  const activePairing = getFontPairing(form.fontPairing);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-white shadow-sm px-3 py-2.5">
      <div className="flex items-center gap-2">
        <Palette className="w-4 h-4 text-[#23864f]" />
        <span className="text-xs font-semibold text-gray-600">Theme</span>
        <div className="flex items-center gap-1.5">
          {THEME_PALETTES.map((p) => {
            const active = (form.primaryColor || '').toLowerCase() === p.primaryColor.toLowerCase();
            return (
              <button
                key={p.id}
                title={`${p.name} — ${p.description}`}
                onClick={() => commit({ primaryColor: p.primaryColor })}
                className={cn(
                  'w-6 h-6 rounded-full transition-transform hover:scale-110',
                  active ? 'ring-2 ring-offset-1 ring-gray-900' : 'ring-1 ring-black/10',
                )}
                style={{ backgroundColor: p.primaryColor }}
                aria-label={p.name}
              />
            );
          })}
        </div>
      </div>

      <div className="h-6 w-px bg-gray-200 hidden sm:block" />

      <div className="flex items-center gap-2">
        <Type className="w-4 h-4 text-[#23864f]" />
        <span className="text-xs font-semibold text-gray-600">Fonts</span>
        <Popover>
          <PopoverTrigger asChild>
            <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium text-gray-700 hover:bg-gray-50">
              {activePairing.name} <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-2" align="start">
            <p className="text-xs font-semibold text-gray-500 px-2 py-1.5">Font pairing</p>
            <div className="space-y-0.5">
              {FONT_PAIRINGS.map((fp) => {
                const active = (form.fontPairing || 'system-clean') === fp.id;
                return (
                  <button
                    key={fp.id}
                    onClick={() => commit({ fontPairing: fp.id })}
                    className={cn(
                      'w-full flex items-start gap-2 px-2 py-2 rounded-md text-left transition-colors',
                      active ? 'bg-[#23864f]/10' : 'hover:bg-gray-100',
                    )}
                  >
                    <span className={cn('mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0', active ? 'bg-[#23864f] border-[#23864f]' : 'border-gray-300')}>
                      {active && <Check className="w-3 h-3 text-white" />}
                    </span>
                    <span>
                      <span className="block text-sm font-medium text-gray-800" style={{ fontFamily: fp.heading }}>{fp.name}</span>
                      <span className="block text-[11px] text-gray-500">{fp.sample}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}

/* ----------------------- Add-section control ------------------------- */
function AddSectionButton({
  disabledSections, index, onAdd, subtle,
}: {
  disabledSections: SectionMeta[];
  index: number;
  onAdd: (id: string, index: number) => void;
  subtle?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (disabledSections.length === 0) return null;
  return (
    <div className={cn('relative flex justify-center', subtle ? 'py-0' : 'py-3')}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            data-no-mark
            data-sel="skip"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border border-dashed text-xs font-medium transition-all',
              subtle
                ? 'opacity-0 group-hover/insert:opacity-100 px-2.5 py-1 bg-white text-[#23864f] border-[#23864f]/40 shadow-sm hover:bg-[#23864f]/5'
                : 'px-4 py-2 bg-white text-[#23864f] border-[#23864f]/40 hover:bg-[#23864f]/5 shadow-sm',
            )}
          >
            <Plus className="w-3.5 h-3.5" /> Add a section
          </button>
        </PopoverTrigger>
        <PopoverContent data-no-mark data-sel="skip" onFocusOutside={(e) => e.preventDefault()} className="w-64 p-2" align="center">
          <p className="text-xs font-semibold text-gray-500 px-2 py-1.5">Insert a section here</p>
          <div className="space-y-0.5 max-h-64 overflow-y-auto">
            {disabledSections.map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  onClick={() => { onAdd(s.id, index); setOpen(false); }}
                  className="w-full flex items-center gap-2 px-2 py-2 rounded-md text-sm text-left hover:bg-[#23864f]/5 transition-colors"
                >
                  <span className="w-7 h-7 rounded-md bg-[#23864f]/10 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-4 h-4 text-[#23864f]" />
                  </span>
                  {s.label}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/* ------------------- Section background control ------------------- */
function BackgroundControl({
  sectionLabel, color, value, onChange, canAi, practiceName, specialty, onSpent,
}: {
  sectionLabel: string;
  color: string;
  value?: SectionStyle | null;
  onChange: (s: SectionStyle | null) => void;
  canAi: boolean;
  practiceName?: string;
  specialty?: string;
  onSpent?: () => void;
}) {
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const presets = sectionBgPresets(color);
  const cur: SectionStyle = value || { type: 'default' };
  const set = (patch: Partial<SectionStyle>) => onChange({ ...cur, ...patch } as SectionStyle);
  const isHex = (c?: string) => !!c && /^#[0-9a-fA-F]{6}$/.test(c);
  const generate = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/website-photo-generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purpose: 'background', aspect: '16:9', instruction: prompt.trim(), practiceName: practiceName || '', specialty: specialty || '' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) { toast.error(data?.error || 'Background generation failed. Please try again.'); return; }
      onChange({ type: 'image', imageUrl: data.url, overlay: 45, tone: 'auto' });
      onSpent?.();
      toast.success('AI background added' + (typeof data.remaining === 'number' ? ` · ${data.remaining} left this month` : ''));
    } catch {
      toast.error('Background generation failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button title="Section background" aria-label={`${sectionLabel} background`} className="p-1.5 rounded-md text-[#23864f] hover:bg-[#23864f]/10">
          <Paintbrush className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3 max-h-[80vh] overflow-y-auto" align="end">
        <p className="text-xs font-semibold text-gray-700 mb-2">{sectionLabel} background</p>
        <div className="grid grid-cols-6 gap-1.5">
          {presets.map((p) => (
            <button
              key={p.id}
              title={p.label}
              aria-label={p.label}
              onClick={() => onChange(p.style)}
              className="h-8 rounded-md ring-1 ring-black/10 hover:scale-105 transition-transform"
              style={resolveSectionBackground(p.style)?.style}
            />
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="text-[11px] font-medium text-gray-500">
            Solid color
            <input
              type="color"
              value={cur.type === 'color' && isHex(cur.color) ? cur.color : '#ffffff'}
              onChange={(e) => onChange({ type: 'color', color: e.target.value, tone: cur.tone || 'auto' })}
              className="mt-1 block w-full h-8 rounded-md border cursor-pointer"
            />
          </label>
          <div className="text-[11px] font-medium text-gray-500">
            Gradient
            <div className="mt-1 flex gap-1">
              <input
                type="color"
                aria-label="Gradient start color"
                value={cur.type === 'gradient' && isHex(cur.color) ? cur.color : '#ffffff'}
                onChange={(e) => onChange({ type: 'gradient', color: e.target.value, color2: cur.type === 'gradient' && isHex(cur.color2) ? cur.color2 : '#e3f4ea', tone: cur.tone || 'auto' })}
                className="block w-full h-8 rounded-md border cursor-pointer"
              />
              <input
                type="color"
                aria-label="Gradient end color"
                value={cur.type === 'gradient' && isHex(cur.color2) ? cur.color2 : '#e3f4ea'}
                onChange={(e) => onChange({ type: 'gradient', color: cur.type === 'gradient' && isHex(cur.color) ? cur.color : '#ffffff', color2: e.target.value, tone: cur.tone || 'auto' })}
                className="block w-full h-8 rounded-md border cursor-pointer"
              />
            </div>
          </div>
        </div>

        <p className="text-[11px] font-medium text-gray-500 mt-3 mb-1">Photo background</p>
        <div className="grid grid-cols-3 gap-1.5">
          {IMAGE_LIBRARY.map((img) => (
            <button
              key={img.id}
              title={img.label}
              onClick={() => onChange({ type: 'image', imageUrl: img.url, overlay: cur.type === 'image' ? cur.overlay ?? 45 : 45, tone: cur.tone || 'auto' })}
              className="relative aspect-video rounded-md overflow-hidden border hover:ring-2 hover:ring-[#23864f]/40"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.label} className="absolute inset-0 w-full h-full object-cover" />
              {cur.type === 'image' && cur.imageUrl === img.url && (
                <span className="absolute inset-0 bg-[#23864f]/45 flex items-center justify-center"><Check className="w-4 h-4 text-white" /></span>
              )}
            </button>
          ))}
        </div>

        {cur.type === 'image' && (
          <label className="block text-[11px] font-medium text-gray-500 mt-3">
            Darken photo for readability: {cur.overlay ?? 45}%
            <input
              type="range" min={0} max={90} step={5}
              value={cur.overlay ?? 45}
              onChange={(e) => set({ overlay: Number(e.target.value) })}
              className="block w-full mt-1 accent-[#23864f]"
            />
          </label>
        )}

        {cur.type !== 'default' && (
          <label className="block text-[11px] font-medium text-gray-500 mt-3">
            Text color
            <select
              value={cur.tone || 'auto'}
              onChange={(e) => set({ tone: e.target.value as SectionStyle['tone'] })}
              className="mt-1 block w-full h-8 text-xs rounded-md border border-gray-200 px-2 bg-white"
            >
              <option value="auto">Automatic</option>
              <option value="light">Light text</option>
              <option value="dark">Dark text</option>
            </select>
          </label>
        )}

        {canAi && (
          <div className="mt-3 pt-3 border-t">
            <p className="text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#23864f]" /> AI background
            </p>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={2}
              placeholder="e.g. soft morning light through leaves"
              className="w-full text-xs rounded-lg border px-2.5 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-[#23864f]/40"
            />
            <Button size="sm" className="w-full mt-2 gap-1.5 bg-[#23864f] hover:bg-[#1c6d41] text-white" disabled={busy} onClick={generate}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {busy ? 'Working…' : 'Generate background'}
            </Button>
            <p className="text-[10px] leading-snug text-gray-400 mt-1.5">Uses 1 AI photo from your monthly allowance.</p>
          </div>
        )}

        {cur.type !== 'default' && (
          <Button size="sm" variant="ghost" className="w-full mt-2 gap-1.5 text-gray-600" onClick={() => onChange(null)}>
            <RotateCcw className="w-3.5 h-3.5" /> Reset to default
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

/* ----------------------- Section hover shell ------------------------- */
function SectionShell({
  label, isFirst, isLast, required, canRegenerate, regenerating,
  sectionId, variant, onVariant,
  onUp, onDown, onHide, onRegenerate, background,
  selectMode, selected, onSelectToggle, registerEl, children,
}: {
  label: string;
  isFirst: boolean;
  isLast: boolean;
  required?: boolean;
  canRegenerate: boolean;
  regenerating: boolean;
  sectionId: string;
  variant?: string;
  onVariant?: (v: string) => void;
  onUp: () => void;
  onDown: () => void;
  onHide: () => void;
  onRegenerate: () => void;
  background?: React.ReactNode;
  selectMode?: boolean;
  selected?: boolean;
  onSelectToggle?: (field: string, opts?: MarkOpts) => void;
  registerEl?: (field: string, el: HTMLElement | null) => void;
  children: React.ReactNode;
}) {
  const variants = SECTION_VARIANTS[sectionId] || [];
  const showVariants = hasVariants(sectionId) && !!onVariant;
  const ref = useRef<HTMLDivElement>(null);
  const key = `section:${sectionId}`;
  useEffect(() => {
    if (!registerEl) return;
    registerEl(key, ref.current);
    return () => registerEl(key, null);
  }, [key, registerEl]);
  return (
    <div
      ref={ref}
      data-sel="1"
      className={cn('relative group scroll-mt-28', selClass('section', !!selected, false))}
      id={`site-section-${sectionId}`}
      onClickCapture={(e) => {
        if (!isOwnTarget(e, ref.current)) return;
        if (selectMode) { e.preventDefault(); e.stopPropagation(); onSelectToggle?.(key, { additive: true }); return; }
        // Always-on marking: clicking the section's own space (or its label) marks the whole section.
        onSelectToggle?.(key, { additive: e.shiftKey, focus: true });
      }}
    >
      {/* Section label pill (click it in Select mode to mark the whole section) */}
      <div className={cn(
        'absolute top-2 left-2 z-20 transition-opacity',
        selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
      )}>
        <span className={cn(
          'text-[10px] font-semibold px-2 py-0.5 rounded-full shadow inline-flex items-center gap-1 cursor-pointer',
          selected ? 'bg-white text-[#23864f] ring-2 ring-[#23864f]' : 'bg-[#23864f] text-white',
        )}>
          {selected && <Check className="w-3 h-3" />}{label}{!selected ? ' · click to mark' : ''}
        </span>
      </div>
      {/* Toolbar */}
      <div data-sel="skip" className="absolute top-2 right-2 z-20 flex items-center gap-0.5 rounded-lg bg-white/95 backdrop-blur border shadow-md px-0.5 py-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <button title="Move up" disabled={isFirst} onClick={onUp}
          className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">
          <ChevronUp className="w-4 h-4" />
        </button>
        <button title="Move down" disabled={isLast} onClick={onDown}
          className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">
          <ChevronDown className="w-4 h-4" />
        </button>
        {showVariants && (
          <Popover>
            <PopoverTrigger asChild>
              <button title="Change layout" className="p-1.5 rounded-md text-[#23864f] hover:bg-[#23864f]/10">
                <LayoutTemplate className="w-4 h-4" />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-60 p-2" align="end">
              <p className="text-xs font-semibold text-gray-500 px-1 pb-1">Layout style</p>
              <div className="space-y-0.5">
                {variants.map((v) => {
                  const active = variant === v.id;
                  return (
                    <button
                      key={v.id}
                      onClick={() => onVariant?.(v.id)}
                      className={cn(
                        'w-full flex items-start gap-2 px-2 py-2 rounded-md text-left transition-colors',
                        active ? 'bg-[#23864f]/10' : 'hover:bg-gray-100',
                      )}
                    >
                      <span className={cn('mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0', active ? 'bg-[#23864f] border-[#23864f]' : 'border-gray-300')}>
                        {active && <Check className="w-3 h-3 text-white" />}
                      </span>
                      <span>
                        <span className="block text-sm font-medium text-gray-800">{v.name}</span>
                        <span className="block text-[11px] text-gray-500">{v.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
        )}
        {canRegenerate && (
          <button title="Regenerate this section with AI" disabled={regenerating} onClick={onRegenerate}
            className="p-1.5 rounded-md text-[#23864f] hover:bg-[#23864f]/10 disabled:opacity-50">
            {regenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          </button>
        )}
        {background}
        <Popover>
          <PopoverTrigger asChild>
            <button title="Section settings" className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100">
              <Settings className="w-4 h-4" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-56 p-2" align="end">
            <p className="text-xs font-semibold text-gray-700 px-1 pb-1">{label} settings</p>
            <div className="space-y-0.5">
              <button onClick={onUp} disabled={isFirst}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-left hover:bg-gray-100 disabled:opacity-30">
                <ChevronUp className="w-4 h-4" /> Move up
              </button>
              <button onClick={onDown} disabled={isLast}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-left hover:bg-gray-100 disabled:opacity-30">
                <ChevronDown className="w-4 h-4" /> Move down
              </button>
              {canRegenerate && (
                <button onClick={onRegenerate} disabled={regenerating}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-left hover:bg-[#23864f]/10 text-[#23864f] disabled:opacity-50">
                  <Wand2 className="w-4 h-4" /> Regenerate with AI
                </button>
              )}
              <button onClick={onHide} disabled={required}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-left hover:bg-red-50 text-red-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:text-gray-400">
                <EyeOff className="w-4 h-4" /> {required ? 'Required section' : 'Hide section'}
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
      {children}
    </div>
  );
}

/* ---- Video embed helpers (module scope) ---- */
function findVideoCandidate(text: string): ParseResult | null {
  const matches = text.match(/https?:\/\/[^\s]+/gi) || [];
  for (const m of matches) {
    const res = parseVideoUrl(m);
    if (res.ok) return res;
  }
  return null;
}

function EditorVideo({ block, onRemove }: { block: VideoBlock; onRemove: () => void }) {
  return (
    <section className="relative group/vid px-4 py-8">
      <div className="max-w-3xl mx-auto relative">
        <button
          type="button"
          onClick={onRemove}
          className="absolute -top-2 -right-2 z-10 p-1.5 rounded-full bg-white border shadow text-red-600 opacity-0 group-hover/vid:opacity-100 transition-opacity hover:bg-red-50"
          title="Remove video"
          aria-label="Remove video"
        >
          <Trash2 className="w-4 h-4" />
        </button>
        <WebsiteVideoEmbed block={block} />
      </div>
    </section>
  );
}

const FIELD_LABELS: Record<string, string> = {
  faqItems: 'FAQ', sectionStyles: 'Backgrounds', sectionVariants: 'Layouts', fontPairing: 'Fonts', primaryColor: 'Theme', enabledSections: 'Sections',
};

/** Inline (no popover) so it can live inside the assistant's Add menu. */
function AddVideoControl({
  sections, onAdd, onDone,
}: {
  sections: { id: string; label: string }[];
  onAdd: (url: string, title: string, after: string) => boolean;
  onDone?: () => void;
}) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [after, setAfter] = useState('end');
  const submit = () => {
    if (!url.trim()) { toast.error('Paste a YouTube, Vimeo, or Loom link first.'); return; }
    const ok = onAdd(url.trim(), title.trim(), after);
    if (ok) { setUrl(''); setTitle(''); setAfter('end'); onDone?.(); }
  };
  return (
    <div>
      <p className="text-[11px] font-semibold text-gray-500 mb-1 inline-flex items-center gap-1"><Film className="w-3.5 h-3.5" /> Embed a video</p>
      <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="YouTube, Vimeo, or Loom link" className="h-8 text-xs mb-1.5" />
      <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Caption (optional)" className="h-8 text-xs mb-1.5" />
      <div className="flex gap-1.5">
        <select value={after} onChange={(e) => setAfter(e.target.value)} className="flex-1 h-8 text-xs rounded-md border border-gray-200 px-2 bg-white" aria-label="Place video">
          {sections.map((s) => (
            <option key={s.id} value={s.id}>After {s.label}</option>
          ))}
          <option value="end">At the bottom</option>
        </select>
        <Button size="sm" onClick={submit} className="bg-[#23864f] hover:bg-[#1c6d41] text-white h-8 text-xs">
          <Plus className="w-3.5 h-3.5 mr-1" /> Add
        </Button>
      </div>
    </div>
  );
}

/* ============================ MAIN CANVAS ============================ */
export function WebsiteEditableCanvas({
  form, setForm, settings, allSections, previewMode, canUseAi = false, canEmbedBooking = false, onSelectSection,
  onAutosave, moveSectionUp, moveSectionDown, toggleSection, applyAiEdit,
  requestScopedEdit, onReviewSuggestion, onUndo, onRedo, canUndo, canRedo, appliedKeys,
  onNavigate, onPublish, servicePages, onPagesChanged, onPreviewPage,
}: Props) {
  const architecture = parseArchitecture(form.siteArchitecture);
  const color = form.primaryColor || '#23864f';
  const profile = settings?.user?.practiceProfile;
  // Same rule as the live site: a bare login handle like "testing" is never shown as the provider's name.
  const providerName = displayProviderName(settings?.user) || 'Your Name';
  const practiceName = profile?.practiceName || providerName || 'Your Practice';
  const specialtyLabel = (profile?.specialties?.filter(Boolean).slice(0, 3).join(', ')) || '';

  const [regenId, setRegenId] = useState<string | null>(null);

  /* ---- Mark & edit (click-select + encircle) ---- */
  const [tool, setTool] = useState<AssistantTool>('none');
  const selectMode = tool === 'select';
  const penMode = tool === 'lasso';
  const [liveHits, setLiveHits] = useState<string[]>([]);
  const [allowance, setAllowance] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<{ text: string; n: number; submit?: boolean } | null>(null);
  /** Other panels (voice panel, health report) can hand a prompt to the assistant. */
  useEffect(() => {
    const onPrefill = (e: Event) => {
      const d = (e as CustomEvent<{ text?: string; submit?: boolean }>).detail;
      if (!d?.text) return;
      setPrefill(prev => ({ text: d.text as string, n: (prev?.n || 0) + 1, submit: !!d.submit }));
    };
    window.addEventListener('np:website-assistant-prefill', onPrefill);
    return () => window.removeEventListener('np:website-assistant-prefill', onPrefill);
  }, []);
  /** Streaming plan checklist for the assistant (null when idle). */
  const [agentProgress, setAgentProgress] = useState<AssistantProgressStep[] | null>(null);
  const agentProgressRef = useRef<AssistantProgressStep[] | null>(null);
  useEffect(() => { agentProgressRef.current = agentProgress; }, [agentProgress]);
  const agentAbortRef = useRef<AbortController | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [scopedBusy, setScopedBusy] = useState(false);
  const [penPts, setPenPts] = useState<{ x: number; y: number }[]>([]);
  /** The last drawn circle, kept on screen (faded) while the marked change is being applied. */
  const [lastLoop, setLastLoop] = useState<{ x: number; y: number }[]>([]);
  /** Bumped after every mark so the assistant opens with the cursor ready. */
  const [markSignal, setMarkSignal] = useState<{ n: number; focus: boolean } | null>(null);
  const [preview, setPreview] = useState<null | {
    fields: string[]; changes: any; summary: string; notes: string;
    anchor: { x: number; y: number }; instruction: string;
  }>(null);
  const elRegistry = useRef<Map<string, HTMLElement>>(new Map());
  const frameRef = useRef<HTMLDivElement>(null);
  const penDrawing = useRef(false);
  const penPtsRef = useRef<{ x: number; y: number }[]>([]);
  /** Always-on drag-to-circle: where the pointer went down, and whether it turned into a drag. */
  const pressRef = useRef<{ x: number; y: number; id: number; allowed: boolean } | null>(null);
  const justLassoed = useRef(false);
  const hoverEl = useRef<HTMLElement | null>(null);

  const registerEl = useCallback((field: string, el: HTMLElement | null) => {
    if (el) elRegistry.current.set(field, el);
    else elRegistry.current.delete(field);
  }, []);

  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /* ---- Floating inline toolbar: AI micro-actions above the text being edited ---- */
  const [focusField, setFocusField] = useState<{ field: string; top: number; left: number } | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const placeToolbar = (field: string, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const top = r.top - 48 >= 8 ? r.top - 48 : r.bottom + 8;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - 320));
    setFocusField({ field, top, left });
  };
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !canUseAi) return;
    const onFocusIn = (e: FocusEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.('[data-field][contenteditable="true"]') as HTMLElement | null;
      const field = el?.getAttribute('data-field');
      if (focusTimer.current) clearTimeout(focusTimer.current);
      if (!el || !field || resolveTarget(field).aiLocked) { setFocusField(null); return; }
      placeToolbar(field, el);
    };
    const onFocusOut = () => {
      if (focusTimer.current) clearTimeout(focusTimer.current);
      focusTimer.current = setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        if (active?.closest?.('[data-inline-toolbar]') || (active && frame.contains(active) && active.getAttribute('contenteditable') === 'true')) return;
        setFocusField(null);
      }, 150);
    };
    frame.addEventListener('focusin', onFocusIn);
    frame.addEventListener('focusout', onFocusOut);
    return () => { frame.removeEventListener('focusin', onFocusIn); frame.removeEventListener('focusout', onFocusOut); };
  }, [canUseAi]);
  useEffect(() => {
    if (!focusField) return;
    const sync = () => { const el = elRegistry.current.get(focusField.field); if (el) placeToolbar(focusField.field, el); };
    window.addEventListener('scroll', sync, true);
    window.addEventListener('resize', sync);
    return () => { window.removeEventListener('scroll', sync, true); window.removeEventListener('resize', sync); };
  }, [focusField?.field]); // eslint-disable-line react-hooks/exhaustive-deps
  // Esc closes the suggestion bubble / inline toolbar and leaves the text box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setPreview(null);
      setFocusField(null);
      const active = document.activeElement as HTMLElement | null;
      if (active && frameRef.current?.contains(active) && active.getAttribute('contenteditable') === 'true') active.blur();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const INLINE_ACTIONS: { label: string; prompt: string }[] = [
    { label: 'Shorten', prompt: 'Make this shorter and tighter without losing the meaning.' },
    { label: 'Expand', prompt: 'Expand this a little with one or two specific, helpful details.' },
    { label: 'My voice', prompt: 'Rewrite this in my own voice, keeping my tone and preferred wording.' },
  ];
  const runInline = (prompt: string) => {
    if (!focusField || scopedBusy) return;
    const field = focusField.field;
    // Commit any typing first (blur → onCommit → setForm), then ask AI about the saved text.
    const active = document.activeElement as HTMLElement | null;
    if (active && frameRef.current?.contains(active)) active.blur();
    setFocusField(null);
    setTimeout(() => { void runScoped(prompt, [field]); }, 60);
  };

  /**
   * Mark one item. With no opts (chip "x", Select mode) it toggles; a plain click replaces the
   * selection with that item; Shift-click adds/removes it. `focus` opens the assistant ready to type.
   */
  const toggleField = useCallback((field: string, opts?: MarkOpts) => {
    const additive = opts ? !!opts.additive : true;
    setSelected((prev) => {
      if (additive) return prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field];
      return prev.length === 1 && prev[0] === field ? prev : [field];
    });
    if (opts) {
      setLastLoop([]);
      setLiveHits([]);
      setMarkSignal({ n: Date.now(), focus: !!opts.focus });
    }
  }, [setSelected, setLastLoop, setLiveHits, setMarkSignal]);

  const clearSelection = useCallback(() => {
    setSelected([]);
    setTool('none');
    setPenPts([]);
    setLastLoop([]);
    setLiveHits([]);
  }, [setSelected, setTool, setPenPts, setLastLoop, setLiveHits]);

  const isSel = (k: string) => selected.includes(k) || liveHits.includes(k);

  /* ---- "Changed" glow + scroll to the first change ---- */
  const glow = useCallback((fields: string[]) => {
    const prefixes = fields.map((f) => (
      f === 'faqItems' ? 'faq:' : f === 'sectionStyles' ? 'bg:' : f === 'testimonials' ? 'testimonial:'
        : f === 'heroImageUrl' ? 'img:hero' : f === 'providerPhotoUrl' ? 'img:provider'
          : (f === 'sectionVariants' || f === 'enabledSections') ? 'section:' : f
    ));
    setTimeout(() => {
      const els: HTMLElement[] = [];
      elRegistry.current.forEach((el, key) => {
        if (prefixes.some((p) => key === p || (p.endsWith(':') && key.startsWith(p)))) els.push(el);
      });
      els.forEach((el) => {
        el.style.boxShadow = '0 0 0 3px #23864f, 0 0 24px rgba(35,134,79,.45)';
        setTimeout(() => { el.style.boxShadow = ''; }, 6000);
      });
      els[0]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }, []);

  useEffect(() => {
    if (appliedKeys && appliedKeys.n > 0) glow(appliedKeys.keys);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedKeys?.n]);

  /* ---- AI photo allowance (shared by photos, photo edits and backgrounds) ---- */
  const refreshAllowance = useCallback(async () => {
    try {
      const res = await fetch('/api/website-photo-generate');
      if (!res.ok) { setAllowance(null); return; }
      const d = await res.json();
      if (!d?.allowed) setAllowance(null);
      else if (d.unlimited) setAllowance('Unlimited AI photos');
      else setAllowance(`AI photos: ${d.remaining} of ${d.limit} left this month`);
    } catch { setAllowance(null); }
  }, []);
  useEffect(() => { if (canUseAi) refreshAllowance(); }, [canUseAi, refreshAllowance]);

  /* ---- Site Agent: short rolling memory (browser-only, last turns) ---- */
  const memoryRef = useRef<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const localNeedAvailable = !!(profile?.officeZip || profile?.zipCode);
  const pool = useReferralPool();

  /** Current editable content, sent to the agent so it reasons over the real page. */
  const snapshot = useCallback(() => ({
    heroTitle: form.heroTitle,
    heroSubtitle: form.heroSubtitle,
    aboutContent: form.aboutContent,
    servicesContent: form.servicesContent,
    ctaLabel: form.ctaLabel,
    tone: form.tone,
    enabledSections: form.enabledSections,
    primaryColor: form.primaryColor,
    fontPairing: form.fontPairing,
    bookingType: form.bookingType,
    bookingUrl: form.bookingUrl,
    bookingEmbedUrl: form.bookingEmbedUrl,
    stickyBooking: form.stickyBooking,
    seoTitle: form.seoTitle,
    seoDescription: form.seoDescription,
    contactEmail: form.contactEmail,
    contactPhone: form.contactPhone,
    faqItems: form.faqItems,
    testimonials: form.testimonials,
    sectionVariants: form.sectionVariants,
    sectionStyles: form.sectionStyles,
    videoBlocks: form.videoBlocks,
    imageMeta: form.imageMeta,
    heroImageUrl: form.heroImageUrl,
    providerPhotoUrl: form.providerPhotoUrl,
  }), [form]);

  /** AI photo — executor shape: owns confirm, allowance, commit; reports status on failure. */
  const runPhotoAction = async (a: { tool: string; target: string; mode: 'new' | 'edit'; prompt: string }): Promise<{ ok: boolean; status?: number; note: string }> => {
    const target = a.target || 'hero';
    const isBg = target.startsWith('bg:');
    const sec = isBg ? target.slice(3) : 'hero';
    const editing = a.mode === 'edit';
    const label = isBg ? `${sectionName(sec)} background` : 'hero photo';
    if (!window.confirm(`${editing ? 'Edit' : 'Create'} the ${label} with AI? This uses 1 AI photo from your monthly allowance.`)) {
      return { ok: false, note: 'Cancelled. No AI photo was used.' };
    }
    const sourceUrl = editing ? (isBg ? form.sectionStyles?.[sec]?.imageUrl : form.heroImageUrl) : undefined;
    try {
      const res = await fetch('/api/website-photo-generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: isBg ? 'background' : 'hero', aspect: '16:9', instruction: a.prompt || '',
          practiceName, specialty: specialtyLabel, ...(sourceUrl ? { sourceUrl } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) return { ok: false, status: res.status, note: data?.error || 'The AI photo could not be created. Please try again.' };
      if (isBg) commitStyle(sec, { type: 'image', imageUrl: data.url, overlay: 45, tone: 'auto' });
      else commit({ heroImageUrl: data.url });
      refreshAllowance();
      glow([isBg ? 'sectionStyles' : 'heroImageUrl']);
      return { ok: true, note: `${editing ? 'Edited' : 'Created'} the ${label}. Use Undo if you prefer the previous look.` };
    } catch {
      return { ok: false, note: 'The AI photo could not be created. Please try again.' };
    }
  };

/** Create / update / show / hide / reorder a service page via the service-pages API, then refresh the builder list. */
  const runPageAction = async (a: { op: 'create' | 'update' | 'show' | 'hide' | 'up' | 'down' | 'top' | 'bottom' | 'seo'; id?: string; title?: string; heroHeadline?: string; content?: string; seoTitle?: string; seoDescription?: string }): Promise<{ ok: boolean; note: string }> => {
    try {
      // Create / update: write page text.
      if (a.op === 'create' || a.op === 'update') {
        const res = await fetch('/api/service-pages', {
          method: a.op === 'create' ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(a.op === 'create'
            ? { title: a.title, heroHeadline: a.heroHeadline, content: a.content }
            : { id: a.id, title: a.title, heroHeadline: a.heroHeadline, content: a.content }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, note: data?.error || 'That page could not be saved.' };
        onPagesChanged?.();
        return { ok: true, note: a.op === 'create' ? `Created the “${a.title}” page.` : 'Updated the page.' };
      }
      // Show / hide: toggle whether the page appears in the menu.
      if (a.op === 'show' || a.op === 'hide') {
        const res = await fetch('/api/service-pages', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: a.id, published: a.op === 'show' }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, note: data?.error || 'That page could not be updated.' };
        onPagesChanged?.();
        return { ok: true, note: a.op === 'show' ? 'Showing that page in the menu.' : 'Hid that page from the menu.' };
      }
      // SEO: write the search title / description for one page.
      if (a.op === 'seo') {
        const res = await fetch('/api/service-pages', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: a.id, seoTitle: a.seoTitle, seoDescription: a.seoDescription }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, note: data?.error || 'That page could not be updated.' };
        onPagesChanged?.();
        return { ok: true, note: 'Updated the search title and description for that page.' };
      }
      // Reorder: up / down / top / bottom — recompute sortOrder from the current list.
      const listRes = await fetch('/api/service-pages');
      const list: Array<{ id: string; sortOrder?: number }> = await listRes.json().catch(() => []);
      if (!Array.isArray(list) || list.length < 2) return { ok: true, note: 'There is nothing to reorder.' };
      const ordered = [...list].sort((x, y) => (x.sortOrder ?? 0) - (y.sortOrder ?? 0));
      const idx = ordered.findIndex((pg) => pg.id === a.id);
      if (idx < 0) return { ok: false, note: 'That page could not be found.' };
      let target = idx;
      if (a.op === 'up') target = Math.max(0, idx - 1);
      else if (a.op === 'down') target = Math.min(ordered.length - 1, idx + 1);
      else if (a.op === 'top') target = 0;
      else if (a.op === 'bottom') target = ordered.length - 1;
      if (target === idx) return { ok: true, note: 'That page is already there.' };
      const [moved] = ordered.splice(idx, 1);
      ordered.splice(target, 0, moved);
      const puts = ordered
        .map((pg, i) => (pg.sortOrder === i ? null : fetch('/api/service-pages', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: pg.id, sortOrder: i }),
        })))
        .filter(Boolean) as Promise<Response>[];
      await Promise.all(puts);
      onPagesChanged?.();
      return { ok: true, note: 'Reordered your service pages.' };
    } catch {
      return { ok: false, note: 'That page could not be saved.' };
    }
  };

  /** Post a recovery followUp back to the agent (photo/embed failures). */
  const postFollowUp = async (fu: any): Promise<AgentResponse | null> => {
    try {
      const res = await fetch('/api/website-agent', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: '', current: snapshot(), scope: selected,
          memory: memoryRef.current.slice(-6), servicePages: servicePages || [],
          followUp: fu, localNeedAvailable,
        }),
      });
      if (!res.ok) return null;
      return (await res.json()) as AgentResponse;
    } catch { return null; }
  };

  /** Free navigation: scroll+glow a section inside the canvas, else bubble up to the builder. */
  const navigate = (to: string) => {
    if (to.startsWith('section:')) {
      const id = to.slice('section:'.length);
      onSelectSection?.(id);
      glow(['section:' + id]);
    } else {
      onNavigate?.(to);
    }
  };

  const anchorFor = (fields: string[]) => {
    for (const f of fields) {
      const el = elRegistry.current.get(f);
      if (el) {
        const r = el.getBoundingClientRect();
        return { x: Math.max(12, Math.min(r.left + 24, window.innerWidth - 360)), y: r.bottom + 8 };
      }
    }
    return { x: Math.max(12, window.innerWidth / 2 - 180), y: 120 };
  };

  const runScoped = async (instruction: string, fields: string[]) => {
    if (!requestScopedEdit || fields.length === 0) {
      return { changes: {}, summary: '', notes: 'Select a part of the page to edit first.' };
    }
    setScopedBusy(true);
    try {
      const res = await requestScopedEdit(instruction, fields);
      if (!res) return { changes: {}, summary: '', notes: 'That edit could not be completed.' };
      const changeKeys = res.changes ? Object.keys(res.changes) : [];
      if (changeKeys.length === 0) {
        return { changes: {}, summary: res.summary || '', notes: res.notes || (res.intent ? '' : 'No changes were suggested.'), intent: res.intent };
      }
      if (res.warnings && res.warnings.length > 0) {
        onReviewSuggestion?.({ changes: res.changes, summary: res.summary, notes: res.notes, warnings: res.warnings, instruction });
        return { changes: res.changes, summary: res.summary || '', notes: 'Please review the flagged details before applying.' };
      }
      setPreview({ fields, changes: res.changes, summary: res.summary || '', notes: res.notes || '', anchor: anchorFor(fields), instruction });
      return { changes: res.changes, summary: res.summary || '', notes: res.notes || '', intent: res.intent };
    } finally {
      setScopedBusy(false);
    }
  };

  const handleAssistantSubmit = async (instruction: string): Promise<AssistantResult> => {
    // The Site Agent plans and carries out the whole request (edits, navigation,
    // photos, pages, publish, embeds). The client only executes what it returns.
    let resp: AgentResponse | null = null;
    const payload = {
      message: instruction, current: snapshot(), scope: selected,
      memory: memoryRef.current.slice(-6), servicePages: servicePages || [],
      localNeedAvailable,
    };
    const unreachable = 'The assistant could not reach the service just now. Please try again in a moment.';
    const stopped = (): AssistantResult => ({ changes: {}, summary: '', notes: 'Stopped. Nothing was changed.' });
    const ac = new AbortController();
    agentAbortRef.current?.abort();
    agentAbortRef.current = ac;
    setAgentProgress(null);
    /** Labels of plan steps the service finished before a connection dropped (nothing is applied until "done"). */
    const doneSteps = () => (agentProgressRef.current || []).filter((st) => st.status === 'done').map((st) => st.label);
    /** Snapshot of the fields before this request, for the per-field before/after card. */
    const before: Record<string, unknown> = { ...(form as unknown as Record<string, unknown>) };
    const touched: Record<string, unknown> = {};

    type Early = { early: AssistantResult };
    // One attempt = streamed request, falling back to a plain JSON request. Throws on network failure.
    const attempt = async (): Promise<AgentResponse | Early> => {
      // Streamed plan: "plan" → "step"… → "done" (same JSON as the plain path).
      // The checklist ticks live; the actions are applied once on "done" so the
      // change still lands as ONE undo entry. Stop aborts before anything applies.
      let streamed: AgentResponse | null = null;
      let streamFailed = false;
      try {
        const res = await fetch('/api/website-agent', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, stream: true }), signal: ac.signal,
        });
        if (res.status === 403) {
          memoryRef.current.push({ role: 'user', text: instruction });
          return { early: { changes: {}, summary: '', notes: 'AI editing is available on the Starter and Pro plans. Upgrade to let the assistant make changes for you.' } };
        }
        if (!res.ok || !res.body || !/text\/event-stream/.test(res.headers.get('content-type') || '')) throw new Error('nostream');
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        let errored: string | null = null;
        const handle = (event: string, raw: string) => {
          let data: any = null;
          try { data = JSON.parse(raw); } catch { return; }
          if (event === 'plan' && Array.isArray(data?.steps)) {
            setAgentProgress(data.steps.map((st: any) => ({ label: String(st?.label || 'Step'), why: typeof st?.why === 'string' ? st.why : '', status: 'pending' as const })));
          } else if (event === 'step' && typeof data?.index === 'number') {
            setAgentProgress((p) => p ? p.map((st, i) => (i === data.index ? { ...st, status: data.status === 'done' ? 'done' : data.status === 'error' ? 'error' : 'running' } : st)) : p);
          } else if (event === 'done') {
            streamed = data as AgentResponse;
          } else if (event === 'error') {
            errored = typeof data?.error === 'string' ? data.error : unreachable;
          }
        };
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let idx: number;
          while ((idx = buf.indexOf('\n\n')) >= 0) {
            const chunk = buf.slice(0, idx); buf = buf.slice(idx + 2);
            let ev = 'message'; const dataLines: string[] = [];
            for (const line of chunk.split('\n')) {
              if (line.startsWith('event:')) ev = line.slice(6).trim();
              else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
            }
            if (dataLines.length) handle(ev, dataLines.join('\n'));
          }
        }
        if (errored) { memoryRef.current.push({ role: 'user', text: instruction }); return { early: { changes: {}, summary: '', notes: errored } }; }
        if (!streamed) throw new Error('nostream');
      } catch (e: any) {
        if (e?.name === 'AbortError') throw e;
        streamFailed = true;
      }
      if (streamed) return streamed;
      if (!streamFailed) throw new Error('nostream');
      // Fallback: plain JSON request (no live checklist).
      const res = await fetch('/api/website-agent', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: ac.signal,
      });
      if (res.status === 403) {
        memoryRef.current.push({ role: 'user', text: instruction });
        return { early: { changes: {}, summary: '', notes: 'AI editing is available on the Starter and Pro plans. Upgrade to let the assistant make changes for you.' } };
      }
      if (!res.ok) throw new Error('http ' + res.status);
      return (await res.json()) as AgentResponse;
    };

    try {
      // Auto-retry once on a network/stream failure; Stop and server-side answers return immediately.
      for (let n = 0; n < 2 && !resp; n++) {
        try {
          const r = await attempt();
          if ('early' in r) return r.early;
          resp = r;
        } catch (e: any) {
          if (e?.name === 'AbortError') { memoryRef.current.push({ role: 'user', text: instruction }); return stopped(); }
          if (n === 0) await new Promise((r) => setTimeout(r, 900));
        }
      }
    } finally {
      if (agentAbortRef.current === ac) agentAbortRef.current = null;
      // Keep the finished checklist visible briefly, then clear it.
      setTimeout(() => setAgentProgress(null), 2500);
    }
    if (!resp) {
      memoryRef.current.push({ role: 'user', text: instruction });
      return { changes: {}, summary: '', notes: unreachable, retry: true, partial: doneSteps() };
    }

    const handlers: AgentHandlers = {
      applyPatch: (patch) => { Object.assign(touched, patch); commit(patch); },
      glow,
      navigate,
      runPhoto: runPhotoAction,
      runPage: runPageAction,
      runPublish: (op) => (onPublish ? onPublish(op) : Promise.resolve({ ok: false, note: 'Publishing is handled from the toolbar.' })),
      runReview: () => { void findImprovements(); },
      postFollowUp,
      notify: (kind, text) => { if (kind === 'error') toast.error(text); else toast.success(text); },
    };

    const result = await executeAgentActions(resp, handlers);

    memoryRef.current.push({ role: 'user', text: instruction });
    memoryRef.current.push({ role: 'assistant', text: result.ask || result.summary || result.notes || 'Done.' });
    if (memoryRef.current.length > 12) memoryRef.current = memoryRef.current.slice(-12);
    if (result.ok) clearSelection();
    // Per-field before/after for everything this request changed (so each one can be undone on its own).
    const applied: AppliedField[] = Object.keys(touched)
      .filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(touched[k] ?? null))
      .map((k) => ({ key: k, label: FIELD_LABELS[k] || resolveTarget(k).short || k, before: before[k], after: touched[k] }));
    return { changes: {}, summary: result.summary, notes: result.notes, ok: result.ok, ask: result.ask, options: result.options, applied: applied.length ? applied : undefined };
  };

  /** Put one field back to what it was before the assistant's last request. */
  const revertAssistantField = (key: string, value: unknown) => { commit({ [key]: value } as Partial<AnyForm>); };

  const stopAssistant = () => { agentAbortRef.current?.abort(); };

  /** Read a logo / business card / flyer photo for colours, contact facts and headline ideas. Never applies anything itself. */
  const analyzePhoto = async (file: File): Promise<PhotoAnalysis | null> => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 6 * 1024 * 1024) return null;
    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ''));
        r.onerror = () => reject(new Error('read'));
        r.readAsDataURL(file);
      });
      const res = await fetch('/api/website-photo-analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: dataUrl }) });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.analysis || null;
    } catch { return null; }
  };

  /**
   * Teach the voice profile from a kept or discarded copy edit. Fire-and-forget:
   * only string (copy) fields are sent; the server strips locked fields
   * (testimonials, contact, credentials, insurance) so facts never leak in.
   */
  const recordVoice = useCallback((action: 'approve' | 'reject', changes: Record<string, any>) => {
    try {
      for (const [field, after] of Object.entries(changes || {})) {
        if (typeof after !== 'string' || !after.trim()) continue;
        void fetch('/api/website-voice', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, field, after }),
        }).catch(() => {});
      }
    } catch {}
  }, []);

  const keepPreview = () => {
    if (!preview) return;
    commit(preview.changes);
    recordVoice('approve', preview.changes);
    glow(Object.keys(preview.changes));
    toast.success('Edit applied');
    setPreview(null);
    clearSelection();
  };

  const retryPreview = async () => {
    if (!preview) return;
    await runScoped(preview.instruction, preview.fields);
  };

  /* ---- mark by click or by circling (always on) ---- */
  const relPoint = (e: React.PointerEvent) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  /** Soft outline on the innermost markable item under the pointer (one at a time, not its parents). */
  const trackHover = (e: React.PointerEvent) => {
    if (penDrawing.current) return;
    const t = (e.target as HTMLElement | null)?.closest?.('[data-sel]') as HTMLElement | null;
    const next = t && t.getAttribute('data-sel') !== 'skip' ? t : null;
    if (next === hoverEl.current) return;
    hoverEl.current?.removeAttribute('data-hover');
    next?.setAttribute('data-hover', '1');
    hoverEl.current = next;
  };
  const clearHover = () => {
    hoverEl.current?.removeAttribute('data-hover');
    hoverEl.current = null;
  };

  const beginLoop = (e: React.PointerEvent, first: { x: number; y: number }) => {
    penDrawing.current = true;
    penPtsRef.current = [first];
    setPenPts([first]);
    setLastLoop([]);
    clearHover();
    try { window.getSelection()?.removeAllRanges(); } catch {}
    try { frameRef.current?.setPointerCapture(e.pointerId); } catch {}
  };

  const penDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest?.('[data-sel="skip"]')) { pressRef.current = null; return; }
    const p = relPoint(e);
    if (penMode) { beginLoop(e, p); return; }
    // Always-on: a drag anywhere draws a circle — except while typing inside a text box,
    // where dragging must keep selecting text. Touch keeps scrolling unless Circle (L) is on.
    const editing = target?.closest?.('[contenteditable="true"]');
    const allowed = e.pointerType !== 'touch' && !(editing && document.activeElement === editing);
    pressRef.current = { x: p.x, y: p.y, id: e.pointerId, allowed };
  };
  const penMove = (e: React.PointerEvent) => {
    if (!penDrawing.current) {
      trackHover(e);
      const press = pressRef.current;
      if (!press || !press.allowed || press.id !== e.pointerId) return;
      const p = relPoint(e);
      if (Math.hypot(p.x - press.x, p.y - press.y) < 8) return;
      beginLoop(e, { x: press.x, y: press.y });
    }
    const p = relPoint(e);
    penPtsRef.current = [...penPtsRef.current, p];
    setPenPts(penPtsRef.current);
    if (penPtsRef.current.length % 4 === 0) setLiveHits(hitTest(penPtsRef.current));
  };

  /**
   * Forgiving circle: an item counts when the loop covers about a third of it, crosses it, or holds its
   * center. Containers (sections, backgrounds) only count when the loop clearly means the whole thing,
   * so circling a headline marks the headline, not the entire section around it.
   */
  const hitTest = (pts: { x: number; y: number }[]): string[] => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || pts.length < 3) return [];
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const lx = Math.min(...xs), rx = Math.max(...xs), ty = Math.min(...ys), by = Math.max(...ys);
    const loopArea = Math.max(1, (rx - lx) * (by - ty));
    const hits: Array<{ key: string; el: HTMLElement; cover: number; big: boolean }> = [];
    elRegistry.current.forEach((el, key) => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const L = r.left - rect.left, T = r.top - rect.top, R = L + r.width, B = T + r.height;
      const elArea = r.width * r.height;
      const big = elArea > loopArea * 3;
      const corners = [[L, T], [R, T], [L, B], [R, B]].filter(([x, y]) => pointInPoly(x, y, pts)).length;
      const center = pointInPoly((L + R) / 2, (T + B) / 2, pts) && !big;
      const ix = Math.max(0, Math.min(rx, R) - Math.max(lx, L)), iy = Math.max(0, Math.min(by, B) - Math.max(ty, T));
      const cover = (ix * iy) / elArea;
      const crosses = !big && pts.some((p, i) => i > 0 && segCrossesRect(pts[i - 1], p, L, T, R, B));
      if (corners >= 1 || center || cover >= 0.33 || crosses) hits.push({ key, el, cover, big });
    });
    // Innermost wins: drop any hit that merely contains another hit, unless most of it was circled.
    const keep = hits.filter((h) => h.cover >= 0.6 || !hits.some((o) => o !== h && h.el !== o.el && h.el.contains(o.el)));
    return keep.map((h) => h.key);
  };

  /** A loop around nothing still means something: pick the section under it (or the nearest one). */
  const nearestSection = (pts: { x: number; y: number }[]): string | null => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || !pts.length) return null;
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    let best: { key: string; d: number } | null = null;
    elRegistry.current.forEach((el, key) => {
      if (!key.startsWith('section:') && key !== 'nav:bar') return;
      const r = el.getBoundingClientRect();
      const L = r.left - rect.left, T = r.top - rect.top, R = L + r.width, B = T + r.height;
      const inside = cx >= L && cx <= R && cy >= T && cy <= B;
      const d = inside ? 0 : Math.hypot(Math.max(L - cx, 0, cx - R), Math.max(T - cy, 0, cy - B));
      if (!best || d < best.d) best = { key, d };
    });
    return best ? (best as { key: string; d: number }).key : null;
  };

  const penUp = (e?: React.PointerEvent) => {
    pressRef.current = null;
    if (!penDrawing.current) return;
    penDrawing.current = false;
    if (e) { try { frameRef.current?.releasePointerCapture(e.pointerId); } catch {} }
    justLassoed.current = true;
    setTimeout(() => { justLassoed.current = false; }, 0);
    const pts = penPtsRef.current;
    penPtsRef.current = [];
    setPenPts([]);
    setLiveHits([]);
    setTool('none');
    if (pts.length < 3) return;
    let hits = hitTest(pts);
    if (!hits.length) {
      const near = nearestSection(pts);
      if (near) hits = [near];
    }
    if (!hits.length) return;
    setSelected((prev) => (e?.shiftKey ? Array.from(new Set([...prev, ...hits])) : hits));
    setLastLoop(pts);
    setMarkSignal({ n: Date.now(), focus: true });
  };

  /* ---- font loading ---- */
  const pairing = getFontPairing(form.fontPairing);
  useEffect(() => {
    if (!pairing.googleHref) return;
    const id = `canvas-font-${pairing.id}`;
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = pairing.googleHref;
    document.head.appendChild(link);
  }, [pairing.googleHref, pairing.id]);

  const commit = (patch: Partial<AnyForm>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    onAutosave();
  };

  const commitStyle = (id: string, s: SectionStyle | null) => {
    setForm((p) => {
      const next: Record<string, SectionStyle> = { ...(p.sectionStyles || {}) };
      if (s) next[id] = s; else delete next[id];
      return { ...p, sectionStyles: next };
    });
    onAutosave();
  };
  const commitMeta = (slot: 'hero' | 'provider', m: ImageMeta) => commit({ imageMeta: { ...(form.imageMeta || {}), [slot]: m } });

  const setVariant = (sectionId: string, v: string) => {
    setForm((prev) => ({ ...prev, sectionVariants: { ...(prev.sectionVariants || {}), [sectionId]: v } }));
    onAutosave();
  };

  const enabled = form.enabledSections || [];
  const disabledSections = allSections.filter((s) => !enabled.includes(s.id));
  const metaOf = (id: string) => allSections.find((s) => s.id === id);

  /* ---- Video embeds ---- */
  const videoBlocks: VideoBlock[] = Array.isArray(form.videoBlocks) ? form.videoBlocks : [];
  const videosFor = (sectionId: string) => videoBlocks.filter((b) => b.after === sectionId);
  const trailingVideos = videoBlocks.filter((b) => !enabled.includes(b.after));

  const addVideo = (url: string, title: string, after: string): boolean => {
    const res = parseVideoUrl(url);
    if (!res.ok) { toast.error(res.error || 'That video link is not supported yet.'); return false; }
    const block: VideoBlock = {
      id: 'vid_' + Math.random().toString(36).slice(2, 10),
      host: res.host!,
      embedUrl: res.embedUrl!,
      after: after || 'end',
      ...(title ? { title } : {}),
    };
    setForm((prev) => ({ ...prev, videoBlocks: [...(Array.isArray(prev.videoBlocks) ? prev.videoBlocks : []), block] }));
    onAutosave();
    toast.success('Video added');
    return true;
  };

  const removeVideo = (id: string) => {
    setForm((prev) => ({ ...prev, videoBlocks: (Array.isArray(prev.videoBlocks) ? prev.videoBlocks : []).filter((b: VideoBlock) => b.id !== id) }));
    onAutosave();
    toast.success('Video removed');
  };

  const addSectionAt = (sectionId: string, index: number) => {
    setForm((prev) => {
      if (prev.enabledSections.includes(sectionId)) return prev;
      const arr = [...prev.enabledSections];
      arr.splice(index, 0, sectionId);
      return { ...prev, enabledSections: arr };
    });
    onAutosave();
    toast.success(`${metaOf(sectionId)?.label || 'Section'} added`);
  };

  const regenerateSection = async (id: string) => {
    const instructions: Record<string, string> = {
      hero: 'Rewrite the hero headline (heroTitle) and subtitle (heroSubtitle) to be fresh, warm, and inviting. Keep the headline under 8 words and the subtitle under 20 words.',
      about: 'Rewrite the About section (aboutContent) so it is warm, trustworthy, and concise. Two short paragraphs. Do not invent credentials or outcomes.',
      services: 'Rewrite the Services content (servicesContent) as a clear, patient-friendly list of services offered. Keep it concise.',
    };
    const instruction = instructions[id];
    if (!instruction) return;
    const fields = SECTION_FIELDS[id];
    setRegenId(id);
    try {
      // Prefer the scoped path so the rewrite previews in a bubble over the section.
      if (fields && requestScopedEdit) {
        const result = await runScoped(instruction, fields);
        if (result && !(result.changes && Object.keys(result.changes).length > 0)) {
          toast.message(result.notes || 'No changes were made.');
        }
        return;
      }
      const result = await applyAiEdit(instruction);
      if (result && (result.changes && Object.keys(result.changes).length > 0)) {
        toast.message('Review the suggestion before applying it.');
      } else if (result) {
        toast.message(result.notes || 'No changes were made.');
      }
    } finally {
      setRegenId(null);
    }
  };

  /* ---- testimonials helpers ---- */
  const updateTestimonial = (i: number, patch: any) => {
    setForm((prev) => {
      const arr = [...prev.testimonials];
      arr[i] = { ...arr[i], ...patch };
      return { ...prev, testimonials: arr };
    });
    onAutosave();
  };
  const removeTestimonial = (i: number) => {
    setForm((prev) => ({ ...prev, testimonials: prev.testimonials.filter((_, idx) => idx !== i) }));
    onAutosave();
  };
  const addTestimonial = () => {
    setForm((prev) => ({ ...prev, testimonials: [...prev.testimonials, { name: 'Patient name', quote: 'Share what this patient experienced...', condition: '' }] }));
    onAutosave();
  };

  /* ---- faq helpers ---- */
  /** Plain-text fields the Site Assistant can edit directly (no AI). null = not directly editable. */
  const DIRECT_TEXT_FIELDS = ['heroTitle', 'heroSubtitle', 'aboutContent', 'servicesContent', 'ctaLabel', 'contactEmail', 'contactPhone', 'bookingUrl'] as const;
  const textFieldValue = (key: string): string | null => {
    const k = key === 'nav:cta' ? 'ctaLabel' : key;
    if ((DIRECT_TEXT_FIELDS as readonly string[]).includes(k)) return String((form as any)[k] ?? '');
    const fq = /^faq:(\d+):(q|a)$/.exec(key);
    if (fq) { const it = form.faqItems?.[Number(fq[1])]; return it ? String((it as any)[fq[2]] ?? '') : null; }
    const tmName = /^testimonial:(\d+):name$/.exec(key);
    if (tmName) { const it = form.testimonials?.[Number(tmName[1])]; return it ? String((it as any).name ?? '') : null; }
    const tm = /^testimonial:(\d+)$/.exec(key);
    if (tm) { const it = form.testimonials?.[Number(tm[1])]; return it ? String((it as any).quote ?? '') : null; }
    const step = /^step:(\d+):(title|description)$/.exec(key);
    if (step) { const item = form.whatToExpect?.[Number(step[1])]; return item ? String(item[step[2]] ?? '') : null; }
    return null;
  };
  const editTextField = (key: string, text: string) => {
    const k = key === 'nav:cta' ? 'ctaLabel' : key;
    if ((DIRECT_TEXT_FIELDS as readonly string[]).includes(k)) { commit({ [k]: text } as Partial<AnyForm>); return; }
    const step = /^step:(\d+):(title|description)$/.exec(key);
    if (step) { updateStep(Number(step[1]), { [step[2]]: text }); return; }
    const fq = /^faq:(\d+):(q|a)$/.exec(key);
    if (fq) { updateFaq(Number(fq[1]), { [fq[2]]: text }); return; }
    const tmName = /^testimonial:(\d+):name$/.exec(key);
    if (tmName) { updateTestimonial(Number(tmName[1]), { name: text }); return; }
    const tm = /^testimonial:(\d+)$/.exec(key);
    if (tm) updateTestimonial(Number(tm[1]), { quote: text });
  };

  const updateStep = (index: number, patch: { title?: string; description?: string }) => {
    setForm(prev => ({ ...prev, whatToExpect: (prev.whatToExpect || []).map((step: any, i: number) => i === index ? { ...step, ...patch } : step) }));
    onAutosave();
  };

  const updateFaq = (i: number, patch: any) => {
    setForm((prev) => {
      const arr = [...prev.faqItems];
      arr[i] = { ...arr[i], ...patch };
      return { ...prev, faqItems: arr };
    });
    onAutosave();
  };
  const removeFaq = (i: number) => {
    setForm((prev) => ({ ...prev, faqItems: prev.faqItems.filter((_, idx) => idx !== i) }));
    onAutosave();
  };
  const addFaq = () => {
    setForm((prev) => ({ ...prev, faqItems: [...prev.faqItems, { q: 'New question?', a: 'Answer goes here.' }] }));
    onAutosave();
  };
  const moveFaq = (from: number, to: number) => {
    if (from === to) return;
    setForm((prev) => ({ ...prev, faqItems: arrayMove(prev.faqItems, from, to) }));
    onAutosave();
  };
  const onFaqDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = Number(String(active.id).replace('faq-', ''));
    const to = Number(String(over.id).replace('faq-', ''));
    if (Number.isFinite(from) && Number.isFinite(to)) moveFaq(from, to);
  };

  /* ---------------------- hero renderer (variants) ---------------------- */
  const renderHero = () => {
    const v = variantOf(form.sectionVariants, 'hero');
    const heroImg = form.heroImageUrl;
    const titleEl = (
      <EditableText
        as="h1"
        value={form.heroTitle}
        placeholder="Your headline here"
        singleLine
        onCommit={(val) => commit({ heroTitle: val })}
        className="text-3xl sm:text-5xl font-bold tracking-tight inline-block"
        style={{ color: heroImg && v !== 'split' ? '#fff' : color, fontFamily: 'var(--font-heading)' }}
        selField="heroTitle"
        selectMode={selectMode}
        selected={isSel('heroTitle')}
        onSelectToggle={toggleField}
        registerEl={registerEl}
      />
    );
    const subEl = (
      <EditableText
        as="p"
        value={form.heroSubtitle}
        placeholder="A warm one-line description of your care"
        onCommit={(val) => commit({ heroSubtitle: val })}
        className={cn('mt-4 text-base sm:text-xl block', heroImg && v !== 'split' ? 'text-white/90' : 'text-gray-600')}
        selField="heroSubtitle"
        selectMode={selectMode}
        selected={isSel('heroSubtitle')}
        onSelectToggle={toggleField}
        registerEl={registerEl}
      />
    );
    const ctas = (
      <div className={cn('flex flex-col sm:flex-row gap-3 mt-7', v === 'centered' ? 'justify-center' : 'justify-start')}>
        <SelectableRegion field="ctaLabel" kind="text" selectMode={selectMode} selected={isSel('ctaLabel')} onSelectToggle={toggleField} registerEl={registerEl}>
          <span data-practice-action className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm shadow-lg" style={heroImg && v !== 'split' ? { backgroundColor: '#fff', color } : { backgroundColor: color, color: '#fff' }}>
            <Calendar className="w-4 h-4" /> {form.ctaLabel || 'Schedule a Consultation'}
          </span>
        </SelectableRegion>
        {form.contactPhone && (
          <span className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm border-2" style={heroImg && v !== 'split' ? { borderColor: 'rgba(255,255,255,0.7)', color: '#fff' } : { borderColor: color, color }}>
            <Phone className="w-4 h-4" /> Call Now
          </span>
        )}
      </div>
    );
    const picker = (
      <div className="absolute bottom-3 right-3 z-10">
        <ImagePicker value={form.heroImageUrl} onChange={(url) => commit({ heroImageUrl: url })} label="Add background" align="end" aiSlot="hero" practiceName={practiceName} specialty={specialtyLabel} meta={form.imageMeta?.hero} onMeta={(m) => commitMeta('hero', m)} />
      </div>
    );

    if (isPremiumDesign(form.designStyle)) {
      return <PremiumPracticeHero design={form.designStyle} color={color} image={heroImg} practiceName={practiceName} meta={form.imageMeta?.hero} title={titleEl} subtitle={subEl} actions={ctas} imageControl={<ImagePicker value={form.heroImageUrl} onChange={url => commit({ heroImageUrl: url })} label="Choose hero image" aiSlot="hero" practiceName={practiceName} specialty={specialtyLabel} meta={form.imageMeta?.hero} onMeta={(m) => commitMeta('hero', m)} />} caption={<EditableText as="span" singleLine value={form.imageMeta?.hero?.caption ?? 'Space to be heard.'} placeholder="Add a short caption (optional)" onCommit={(v) => { if (v !== (form.imageMeta?.hero?.caption ?? 'Space to be heard.')) commitMeta('hero', { ...(form.imageMeta?.hero || {}), caption: v }); }} className="inline-block min-w-[8ch]" />} />;
    }
    if (v === 'split') {
      return (
        <section className="relative overflow-hidden" style={{ backgroundColor: `${color}0D` }}>
          <div className="relative max-w-5xl mx-auto grid md:grid-cols-2 gap-8 items-center px-4 py-16 sm:py-20">
            <div className="text-left">{titleEl}{subEl}{ctas}</div>
            <SelectableRegion field="img:hero" kind="image" selectMode={selectMode} selected={isSel('img:hero')} onSelectToggle={toggleField} registerEl={registerEl} className="wb-img-slot relative aspect-[4/3] rounded-2xl overflow-hidden shadow-md bg-gray-100">
              {heroImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={heroImg} alt={form.imageMeta?.hero?.alt || ''} className="absolute inset-0 w-full h-full" style={imageAdjustStyle(form.imageMeta?.hero)} />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-400">Add a photo →</div>
              )}
              <div className="absolute bottom-3 right-3">
                <ImagePicker value={form.heroImageUrl} onChange={(url) => commit({ heroImageUrl: url })} label="Add photo" align="end" aiSlot="hero" practiceName={practiceName} specialty={specialtyLabel} meta={form.imageMeta?.hero} onMeta={(m) => commitMeta('hero', m)} />
              </div>
            </SelectableRegion>
          </div>
        </section>
      );
    }
    // centered + left share the overlay/background treatment
    return (
      <section className="wb-img-slot relative overflow-hidden" style={heroImg ? {} : { backgroundColor: `${color}0D` }}>
        {heroImg && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroImg} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full" style={imageAdjustStyle(form.imageMeta?.hero)} />
            <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${color}CC 0%, ${color}A6 50%, ${color}E6 100%)` }} />
          </>
        )}
        <div className={cn('relative max-w-4xl mx-auto px-4 py-20 sm:py-24', v === 'centered' ? 'text-center' : 'text-left max-w-3xl')}>
          {titleEl}{subEl}{ctas}
        </div>
        {picker}
      </section>
    );
  };

  /* ---------------------- about renderer (variants) ---------------------- */
  const renderAbout = () => {
    const v = variantOf(form.sectionVariants, 'about');
    const photo = form.providerPhotoUrl || form.heroImageUrl;
    const textBlock = (
      <div>
        <SelectableRegion field="heading:about" kind="text" selectMode={selectMode} selected={isSel('heading:about')} onSelectToggle={toggleField} registerEl={registerEl} className="rounded-md">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4" style={{ color, fontFamily: 'var(--font-heading)' }}>About {providerName}</h2>
        </SelectableRegion>
        <EditableText
          value={form.aboutContent}
          placeholder="Tell patients about your background, approach, and what makes your care different..."
          onCommit={(val) => commit({ aboutContent: val })}
          className="text-gray-600 leading-relaxed whitespace-pre-wrap min-h-[3rem] block"
          selField="aboutContent"
          selectMode={selectMode}
          selected={isSel('aboutContent')}
          onSelectToggle={toggleField}
          registerEl={registerEl}
        />
        {profile?.specialties?.length ? (
          <div className="flex flex-wrap gap-2 mt-5">
            {profile.specialties.slice(0, 8).map((s: string, i: number) => (
              <span key={i} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm" style={{ backgroundColor: `${color}10`, color }}>
                <CheckCircle2 className="w-3.5 h-3.5" /> {s}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    );
    const photoBlock = (extra?: string) => (
      <div className={cn('wb-img-slot relative aspect-[4/3] rounded-2xl overflow-hidden shadow-md bg-gray-100', extra)}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={`${providerName}`} className="absolute inset-0 w-full h-full" style={imageAdjustStyle(form.imageMeta?.provider)} />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-400">Add your photo</div>
        )}
        <div className="absolute bottom-3 right-3">
          <ImagePicker purpose="provider" value={form.providerPhotoUrl} onChange={(url) => commit({ providerPhotoUrl: url })} label="Add photo" align="end" meta={form.imageMeta?.provider} onMeta={(m) => commitMeta('provider', m)} />
        </div>
      </div>
    );

    if (v === 'text-only') {
      return (
        <section className="py-14 px-4">
          <div className="max-w-3xl mx-auto">{textBlock}</div>
        </section>
      );
    }
    if (v === 'stacked') {
      return (
        <section className="py-14 px-4">
          <div className="max-w-3xl mx-auto space-y-8">
            {photoBlock()}
            {textBlock}
          </div>
        </section>
      );
    }
    // photo-left (default)
    return (
      <section className="py-14 px-4">
        <div className="max-w-5xl mx-auto grid md:grid-cols-5 gap-10 items-center">
          <div className="md:col-span-2 order-first">{photoBlock()}</div>
          <div className="md:col-span-3">{textBlock}</div>
        </div>
      </section>
    );
  };

  /* ---------------------- services renderer (variants) ---------------------- */
  const renderServices = () => {
    const v = variantOf(form.sectionVariants, 'services');
    const items = toItems(form.servicesContent);
    const editPopover = (
      <Popover>
        <PopoverTrigger asChild>
          <button data-no-mark data-sel="skip" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border shadow-sm text-xs font-medium text-[#23864f] hover:bg-[#23864f]/5">
            <Settings className="w-3.5 h-3.5" /> Edit services
          </button>
        </PopoverTrigger>
        <PopoverContent data-no-mark data-sel="skip" onFocusOutside={(e) => e.preventDefault()} className="w-80 p-3" align="center">
          <p className="text-xs font-semibold text-gray-700 mb-1.5">Services (one per line)</p>
          <textarea
            defaultValue={form.servicesContent}
            onBlur={(e) => commit({ servicesContent: e.target.value })}
            rows={7}
            className="w-full text-sm rounded-lg border p-2.5 outline-none focus:ring-2 focus:ring-[#23864f]/30"
            placeholder={'Medication Management\nAnxiety & Depression\nADHD Evaluation'}
          />
          <p className="text-[11px] text-gray-400 mt-1.5">Tip: add a colon to include a short description, e.g. &ldquo;ADHD: evaluation and treatment&rdquo;.</p>
        </PopoverContent>
      </Popover>
    );

    const parsed = items.map((line) => {
      const idx = line.indexOf(':');
      if (idx > 0 && idx < 40) return { name: line.slice(0, idx).trim(), desc: line.slice(idx + 1).trim() };
      return { name: line, desc: '' };
    });

    let body: React.ReactNode;
    if (parsed.length === 0) {
      body = <p className="text-sm text-gray-400 italic text-center">Click &ldquo;Edit services&rdquo; to add the services you offer.</p>;
    } else if (v === 'list') {
      body = (
        <div className="max-w-2xl mx-auto space-y-3">
          {parsed.map((s, i) => (
            <SelectableRegion key={i} field={`svc:${i}`} selectMode={selectMode} selected={isSel(`svc:${i}`)} onSelectToggle={toggleField} registerEl={registerEl} className="px-2 -mx-2 py-0.5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color }} />
                <div>
                  <span className="font-medium text-gray-800">{s.name}</span>
                  {s.desc && <span className="text-gray-600"> — {s.desc}</span>}
                </div>
              </div>
            </SelectableRegion>
          ))}
        </div>
      );
    } else if (v === 'compact') {
      body = (
        <div className="flex flex-wrap justify-center gap-2.5">
          {parsed.map((s, i) => (
            <SelectableRegion key={i} field={`svc:${i}`} selectMode={selectMode} selected={isSel(`svc:${i}`)} onSelectToggle={toggleField} registerEl={registerEl} className="rounded-full">
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium" style={{ backgroundColor: `${color}12`, color }}>
                <CheckCircle2 className="w-4 h-4" /> {s.name}
              </span>
            </SelectableRegion>
          ))}
        </div>
      );
    } else {
      // cards (default)
      body = (
        <div className="grid sm:grid-cols-2 gap-5">
          {parsed.map((s, i) => (
            <SelectableRegion key={i} field={`svc:${i}`} selectMode={selectMode} selected={isSel(`svc:${i}`)} onSelectToggle={toggleField} registerEl={registerEl}>
              <div className="flex items-start gap-4 bg-white rounded-xl p-5 shadow-sm border" style={{ borderColor: `${color}1A` }}>
                <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${color}12` }}>
                  <CheckCircle2 className="w-5 h-5" style={{ color }} />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-800">{s.name}</h3>
                  {s.desc && <p className="text-sm text-gray-600 mt-1 leading-relaxed">{s.desc}</p>}
                </div>
              </div>
            </SelectableRegion>
          ))}
        </div>
      );
    }

    return (
      <section className="py-14 px-4" style={{ backgroundColor: `${color}05` }}>
        <div className="max-w-4xl mx-auto">
          <SelectableRegion field="heading:services" kind="text" selectMode={selectMode} selected={isSel('heading:services')} onSelectToggle={toggleField} registerEl={registerEl} className="rounded-md">
            <h2 className="text-2xl sm:text-3xl font-bold mb-2 text-center" style={{ color, fontFamily: 'var(--font-heading)' }}>Our Services</h2>
          </SelectableRegion>
          <p className="text-sm text-gray-500 text-center mb-6">Compassionate, evidence-based care tailored to you</p>
          <SelectableRegion field="servicesContent" selectMode={selectMode} selected={isSel('servicesContent')} onSelectToggle={toggleField} registerEl={registerEl}>
            {body}
          </SelectableRegion>
          <div className="flex justify-center mt-6">{editPopover}</div>
        </div>
      </section>
    );
  };

  /* ---------------------- section renderers ---------------------- */
  const renderSection = (id: string) => {
    switch (id) {
      case 'hero':
        return renderHero();
      case 'about':
        return renderAbout();
      case 'services':
        return renderServices();

      case 'credentials': {
        // Mirrors the live site: only badges backed by the practice profile.
        const badges: string[] = [...(profile?.certifications || []).filter(Boolean)];
        if (profile?.yearsExperience) badges.push(`${profile.yearsExperience}+ Years Experience`);
        if (profile?.states?.length) badges.push(profile.states.length === 1 ? `Licensed in ${profile.states[0]}` : `Licensed in ${profile.states.length} States`);
        if (profile?.insurances?.length) {
          const ins = profile.insurances.filter(Boolean);
          badges.push(ins.length > 2 ? `Accepts ${ins.slice(0, 2).join(' & ')} + ${ins.length - 2} more` : `Accepts ${ins.join(' & ')}`);
        }
        const canvasText = [form.heroTitle, form.heroSubtitle, form.aboutContent, form.servicesContent].join(' ').toLowerCase();
        if (/telehealth|virtual|video visit|online visit/.test(canvasText)) badges.push('Telehealth Available');
        return (
          <section className="py-5 px-4 border-b" style={{ backgroundColor: `${color}04`, borderColor: `${color}14` }}>
            <div className="max-w-4xl mx-auto flex flex-wrap justify-center gap-x-7 gap-y-3 text-sm font-medium text-gray-700">
              {badges.length === 0 && (
                <span className="text-gray-400 font-normal">Add certifications, licensed states, or insurance in Settings to show trust badges here.</span>
              )}
              {badges.slice(0, 5).map((b, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  <Shield className="w-4 h-4" style={{ color }} /> {b}
                </span>
              ))}
            </div>
            <p className="text-center text-[11px] text-gray-400 mt-2">Pulled from your practice profile — only details you&apos;ve entered are shown</p>
          </section>
        );
      }

      case 'localNeed': {
        const sentence = pool.data?.ok ? pool.data.pool?.demandSentences?.web : null;
        const area = pool.data?.ok ? poolAreaLabel(pool.data) : 'your area';
        return (
          <section className="py-14 px-4">
            <div className="max-w-3xl mx-auto">
              <SelectableRegion field="heading:localNeed" kind="text" selectMode={selectMode} selected={isSel('heading:localNeed')} onSelectToggle={toggleField} registerEl={registerEl} className="rounded-md">
                <h2 className="text-2xl font-bold mb-2 text-center" style={{ color, fontFamily: 'var(--font-heading)' }}>Care Where It&apos;s Needed</h2>
              </SelectableRegion>
              <p className="text-sm text-gray-500 text-center mb-8">Mental health demand in {area}</p>
              {sentence ? (
                <div className="p-7 bg-white rounded-xl shadow-sm border text-center" style={{ borderColor: `${color}1F` }}>
                  <div className="inline-flex items-center justify-center w-11 h-11 rounded-full mb-4" style={{ backgroundColor: `${color}14`, color }}>
                    <MapPin className="w-5 h-5" />
                  </div>
                  <p className="text-lg sm:text-xl font-medium text-gray-800 leading-relaxed">{sentence}</p>
                  <p className="text-xs text-gray-400 mt-4">Source: CDC PLACES · Census ACS · the figure is locked and cannot be edited</p>
                </div>
              ) : (
                <p className="text-sm text-center text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-3 max-w-xl mx-auto">Add your practice ZIP in Settings to show a verified local-demand figure here.</p>
              )}
            </div>
          </section>
        );
      }

      case 'testimonials':
        return (
          <section className="py-14 px-4">
            <div className="max-w-4xl mx-auto">
              <SelectableRegion field="heading:testimonials" kind="text" selectMode={selectMode} selected={isSel('heading:testimonials')} onSelectToggle={toggleField} registerEl={registerEl} className="rounded-md">
                <h2 className="text-2xl font-bold mb-2 text-center" style={{ color, fontFamily: 'var(--font-heading)' }}>What Patients Say</h2>
              </SelectableRegion>
              <p className="text-sm text-gray-500 text-center mb-8">Hear from people you have helped</p>
              {form.testimonials.some(t => !!t.quote && isPlaceholderTestimonial(t)) && (
                <p className="text-xs text-center text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-6 max-w-xl mx-auto">
                  Sample reviews are hidden on your live site. Replace them with real patient feedback (with permission), or remove them.
                </p>
              )}
              <div className="grid md:grid-cols-2 gap-5">
                {form.testimonials.map((t, i) => (
                  <div key={i} className="bg-white rounded-xl shadow-sm border p-6 relative group/testi">
                    <button onClick={() => removeTestimonial(i)} title="Remove"
                      className="absolute top-2 right-2 p-1 rounded-md text-red-500 opacity-0 group-hover/testi:opacity-100 hover:bg-red-50 transition-opacity">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <div className="absolute -top-3 left-6 w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: color }}>
                      <Star className="w-4 h-4 text-white fill-white" />
                    </div>
                    <EditableText
                      value={t.quote || ''}
                      placeholder="Patient quote..."
                      onCommit={(v) => updateTestimonial(i, { quote: v })}
                      selField={`testimonial:${i}`}
                      selectMode={selectMode}
                      selected={isSel(`testimonial:${i}`)}
                      onSelectToggle={toggleField}
                      registerEl={registerEl}
                      className="text-sm text-gray-600 italic leading-relaxed mt-2 block"
                    />
                    <div className="mt-4">
                      <EditableText
                        value={t.name || ''}
                        placeholder="Patient name"
                        singleLine
                        onCommit={(v) => updateTestimonial(i, { name: v })}
                        selField={`testimonial:${i}:name`}
                        selectMode={selectMode}
                        selected={isSel(`testimonial:${i}:name`)}
                        onSelectToggle={toggleField}
                        registerEl={registerEl}
                        className="text-sm font-medium text-gray-800 inline-block"
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-center mt-6">
                <Button variant="outline" size="sm" className="gap-1.5" onClick={addTestimonial}>
                  <Plus className="w-3.5 h-3.5" /> Add testimonial
                </Button>
              </div>
            </div>
          </section>
        );

      case 'insurance':
        return (
          <section className="py-14 px-4">
            <div className="max-w-4xl mx-auto">
              <SelectableRegion field="heading:insurance" kind="text" selectMode={selectMode} selected={isSel('heading:insurance')} onSelectToggle={toggleField} registerEl={registerEl} className="rounded-md">
                <h2 className="text-2xl font-bold mb-4" style={{ color, fontFamily: 'var(--font-heading)' }}>Insurance &amp; Payment</h2>
              </SelectableRegion>
              {profile?.insurances?.length ? (
                <div className="flex flex-wrap gap-2">
                  {profile.insurances.map((ins: string, i: number) => (
                    <span key={i} className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-700 text-sm">{ins}</span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400 italic">Add accepted insurances in your practice profile to show them here.</p>
              )}
              <p className="text-[11px] text-gray-400 mt-2">Pulled from your practice profile</p>
            </div>
          </section>
        );

      case 'faq':
        return (
          <section className="py-14 px-4" style={{ backgroundColor: `${color}05` }}>
            <div className="max-w-3xl mx-auto">
              <SelectableRegion field="heading:faq" kind="text" selectMode={selectMode} selected={isSel('heading:faq')} onSelectToggle={toggleField} registerEl={registerEl} className="rounded-md">
                <h2 className="text-2xl font-bold mb-6" style={{ color, fontFamily: 'var(--font-heading)' }}>Frequently Asked Questions</h2>
              </SelectableRegion>
              {variantOf(form.sectionVariants, 'faq') === 'accordion' && <p className="mb-3 text-xs text-gray-600">Expandable answers selected. They stay open here for editing; use Preview to try them.</p>}
              <DndContext sensors={dndSensors} collisionDetection={closestCenter} onDragEnd={onFaqDragEnd}>
              <SortableContext items={form.faqItems.map((_: any, i: number) => `faq-${i}`)} strategy={verticalListSortingStrategy}>
              <div className="space-y-4">
                {form.faqItems.map((item: any, i: number) => (
                  <SortableFaqItem key={`faq-${i}`} id={`faq-${i}`}>
                    <button onClick={() => removeFaq(i)} title="Remove"
                      className="absolute top-2 right-2 p-1 rounded-md text-red-500 opacity-0 group-hover/faq:opacity-100 hover:bg-red-50 transition-opacity">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <EditableText
                      value={item.q || item.question || ''}
                      placeholder="Question"
                      singleLine
                      onCommit={(v) => updateFaq(i, { q: v })}
                      selField={`faq:${i}:q`}
                      selectMode={selectMode}
                      selected={isSel(`faq:${i}:q`)}
                      onSelectToggle={toggleField}
                      registerEl={registerEl}
                      className="font-semibold text-sm mb-2 block pr-6"
                    />
                    <EditableText
                      value={item.a || item.answer || ''}
                      placeholder="Answer"
                      onCommit={(v) => updateFaq(i, { a: v })}
                      selField={`faq:${i}:a`}
                      selectMode={selectMode}
                      selected={isSel(`faq:${i}:a`)}
                      onSelectToggle={toggleField}
                      registerEl={registerEl}
                      className="text-sm text-gray-600 block"
                    />
                  </SortableFaqItem>
                ))}
              </div>
              </SortableContext>
              </DndContext>
              <div className="flex justify-center mt-5">
                <Button variant="outline" size="sm" className="gap-1.5" onClick={addFaq}>
                  <Plus className="w-3.5 h-3.5" /> Add question
                </Button>
              </div>
            </div>
          </section>
        );

      case 'whatToExpect':
        return <WebsiteExpectSection color={color} kit={getDesignKit(form.designStyle)} steps={(form.whatToExpect || []).map((step: any, i: number) => ({
          title: <EditableText as="h3" value={step.title || ''} placeholder={`Step ${i + 1} heading`} singleLine onCommit={title => updateStep(i, { title })} selField={`step:${i}:title`} selectMode={selectMode} selected={isSel(`step:${i}:title`)} onSelectToggle={toggleField} registerEl={registerEl} />,
          description: <EditableText as="p" value={step.description || ''} placeholder={`Describe step ${i + 1}`} onCommit={description => updateStep(i, { description })} selField={`step:${i}:description`} selectMode={selectMode} selected={isSel(`step:${i}:description`)} onSelectToggle={toggleField} registerEl={registerEl} />,
        }))}>
          <div data-no-mark className="mt-6 flex justify-center">
            <Button type="button" variant="outline" size="sm" disabled={(form.whatToExpect?.length || 0) >= 20} onClick={() => { setForm(prev => ({ ...prev, whatToExpect: [...(prev.whatToExpect || []), { title: '', description: '' }] })); onAutosave(); }}><Plus className="mr-1.5 h-4 w-4" />Add step</Button>
          </div>
        </WebsiteExpectSection>;

      case 'booking': {
        const useEmbed = (form.bookingType === 'embed') && canEmbedBooking && validEmbedUrl(form.bookingEmbedUrl);
        return (
          <section className="py-14 px-4" style={{ backgroundColor: `${color}08` }}>
            <div className={`${useEmbed ? 'max-w-4xl' : 'max-w-2xl'} mx-auto text-center`}>
              <SelectableRegion field="heading:booking" kind="text" selectMode={selectMode} selected={isSel('heading:booking')} onSelectToggle={toggleField} registerEl={registerEl} className="rounded-md">
                <h2 className="text-2xl font-bold mb-3" style={{ color, fontFamily: 'var(--font-heading)' }}>Book an Appointment</h2>
              </SelectableRegion>
              <p className="text-gray-600 mb-5">Ready to take the next step? Schedule a time that works for you.</p>
              <SelectableRegion
                field="bookingUrl"
                kind="text"
                selectMode={selectMode}
                selected={isSel('bookingUrl')}
                onSelectToggle={toggleField}
                registerEl={registerEl}
              >
                {useEmbed ? (
                  <div className="relative w-full overflow-hidden rounded-lg border bg-white shadow-sm" style={{ borderColor: `${color}20` }}>
                    <iframe
                      src={(form.bookingEmbedUrl ?? '').trim()}
                      title="Appointment scheduling calendar"
                      loading="lazy"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                      className="w-full"
                      style={{ minHeight: 640, border: 0 }}
                      allow="payment"
                    />
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg text-white font-semibold shadow-lg" style={{ backgroundColor: color }}>
                    <Calendar className="w-5 h-5" /> Schedule Now
                  </span>
                )}
              </SelectableRegion>
              <p className="mt-4 inline-flex items-center gap-1.5 text-[11px] text-gray-400">
                <Settings className="w-3 h-3" /> Change your scheduler link or calendar in <span className="font-medium text-gray-500">Settings &rarr; Booking</span>.
              </p>
            </div>
          </section>
        );
      }

      case 'contact':
        return <div onClickCapture={event => { if ((event.target as HTMLElement).closest('a')) { event.preventDefault(); event.stopPropagation(); } }}>
          <WebsiteContactSection settings={{ ...settings, ...form }} preview editableContact={{
            email: <EditableText value={form.contactEmail} placeholder="Contact email" singleLine onCommit={contactEmail => commit({ contactEmail })} className="min-w-0 text-sm text-gray-600" selField="contactEmail" selectMode={selectMode} selected={isSel('contactEmail')} onSelectToggle={toggleField} registerEl={registerEl} />,
            phone: <EditableText value={form.contactPhone} placeholder="Contact phone" singleLine onCommit={contactPhone => commit({ contactPhone })} className="min-w-0 text-sm text-gray-600" selField="contactPhone" selectMode={selectMode} selected={isSel('contactPhone')} onSelectToggle={toggleField} registerEl={registerEl} />,
          }} />
        </div>;

      default:
        return (
          <section className="py-10 px-4 text-center text-sm text-gray-400">
            {metaOf(id)?.label || id} section
          </section>
        );
    }
  };

  const regenerable = new Set(['hero', 'about', 'services']);

  const firstKind = selected.length ? resolveTarget(selected[0]) : null;
  const quickActions: { label: string; prompt: string }[] | undefined = !firstKind ? undefined
    : firstKind.kind === 'text' && !firstKind.aiLocked ? [
      { label: 'Warmer', prompt: 'Make this warmer and more welcoming.' },
      { label: 'Shorter', prompt: 'Make this shorter and tighter.' },
      { label: 'Clearer', prompt: 'Make this clearer and easier to read.' },
    ]
    : firstKind.kind === 'image' && !firstKind.aiLocked ? [
      { label: 'New photo', prompt: 'Generate a new calm, welcoming photo for this spot.' },
      { label: 'Brighter', prompt: 'Edit this photo to be brighter and warmer.' },
    ]
    : firstKind.kind === 'background' ? [
      { label: 'Soft color', prompt: 'Give this section a soft tinted background in my brand color.' },
      { label: 'Photo background', prompt: 'Generate a calm, subtle photo background for this section.' },
      { label: 'Reset to default', prompt: 'Reset this section background to the default.' },
    ]
    : firstKind.kind === 'section' ? [
      { label: 'Change layout', prompt: 'Try a different layout for this section.' },
      { label: 'New background', prompt: 'Give this section a fresh background that fits my brand.' },
      { label: 'Hide section', prompt: 'Hide this section.' },
    ]
    : undefined;

  const findImprovements = () => applyAiEdit('Review this page and suggest the most valuable improvements to copy, layout and backgrounds.', { audit: true });

  const renderAdd = (close: () => void) => {
    const ensureSection = (id: string) => { if (!enabled.includes(id)) addSectionAt(id, enabled.length); };
    const revealSection = (id: string) => { onSelectSection?.(id); glow(['section:' + id]); };
    const addFaqItem = () => { ensureSection('faq'); addFaq(); revealSection('faq'); toast.success('FAQ question added — edit it on the canvas'); close(); };
    const addTestimonialItem = () => { ensureSection('testimonials'); addTestimonial(); revealSection('testimonials'); toast.success('Testimonial added — edit it on the canvas'); close(); };
    const seedCta = () => { setPrefill((p) => ({ text: 'Add a clear call-to-action that invites new patients to book an appointment, with short warm button text and one supporting line.', n: (p?.n || 0) + 1 })); close(); };
    const itemCls = 'w-full inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-white text-gray-700 hover:bg-gray-50';
    return (
      <div className="space-y-3">
        {disabledSections.length > 0 ? (
          <div>
            <p className="text-[11px] font-semibold text-gray-500 mb-1">Add a section</p>
            <div className="flex flex-wrap gap-1.5">
              {disabledSections.map((s) => (
                <button key={s.id} type="button" onClick={() => { addSectionAt(s.id, enabled.length); close(); }} className="px-2 py-1 rounded-lg border text-xs text-gray-700 hover:bg-gray-50">
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-gray-400">All sections are on your page — add content or media below.</p>
        )}

        <div>
          <p className="text-[11px] font-semibold text-gray-500 mb-1">Add content</p>
          <div className="space-y-1.5">
            <button type="button" onClick={addFaqItem} className={itemCls}>
              <MessageSquare className="w-3.5 h-3.5 text-[#23864f]" /> FAQ question
            </button>
            <button type="button" onClick={addTestimonialItem} className={itemCls}>
              <Quote className="w-3.5 h-3.5 text-[#23864f]" /> Testimonial
            </button>
            <button type="button" onClick={seedCta} className={itemCls}>
              <Megaphone className="w-3.5 h-3.5 text-[#23864f]" /> Call-to-action
            </button>
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold text-gray-500 mb-1">Add media</p>
          <AddVideoControl sections={enabled.map((id) => ({ id, label: metaOf(id)?.label || id }))} onAdd={addVideo} onDone={close} />
          <button type="button" onClick={() => { setPrefill((p) => ({ text: 'Generate a new hero photo of ', n: (p?.n || 0) + 1 })); close(); }} className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-white text-gray-700 hover:bg-gray-50">
            <Sparkles className="w-3.5 h-3.5 text-[#23864f]" /> AI image
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="wb-editable-canvas space-y-2" style={fontVars(form.fontPairing)}>
      <style>{`.pmh-bg>.pmh-bg-inner>section{background:transparent !important;}.pmh-on-dark>.pmh-bg-inner>section>div>h2,.pmh-on-dark>.pmh-bg-inner>section>div>p,.pmh-on-dark>.pmh-bg-inner>section>div>div>h2,.pmh-on-dark>.pmh-bg-inner>section>div>div>p{color:#fff !important;}${MOBILE_PREVIEW_CSS}`}</style>

      {/* Design toolbar */}
      <DesignBar form={form} commit={commit} />

      {/* Canvas frame */}
      <div
        className={cn(
          'wb-canvas-frame relative border rounded-xl overflow-hidden bg-white shadow-lg mx-auto transition-all duration-300',
          previewMode === 'mobile' ? 'max-w-[390px]' : 'w-full',
          getGlassDesign(form.designStyle) && glassStyles.site,
          getPw150kDesign(form.designStyle) && pwStyles.site,
          brandStyles.site,
        )}
        {...brandAttributes(form.brandStyle)}
        style={{ ['--site-color' as string]: color, ...(penMode || penPts.length ? { cursor: 'crosshair', userSelect: 'none' } : {}), ...(penMode ? { touchAction: 'none' } : {}) }}
        data-glass-design={getGlassDesign(form.designStyle)?.id}
        data-pw-design={getPw150kDesign(form.designStyle)?.id}
        data-preview={previewMode}
        onPointerDown={penDown}
        onPointerMove={penMove}
        onPointerUp={penUp}
        onPointerCancel={penUp}
        onPointerLeave={() => { if (!penDrawing.current) clearHover(); }}
        onDragStart={(e) => { if (pressRef.current?.allowed || penDrawing.current) e.preventDefault(); }}
        onClickCapture={(e) => { if (justLassoed.current) { e.preventDefault(); e.stopPropagation(); } }}
      >
        <div ref={frameRef} className="relative" data-testid="wb-canvas-content">
        {/* Circle overlay: the loop being drawn, or the last loop kept faded while the change applies */}
        {(penMode || penPts.length > 0 || lastLoop.length > 2) && (
          <svg className="absolute inset-0 z-[55] w-full h-full pointer-events-none" aria-hidden="true">
            {penMode && <rect width="100%" height="100%" fill="rgba(35,134,79,0.03)" />}
            {penPts.length > 1 && (
              <polyline
                points={penPts.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="rgba(35,134,79,0.08)"
                stroke="#23864f"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray="6 4"
              />
            )}
            {penPts.length === 0 && lastLoop.length > 2 && (
              <polygon
                points={lastLoop.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="rgba(35,134,79,0.06)"
                stroke="#23864f"
                strokeOpacity={0.4}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeDasharray="6 4"
              />
            )}
          </svg>
        )}
        {/* Multi-page navigation uses the same menu as the published website. */}
        {architecture ? <div className={architectureStyles.site} data-no-mark data-sel="skip" onClickCapture={event => { const a = (event.target as HTMLElement).closest('a'); if (!a) return; event.preventDefault(); const href = a.getAttribute('href') || ''; const base = `/practice/${form.slug || 'template-preview'}`; if (href === base || href.startsWith(base + '/')) onPreviewPage?.(href.slice(base.length).replace(/^\//,'')); }}><WebsitePageNavigation architecture={architecture} base={`/practice/${form.slug || 'template-preview'}`} active="" name={practiceName} logo={profile?.logoUrl} color={color} booking={form.bookingUrl || profile?.bookingLink} /></div> : <SelectableRegion field="nav:bar" kind="section" selectMode={selectMode} selected={isSel('nav:bar')} onSelectToggle={toggleField} registerEl={registerEl} className="rounded-none">
          <nav className="border-b" style={{ borderColor: `${color}20` }}>
            <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: color }}>
                  {profile?.logoUrl ? <div className="relative aspect-square w-8 overflow-hidden rounded-lg bg-white"><Image src={profile.logoUrl} alt={`${practiceName} logo`} fill sizes="32px" className="object-contain" onError={event => { event.currentTarget.style.visibility = 'hidden'; }} /></div> : <span className="text-white font-bold text-sm">{(practiceName || 'P').charAt(0)}</span>}
                </div>
                <span className="font-bold" style={{ color, fontFamily: 'var(--font-heading)' }}>{practiceName}</span>
              </div>
              <SelectableRegion field="nav:cta" kind="text" selectMode={selectMode} selected={isSel('nav:cta')} onSelectToggle={toggleField} registerEl={registerEl} className="hidden sm:inline-block rounded-lg">
                <span className="inline-block text-xs font-medium px-3 py-1.5 rounded-lg text-white" style={{ backgroundColor: color }}>
                  Book Now
                </span>
              </SelectableRegion>
            </div>
          </nav>
        </SelectableRegion>}

        {/* Top add-section */}
        <AddSectionButton disabledSections={disabledSections} index={0} onAdd={addSectionAt} />

        {/* Sections */}
        {enabled.map((id, i) => {
          const meta = metaOf(id);
          return (
            <div key={id} onClick={() => onSelectSection?.(id)} onFocus={() => onSelectSection?.(id)}>
              <SectionShell
                label={meta?.label || id}
                isFirst={i === 0}
                isLast={i === enabled.length - 1}
                required={meta?.required}
                canRegenerate={canUseAi && regenerable.has(id)}
                regenerating={regenId === id}
                sectionId={id}
                variant={variantOf(form.sectionVariants, id)}
                onVariant={hasVariants(id) && !(id === 'hero' && isPremiumDesign(form.designStyle)) ? (v) => setVariant(id, v) : undefined}
                onUp={() => moveSectionUp(id)}
                onDown={() => moveSectionDown(id)}
                onHide={() => toggleSection(id)}
                onRegenerate={() => regenerateSection(id)}
                selectMode={selectMode}
                selected={isSel(`section:${id}`)}
                onSelectToggle={toggleField}
                registerEl={registerEl}
                background={canUseAi && STYLABLE_SECTIONS.includes(id) ? (
                  <BackgroundControl sectionLabel={meta?.label || id} color={color} value={form.sectionStyles?.[id]} onChange={(s) => commitStyle(id, s)} canAi={canUseAi} practiceName={practiceName} specialty={specialtyLabel} onSpent={refreshAllowance} />
                ) : undefined}
              >
                {STYLABLE_SECTIONS.includes(id) ? (() => {
                  const bg = resolveSectionBackground(form.sectionStyles?.[id]);
                  return (
                    <SelectableRegion field={`bg:${id}`} kind="background" selectMode={selectMode} selected={isSel(`bg:${id}`)} onSelectToggle={toggleField} registerEl={registerEl} className={bg ? cn('pmh-bg', bg.dark && 'pmh-on-dark') : ''} style={bg?.style}>
                      {bg?.overlay && <div className="absolute inset-0 pointer-events-none" style={bg.overlay} />}
                      <div className="pmh-bg-inner relative">{renderSection(id)}</div>
                    </SelectableRegion>
                  );
                })() : renderSection(id)}
              </SectionShell>
              {videosFor(id).map((v) => (
                <SelectableRegion key={v.id} field={`video:${v.id}`} kind="video" selectMode={selectMode} selected={isSel(`video:${v.id}`)} onSelectToggle={toggleField} registerEl={registerEl}>
                  <EditorVideo block={v} onRemove={() => removeVideo(v.id)} />
                </SelectableRegion>
              ))}
              {/* between-section inserter */}
              <div className="group/insert relative h-0">
                <div className="absolute left-0 right-0 -top-3 z-10">
                  <AddSectionButton disabledSections={disabledSections} index={i + 1} onAdd={addSectionAt} subtle />
                </div>
              </div>
            </div>
          );
        })}
        {trailingVideos.map((v) => (
          <SelectableRegion key={v.id} field={`video:${v.id}`} kind="video" selectMode={selectMode} selected={isSel(`video:${v.id}`)} onSelectToggle={toggleField} registerEl={registerEl}>
            <EditorVideo block={v} onRemove={() => removeVideo(v.id)} />
          </SelectableRegion>
        ))}
        <div data-no-mark onClickCapture={event => { if ((event.target as HTMLElement).closest('a')) { event.preventDefault(); event.stopPropagation(); } }}>
          <WebsiteClosingSections settings={{ ...settings, ...form }} preview />
        </div>
        </div>
      </div>

      {/* Bubble preview for scoped (marked) edits */}
      {focusField && canUseAi && !preview && (
        <div
          data-inline-toolbar
          role="toolbar"
          aria-label="Quick AI edits for this text"
          className="fixed z-[60] flex items-center gap-1 rounded-xl border bg-white p-1 shadow-xl"
          style={{ top: focusField.top, left: focusField.left }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <span className="hidden items-center pl-2 pr-1 text-[#23864f] sm:flex"><Sparkles className="w-3.5 h-3.5" /></span>
          {INLINE_ACTIONS.map((a) => (
            <button
              key={a.label}
              type="button"
              disabled={scopedBusy}
              onClick={() => runInline(a.prompt)}
              className="min-h-10 rounded-lg px-3 text-xs font-medium text-gray-700 hover:bg-[#23864f]/10 hover:text-[#23864f] disabled:opacity-50"
            >
              {scopedBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : a.label}
            </button>
          ))}
          <button type="button" aria-label="Close" onClick={() => setFocusField(null)} className="flex min-h-10 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {preview && (
        <div
          className="fixed z-[60] w-[340px] max-w-[92vw] rounded-2xl border bg-white shadow-2xl p-4"
          style={{
            left: preview.anchor.x,
            top: typeof window !== 'undefined' ? Math.min(preview.anchor.y, window.innerHeight - 280) : preview.anchor.y,
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-6 h-6 rounded-lg bg-[#23864f]/10 flex items-center justify-center"><Sparkles className="w-3.5 h-3.5 text-[#23864f]" /></div>
            <p className="text-sm font-semibold text-gray-800">Suggested edit</p>
          </div>
          {preview.summary && <p className="text-xs text-gray-500 mb-2">{preview.summary}</p>}
          <div className="space-y-2 max-h-[220px] overflow-auto">
            {Object.keys(preview.changes).map((k) => {
              const val = preview.changes[k];
              return (
                <div key={k} className="rounded-lg bg-gray-50 border p-2">
                  <p className="text-[10px] uppercase tracking-wide text-gray-400 mb-0.5">{FIELD_LABELS[k] || resolveTarget(k).short}</p>
                  <p className="text-xs text-gray-700 whitespace-pre-wrap">{typeof val === 'string' ? val : Array.isArray(val) ? `${val.length} items` : 'Updated'}</p>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-2 mt-3">
            <Button size="sm" onClick={keepPreview} className="bg-[#23864f] hover:bg-[#1c6d41] text-white h-8 text-xs flex-1">
              <Check className="w-3.5 h-3.5 mr-1" /> Keep
            </Button>
            <Button size="sm" variant="outline" onClick={() => { recordVoice('reject', preview.changes); setPreview(null); }} className="h-8 text-xs">
              <Undo2 className="w-3.5 h-3.5 mr-1" /> Undo
            </Button>
            <Button size="sm" variant="ghost" onClick={retryPreview} disabled={scopedBusy} className="h-8 text-xs text-gray-600">
              {scopedBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <RotateCcw className="w-3.5 h-3.5 mr-1" />} Try again
            </Button>
          </div>
        </div>
      )}

      {/* Floating, movable assistant — the only highlight / mark tool */}
      {canUseAi && (
        <WebsiteAiAssistant
          onSubmit={handleAssistantSubmit}
          contextLabel={selected.length ? targetLabel(selected) : null}
          onClearContext={clearSelection}
          tool={tool}
          onToolChange={(t) => { setTool(t); setPenPts([]); setLiveHits([]); }}
          chips={selected.map((k) => ({ key: k, label: resolveTarget(k).short }))}
          currentContent={selected
            .map((k) => {
              const el = elRegistry.current.get(k);
              const raw = textFieldValue(k);
              const text = raw ?? (el?.innerText || '').replace(/\s+/g, ' ').trim();
              return text || raw !== null ? { key: k, label: resolveTarget(k).short, text, editable: raw !== null } : null;
            })
            .filter((x): x is { key: string; label: string; text: string; editable: boolean } => !!x)}
          onEditText={editTextField}
          onRemoveChip={toggleField}
          onUndo={onUndo}
          onRedo={onRedo}
          canUndo={canUndo}
          canRedo={canRedo}
          renderAdd={renderAdd}
          onFindImprovements={findImprovements}
          allowanceText={allowance}
          prefill={prefill}
          markSignal={markSignal}
          quickActions={quickActions}
          progress={agentProgress}
          onStop={stopAssistant}
          onAnalyzePhoto={analyzePhoto}
          onRevertField={revertAssistantField}
        />
      )}
    </div>
  );
}
