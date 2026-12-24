'use client';

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { MapPinned, Plus, X, Loader2, CheckCircle2, Sparkles, Pencil } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { emitProfileUpdated, PROFILE_UPDATED_EVENT } from '@/components/profile-gap-card';

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
];

interface LicensedStatesUnlockProps {
  /** Short headline framing the states as a capability unlock. */
  title: string;
  /** One-line explanation of what filling this in unlocks for THIS tool. */
  blurb: string;
  className?: string;
}

/**
 * Just-in-time profile capture for licensed states.
 *
 * Part of the two-layer onboarding model: we never front-load "which states are
 * you licensed in?" during generic onboarding. Instead each tool that genuinely
 * benefits from it (Market Intelligence, ZIP Rotation, referral discovery)
 * mounts this card and frames the question as a value unlock. It reads and
 * writes the SINGLE canonical `states` field on the practice profile and
 * broadcasts PROFILE_UPDATED_EVENT, so a state added in one tool instantly
 * flows everywhere else and is never re-asked.
 */
export function LicensedStatesUnlock({ title, blurb, className }: LicensedStatesUnlockProps) {
  const [states, setStates] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/profile');
      if (res.ok) {
        const data = await res.json();
        const s: string[] = data?.practiceProfile?.states ?? data?.states ?? [];
        setStates(Array.isArray(s) ? s.filter(Boolean) : []);
      }
    } catch {
      /* keep silent — this is an optional enhancement, never a blocker */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const handler = () => load();
    if (typeof window !== 'undefined') window.addEventListener(PROFILE_UPDATED_EVENT, handler);
    return () => {
      if (typeof window !== 'undefined') window.removeEventListener(PROFILE_UPDATED_EVENT, handler);
    };
  }, [load]);

  const persist = useCallback(async (next: string[]) => {
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ states: next }),
      });
      if (!res.ok) {
        toast.error('Could not save. Please try again.');
        return false;
      }
      setStates(next);
      emitProfileUpdated();
      return true;
    } catch {
      toast.error('Something went wrong. Please try again.');
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  const addState = useCallback(async (code: string) => {
    if (!code || states.includes(code)) return;
    const next = [...states, code].sort();
    const ok = await persist(next);
    if (ok) {
      setPending('');
      toast.success(`Added ${code}`);
    }
  }, [states, persist]);

  const removeState = useCallback(async (code: string) => {
    const next = states.filter((s) => s !== code);
    await persist(next);
  }, [states, persist]);

  if (!loaded) return null;

  const available = US_STATES.filter((s) => !states.includes(s));
  const hasStates = states.length > 0;

  // Compact confirmed state — set and not editing. Doesn't nag; one tap to edit.
  if (hasStates && !editing) {
    return (
      <Card className={`border-emerald-200 bg-emerald-50/40 ${className ?? ''}`}>
        <CardContent className="py-3 flex items-center gap-3 flex-wrap">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-sm text-emerald-900">
            Licensed in <strong>{states.join(', ')}</strong>
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto h-7 text-emerald-800 hover:text-emerald-900 hover:bg-emerald-100"
            onClick={() => setEditing(true)}
          >
            <Pencil className="w-3.5 h-3.5 mr-1" /> Edit
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Unlock / edit state.
  return (
    <Card className={`border-primary/25 bg-gradient-to-br from-primary/5 to-sky-500/5 ${className ?? ''}`}>
      <CardContent className="py-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <MapPinned className="w-4 h-4 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary" /> {title}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{blurb}</p>
          </div>
        </div>

        <AnimatePresence>
          {hasStates && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="flex flex-wrap gap-1.5"
            >
              {states.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 rounded-full bg-white border border-primary/20 px-2.5 py-1 text-xs font-medium text-foreground"
                >
                  {s}
                  <button
                    type="button"
                    aria-label={`Remove ${s}`}
                    onClick={() => removeState(s)}
                    disabled={saving}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2">
          <Select value={pending} onValueChange={(v) => addState(v)}>
            <SelectTrigger className="h-9 w-full sm:w-56 bg-white text-sm">
              <SelectValue placeholder={hasStates ? 'Add another state…' : 'Select a state…'} />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {available.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {saving && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
          {hasStates && (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto h-8"
              onClick={() => setEditing(false)}
            >
              Done
            </Button>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground flex items-center gap-1">
          <Plus className="w-3 h-3" /> Add every state you’re licensed in — we reuse this everywhere, so you’ll never be asked again.
        </p>
      </CardContent>
    </Card>
  );
}
