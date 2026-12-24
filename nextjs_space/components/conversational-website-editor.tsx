'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Wand2, Check, X, Loader2, MessageSquare, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

const FIELD_LABELS: Record<string, string> = {
  heroTitle: 'Hero title',
  heroSubtitle: 'Hero subtitle',
  aboutContent: 'About section',
  servicesContent: 'Services',
  contactEmail: 'Contact email',
  contactPhone: 'Contact phone',
  bookingUrl: 'Booking link',
  tone: 'Tone',
  primaryColor: 'Brand color',
  enabledSections: 'Page sections',
};

const EDITABLE_KEYS = Object.keys(FIELD_LABELS);

const EXAMPLES = [
  'Make the hero headline warmer and more welcoming',
  'Shorten my about section without adding facts',
  'Make my existing services easier to understand',
  'Change my brand color to a calming teal',
  'Make the whole tone more approachable and less clinical',
];

type ProposedChange = { key: string; label: string; before: any; after: any };

interface Props {
  /** Current editable values from the builder form */
  current: Record<string, any>;
  /** Apply the accepted changes back into the builder form state */
  onApply: (changes: Record<string, any>) => void;
}

function displayVal(v: any): string {
  if (Array.isArray(v)) return v.join(', ');
  if (v == null || v === '') return '(empty)';
  return String(v);
}

export function ConversationalWebsiteEditor({ current, onApply }: Props) {
  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [proposals, setProposals] = useState<ProposedChange[] | null>(null);
  const [summary, setSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);

  const submit = async (text?: string) => {
    const msg = (text ?? instruction).trim();
    if (!msg) {
      toast.error('Describe the change you want to make.');
      return;
    }
    setLoading(true); setWarnings([]); setConfirmed(false);
    setProposals(null);
    setSummary('');
    setNotes('');
    try {
      // Only send the fields the editor can touch.
      const currentSubset: Record<string, any> = {};
      for (const k of EDITABLE_KEYS) currentSubset[k] = current?.[k];

      const res = await fetch('/api/website-edit-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction: msg, current: currentSubset }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || 'Could not process that request.');
        return;
      }

      const changes: Record<string, any> = data?.changes || {};
      const list: ProposedChange[] = Object.keys(changes)
        .filter((k) => EDITABLE_KEYS.includes(k))
        .map((k) => ({
          key: k,
          label: FIELD_LABELS[k] || k,
          before: current?.[k],
          after: changes[k],
        }));

      setSummary(data?.summary || '');
      setNotes(data?.notes || '');
      setWarnings(Array.isArray(data.warnings) ? data.warnings : []);

      if (list.length === 0) {
        setProposals([]);
        if (!data?.notes) toast('No changes were needed for that request.');
        return;
      }
      setProposals(list);
    } catch (err) {
      console.error(err);
      toast.error('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const accept = () => {
    if (!proposals || proposals.length === 0 || (warnings.length > 0 && !confirmed)) return;
    if (proposals.some(p => JSON.stringify(current[p.key]) !== JSON.stringify(p.before))) {
      toast.error('This content changed while AI was writing. Request a new suggestion to keep your edits.');
      return;
    }
    const changes: Record<string, any> = {};
    for (const p of proposals) changes[p.key] = p.after;
    onApply(changes);
    toast.success('Changes applied to your draft. Review the preview, then choose Publish changes when ready.');
    setProposals(null);
    setSummary('');
    setNotes('');
    setInstruction('');
  };

  const discard = () => {
    setProposals(null);
    setSummary('');
    setNotes('');
  };

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/[0.03] to-transparent">
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-sm flex items-center gap-2">
          <Wand2 className="w-4 h-4 text-primary" /> Edit with words
          <Badge variant="secondary" className="ml-1 text-[10px] font-normal">AI</Badge>
        </CardTitle>
        <p className="text-xs text-muted-foreground mt-1">
          Describe a change in plain language and we&rsquo;ll draft it for you. You review before anything is saved.
        </p>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        <div className="flex flex-col gap-2">
          <Textarea
            value={instruction}
            onChange={(e: any) => setInstruction(e?.target?.value ?? '')}
            aria-label="Describe your website change"
            placeholder="e.g. Make the introduction warmer without adding new facts"
            rows={2}
            className="text-sm resize-none"
            onKeyDown={(e: any) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-muted-foreground hidden sm:block">Tip: ⌘/Ctrl + Enter to send</span>
            <Button size="sm" onClick={() => submit()} disabled={loading} className="ml-auto gap-1.5">
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {loading ? 'Drafting…' : 'Draft change'}
            </Button>
          </div>
        </div>

        {/* Example prompts */}
        {!proposals && !loading && (
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setInstruction(ex);
                  submit(ex);
                }}
                className="text-xs px-3 py-2 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {/* Proposed changes */}
        <AnimatePresence>
          {proposals && proposals.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-2 rounded-lg border border-primary/20 bg-background p-3"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <MessageSquare className="w-3.5 h-3.5 text-primary" />
                {summary || 'Proposed changes'}
              </div>
              <div className="space-y-2">
                {proposals.map((p) => (
                  <div key={p.key} className="text-xs">
                    <div className="font-medium text-foreground mb-0.5">{p.label}</div>
                    <div className="grid gap-1">
                      <div className="rounded bg-red-50 border border-red-100 px-2 py-1 text-red-700/80 line-through decoration-red-300">
                        {displayVal(p.before)}
                      </div>
                      <div className="rounded bg-green-50 border border-green-100 px-2 py-1 text-green-800">
                        {displayVal(p.after)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {notes && (
                <div className="flex items-start gap-1.5 text-[11px] text-muted-foreground border-t pt-2">
                  <Info className="w-3 h-3 mt-0.5 shrink-0" /> {notes}
                </div>
              )}
              {warnings.length > 0 && <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"><p className="font-medium">Confirm these facts</p><ul className="list-disc pl-5">{Array.from(new Set(warnings)).map(w => <li key={w}>{w}</li>)}</ul><label className="mt-3 flex gap-2"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />I have checked these claims against my practice information.</label></div>}
              <div className="flex items-center gap-2 pt-1">
                <Button size="sm" disabled={warnings.length > 0 && !confirmed} onClick={accept} className="gap-1.5">
                  <Check className="w-3.5 h-3.5" /> Apply to draft
                </Button>
                <Button size="sm" variant="ghost" onClick={discard} className="gap-1.5">
                  <X className="w-3.5 h-3.5" /> Discard
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* No-op result with notes */}
        {proposals && proposals.length === 0 && notes && (
          <div className="flex items-start gap-1.5 text-xs text-muted-foreground rounded-lg border bg-muted/40 p-3">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" /> {notes}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
