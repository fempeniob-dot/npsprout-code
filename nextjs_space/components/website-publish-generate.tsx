'use client';

/**
 * Publish-checklist "Generate for me" helper.
 *
 * Renders the outstanding publish items (replacing the plain list) and adds a
 * secondary "Generate for me" action beside the untouched "Fix now" link, plus
 * a "Generate all missing" shortcut. AI writes the three copy fields (headline,
 * About intro, services); contact + name are autofilled from the profile only
 * (never invented) with a validated inline input as the fallback. Nothing is
 * ever saved until the owner clicks "Use this" / "Use all"; everything stays
 * editable afterward. Additive only — "Fix now", "Keep editing" and "Publish
 * anyway" are left exactly as they were.
 */

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sparkles, Loader2, AlertCircle, ArrowRight, Check, RefreshCw, Pencil } from 'lucide-react';
import { toast } from 'sonner';

export interface PublishBlocker { id: string; section: string; message: string; }

type Kind = 'hero' | 'about' | 'services' | 'contact' | 'name';
const AI_KINDS: Kind[] = ['hero', 'about', 'services'];
const KIND_BY_ID: Record<string, Kind> = {
  // Readiness "required-*" ids
  'required-hero': 'hero',
  'required-about': 'about',
  'required-services': 'services',
  'required-contact': 'contact',
  'required-name': 'name',
  // Blocking-issue ids emitted by evaluateLaunchReadiness (lib/website-experience.ts)
  'hero': 'hero',
  'about': 'about',
  'services': 'services',
  'contact': 'contact',
  'email': 'contact',
  'phone': 'contact',
  'name': 'name',
};

type ContactDraft = { phone?: string; email?: string };
type NameDraft = { name: string; credentials?: string };
type DraftMap = {
  hero?: string;
  about?: string;
  services?: string[];
  contact?: ContactDraft;
  name?: NameDraft;
};

export interface ApplyPayload {
  website?: { heroTitle?: string; aboutContent?: string; servicesContent?: string; contactEmail?: string; contactPhone?: string };
  saveName?: NameDraft;
  aiDraftFields?: string[];
}

interface Props {
  blockers: PublishBlocker[];
  /** Persist accepted content; returns true on success. Implemented by the builder. */
  onApply: (payload: ApplyPayload) => Promise<boolean>;
  /** The existing "Fix now" behaviour (scroll to the section, close the dialog). */
  onFix: (section: string) => void;
}

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const isPhone = (v: string) => v.replace(/\D/g, '').length >= 7;

function payloadFor(kind: Kind, d: DraftMap): ApplyPayload {
  switch (kind) {
    case 'hero': return { website: { heroTitle: d.hero }, aiDraftFields: ['heroTitle'] };
    case 'about': return { website: { aboutContent: d.about }, aiDraftFields: ['aboutContent'] };
    case 'services': return { website: { servicesContent: (d.services || []).join('\n') }, aiDraftFields: ['servicesContent'] };
    case 'contact': return { website: d.contact?.phone ? { contactPhone: d.contact.phone } : { contactEmail: d.contact?.email } };
    case 'name': return { saveName: d.name! };
  }
}

function mergePayloads(parts: ApplyPayload[]): ApplyPayload {
  const out: ApplyPayload = {};
  const website: Record<string, string> = {};
  const ai: string[] = [];
  for (const p of parts) {
    if (p.website) Object.assign(website, p.website);
    if (p.aiDraftFields) ai.push(...p.aiDraftFields);
    if (p.saveName) out.saveName = p.saveName;
  }
  if (Object.keys(website).length) out.website = website;
  if (ai.length) out.aiDraftFields = ai;
  return out;
}

export function WebsitePublishGenerate({ blockers, onApply, onFix }: Props) {
  const [drafts, setDrafts] = useState<DraftMap>({});
  const [loading, setLoading] = useState<Partial<Record<Kind, boolean>>>({});
  const [allLoading, setAllLoading] = useState(false);
  const [applying, setApplying] = useState<Kind | 'all' | null>(null);
  const [manual, setManual] = useState<Partial<Record<'contact' | 'name', boolean>>>({});
  const [contactInput, setContactInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [credInput, setCredInput] = useState('');

  // Each outstanding item, tagged with the kind it maps to (null = a safety
  // warning with no generator — only "Fix now").
  const rows = useMemo(
    () => blockers.map(b => ({ ...b, kind: KIND_BY_ID[b.id] ?? null as Kind | null })),
    [blockers],
  );
  const generatableKinds = useMemo(
    () => rows.map(r => r.kind).filter((k): k is Kind => !!k),
    [rows],
  );

  async function callApi(items: Kind[]) {
    const res = await fetch('/api/website-generate-missing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: items.filter(i => AI_KINDS.includes(i)) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Could not generate right now. Please try again.');
    return data as { generated?: Record<string, any>; facts?: { contact?: ContactDraft | null; name?: NameDraft | null } };
  }

  function absorb(kind: Kind, data: { generated?: Record<string, any>; facts?: { contact?: ContactDraft | null; name?: NameDraft | null } }) {
    if (AI_KINDS.includes(kind)) {
      const v = data.generated?.[kind];
      if (v && (!Array.isArray(v) || v.length)) { setDrafts(d => ({ ...d, [kind]: v })); return true; }
      return false;
    }
    if (kind === 'contact') {
      if (data.facts?.contact) { setDrafts(d => ({ ...d, contact: data.facts!.contact! })); return true; }
      setManual(m => ({ ...m, contact: true })); return true;
    }
    if (kind === 'name') {
      if (data.facts?.name?.name) {
        setDrafts(d => ({ ...d, name: data.facts!.name! }));
        setNameInput(data.facts!.name!.name);
        setCredInput(data.facts!.name!.credentials || '');
        return true;
      }
      setManual(m => ({ ...m, name: true })); return true;
    }
    return false;
  }

  async function generateOne(kind: Kind) {
    setLoading(l => ({ ...l, [kind]: true }));
    try {
      const data = await callApi(AI_KINDS.includes(kind) ? [kind] : []);
      if (!absorb(kind, data)) toast.error('Could not generate that. Please try again.');
    } catch (e: any) {
      toast.error(e?.message || 'Could not generate. Please try again.');
    } finally {
      setLoading(l => ({ ...l, [kind]: false }));
    }
  }

  // One-click onboarding: generate the AI copy, autofill every fact from the
  // Practice Information form, and save it all in a single step. Anything the
  // form has no answer for (e.g. no contact or name on file) is surfaced as an
  // inline input to confirm. Everything stays fully editable afterward.
  async function generateAll() {
    setAllLoading(true);
    try {
      const data = await callApi(generatableKinds.filter(k => AI_KINDS.includes(k)));
      const local: DraftMap = {};
      const parts: ApplyPayload[] = [];
      const needManual: Kind[] = [];
      for (const kind of generatableKinds) {
        if (AI_KINDS.includes(kind)) {
          const v = data.generated?.[kind];
          if (v && (!Array.isArray(v) || v.length)) { (local as any)[kind] = v; parts.push(payloadFor(kind, local)); }
        } else if (kind === 'contact') {
          if (data.facts?.contact) { local.contact = data.facts.contact; parts.push(payloadFor('contact', local)); }
          else needManual.push('contact');
        } else if (kind === 'name') {
          if (data.facts?.name?.name) {
            local.name = data.facts.name;
            setNameInput(data.facts.name.name);
            setCredInput(data.facts.name.credentials || '');
            parts.push(payloadFor('name', local));
          } else needManual.push('name');
        }
      }
      let ok = true;
      if (parts.length) ok = await onApply(mergePayloads(parts));
      if (!ok) return;
      if (needManual.length) {
        needManual.forEach(k => setManual(m => ({ ...m, [k]: true })));
        const labels = needManual.map(k => (k === 'contact' ? 'your contact details' : 'your name')).join(' and ');
        toast.message(`Filled in everything from your practice info. Just add ${labels} below.`);
      } else {
        toast.success('Done — we filled your website from your practice info. You can edit anything.');
      }
    } catch (e: any) {
      toast.error(e?.message || 'Could not generate. Please try again.');
    } finally {
      setAllLoading(false);
    }
  }

  async function apply(kind: Kind, thenFixSection?: string) {
    setApplying(kind);
    const ok = await onApply(payloadFor(kind, drafts));
    setApplying(null);
    if (ok) {
      setDrafts(d => { const n = { ...d }; delete n[kind]; return n; });
      if (thenFixSection) onFix(thenFixSection);
    }
  }

  async function saveContactInput(section: string, thenFix?: boolean) {
    const v = contactInput.trim();
    if (!isEmail(v) && !isPhone(v)) { toast.error('Enter a valid email address or phone number.'); return; }
    setApplying('contact');
    const ok = await onApply({ website: isEmail(v) ? { contactEmail: v } : { contactPhone: v } });
    setApplying(null);
    if (ok) { setManual(m => ({ ...m, contact: false })); if (thenFix) onFix(section); }
  }

  async function saveNameInput(section: string, thenFix?: boolean) {
    const n = nameInput.trim();
    if (n.length < 2) { toast.error('Enter your name.'); return; }
    setApplying('name');
    const ok = await onApply({ saveName: { name: n, credentials: credInput.trim() || undefined } });
    setApplying(null);
    if (ok) { setManual(m => ({ ...m, name: false })); if (thenFix) onFix(section); }
  }

  const readyDrafts = generatableKinds.filter(k => drafts[k] !== undefined);
  const nGeneratable = generatableKinds.length;

  async function useAll() {
    if (!readyDrafts.length) return;
    setApplying('all');
    const ok = await onApply(mergePayloads(readyDrafts.map(k => payloadFor(k, drafts))));
    setApplying(null);
    if (ok) setDrafts(d => { const n = { ...d }; readyDrafts.forEach(k => delete n[k]); return n; });
  }

  const previewText = (kind: Kind): string => {
    if (kind === 'hero') return drafts.hero || '';
    if (kind === 'about') return drafts.about || '';
    if (kind === 'services') return (drafts.services || []).join('\n');
    if (kind === 'contact') return drafts.contact?.phone || drafts.contact?.email || '';
    if (kind === 'name') return [drafts.name?.name, drafts.name?.credentials].filter(Boolean).join(', ');
    return '';
  };

  return (
    <div data-testid="wb-publish-generate">
      {nGeneratable >= 1 && (
        <div className="mb-3">
          <Button type="button" onClick={generateAll} disabled={allLoading} className="w-full gap-1.5" data-testid="wb-generate-all">
            {allLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {allLoading ? 'Filling in your website…' : 'Generate all my information'}
          </Button>
          <p className="mt-1.5 text-center text-xs text-muted-foreground">We&apos;ll use your Practice Information to fill in what&apos;s missing. You can edit everything afterward.</p>
        </div>
      )}

      {/* The outstanding-items list scrolls on its own so the modal never grows
          past the viewport on a small screen. */}
      <ul className="max-h-[42vh] space-y-2 overflow-y-auto pr-1" data-testid="wb-publish-blockers">
        {rows.map(row => {
          const kind = row.kind;
          const hasDraft = kind && drafts[kind] !== undefined;
          const showManual = (kind === 'contact' && manual.contact) || (kind === 'name' && manual.name);
          const isLoading = kind ? !!loading[kind] : false;
          return (
            <li key={row.id} className="rounded-lg border p-3 text-sm">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span className="flex-1">{row.message}</span>
              </div>

              {/* Preview of generated / autofilled content before it is applied. */}
              {hasDraft && kind && (
                <div className="mt-2 rounded-md bg-muted/60 p-2.5">
                  <p className="whitespace-pre-wrap break-words text-sm text-foreground [overflow-wrap:anywhere]">{previewText(kind)}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Button type="button" size="sm" onClick={() => apply(kind)} disabled={applying === kind} className="gap-1.5">
                      {applying === kind ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      Use this
                    </Button>
                    {AI_KINDS.includes(kind) && (
                      <Button type="button" size="sm" variant="outline" onClick={() => generateOne(kind)} disabled={isLoading} className="gap-1.5">
                        {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                        Regenerate
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="ghost" onClick={() => {
                      if (kind === 'contact') { setContactInput(previewText('contact')); setManual(m => ({ ...m, contact: true })); setDrafts(d => { const n = { ...d }; delete n.contact; return n; }); }
                      else if (kind === 'name') { setManual(m => ({ ...m, name: true })); setDrafts(d => { const n = { ...d }; delete n.name; return n; }); }
                      else { void apply(kind, row.section); }
                    }} className="gap-1.5">
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                  </div>
                </div>
              )}

              {/* Inline validated input for factual fields with nothing on file. */}
              {showManual && !hasDraft && (
                <div className="mt-2 space-y-2">
                  {kind === 'contact' ? (
                    <>
                      <Input value={contactInput} onChange={e => setContactInput(e.target.value)} placeholder="Email address or phone number" inputMode="email" aria-label="Contact email or phone" />
                    </>
                  ) : (
                    <>
                      <Input value={nameInput} onChange={e => setNameInput(e.target.value)} placeholder="Your full name" aria-label="Your name" />
                      <Input value={credInput} onChange={e => setCredInput(e.target.value)} placeholder="Credentials (optional, e.g. PMHNP-BC)" aria-label="Credentials" />
                    </>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" size="sm" onClick={() => kind === 'contact' ? saveContactInput(row.section) : saveNameInput(row.section)} disabled={applying === kind} className="gap-1.5">
                      {applying === kind ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      Save
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setManual(m => ({ ...m, [kind]: false }))}>Cancel</Button>
                  </div>
                </div>
              )}

              {/* Default row actions: Generate for me (left) + the untouched Fix now link. */}
              {!hasDraft && !showManual && (
                <div className="mt-2 flex items-center justify-end gap-3 pl-7">
                  <button type="button" onClick={() => onFix(row.section)} className="inline-flex items-center gap-1 font-semibold text-primary">Fix now <ArrowRight className="h-3.5 w-3.5" /></button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
