'use client';

/**
 * Voice panel (Style view): shows what the assistant has learned about how
 * this practice sounds, lets the member edit tone words and remove examples,
 * and offers a one-click "Rewrite in my voice" that hands off to the assistant.
 */
import { useCallback, useEffect, useState } from 'react';
import { Loader2, Mic2, Trash2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { VoiceProfile } from '@/lib/website-voice-memory';

export const ASSISTANT_PREFILL_EVENT = 'np:website-assistant-prefill';

/** Ask the canvas assistant to run (or prefill) a prompt. */
export function askWebsiteAssistant(text: string, submit = false) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(ASSISTANT_PREFILL_EVENT, { detail: { text, submit } }));
}

const joinWords = (w: string[]) => w.join(', ');
const splitWords = (v: string) => v.split(/[,\n]/).map(x => x.trim()).filter(Boolean).slice(0, 20);

export function WebsiteVoicePanel({ onRewrite }: { onRewrite?: () => void }) {
  const [profile, setProfile] = useState<VoiceProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tone, setTone] = useState('');
  const [avoid, setAvoid] = useState('');
  const [prefer, setPrefer] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website-voice', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Could not load voice profile.');
      const p: VoiceProfile = data.profile;
      setProfile(p);
      setTone(p.tone || '');
      setAvoid(joinWords(p.avoidWords || []));
      setPrefer(joinWords(p.preferWords || []));
      setError(null);
    } catch (e: any) {
      setError(e?.message || 'Could not load voice profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const update = useCallback(async (patch: Partial<VoiceProfile>) => {
    setSaving(true);
    try {
      const res = await fetch('/api/website-voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'update', patch }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Could not save.');
      if (data.profile) {
        setProfile(data.profile);
        setTone(data.profile.tone || '');
        setAvoid(joinWords(data.profile.avoidWords || []));
        setPrefer(joinWords(data.profile.preferWords || []));
      }
      setError(null);
    } catch (e: any) {
      setError(e?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  }, []);

  const dirty = !!profile && (tone !== (profile.tone || '') || avoid !== joinWords(profile.avoidWords || []) || prefer !== joinWords(profile.preferWords || []));

  return (
    <section className="rounded-xl border bg-background p-4 space-y-4" aria-labelledby="voice-panel-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="voice-panel-title" className="flex items-center gap-2 text-sm font-semibold"><Mic2 className="h-4 w-4" style={{ color: '#23864f' }} />Your writing voice</h3>
          <p className="text-xs text-muted-foreground">The assistant learns from edits you keep. Adjust it here; nothing is rewritten until you ask.</p>
        </div>
        <Button size="sm" className="min-h-[44px]" style={{ backgroundColor: '#23864f' }} onClick={() => { onRewrite?.(); /* canvas mounts on the next render; hand off once it is listening */ setTimeout(() => askWebsiteAssistant('Rewrite the whole site in my voice. Keep every fact exactly as it is.', true), 500); }}>
          <Wand2 className="mr-2 h-4 w-4" />Rewrite in my voice
        </Button>
      </div>

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading your voice profile…</p>
      ) : profile ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="voice-tone">Tone words</Label>
              <Input id="voice-tone" value={tone} onChange={e => setTone(e.target.value)} placeholder="warm, plain-spoken, steady" className="h-11" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="voice-avoid">Words to avoid</Label>
              <Input id="voice-avoid" value={avoid} onChange={e => setAvoid(e.target.value)} placeholder="journey, unlock, transform" className="h-11" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="voice-prefer">Words to prefer</Label>
              <Input id="voice-prefer" value={prefer} onChange={e => setPrefer(e.target.value)} placeholder="session, together, practical" className="h-11" />
            </div>
            <p className="text-xs text-muted-foreground">Audience: {profile.audience || 'not set'} · Reading level: {profile.readingLevel || 'plain'}</p>
            <Button size="sm" variant="outline" className="min-h-[44px]" disabled={!dirty || saving} onClick={() => void update({ tone, avoidWords: splitWords(avoid), preferWords: splitWords(prefer) })}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Save voice
            </Button>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Examples it learned from ({profile.approvedExamples?.length || 0})</p>
            {profile.approvedExamples?.length ? (
              <ul className="space-y-2">
                {profile.approvedExamples.map((ex, i) => (
                  <li key={`${ex.field}-${i}`} className="flex items-start justify-between gap-2 rounded-lg border bg-muted/40 p-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-muted-foreground">{ex.field}</p>
                      {ex.before ? <p className="line-through text-muted-foreground/80 line-clamp-2">{ex.before}</p> : null}
                      <p className="line-clamp-3">{ex.after}</p>
                    </div>
                    <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label="Forget this example" disabled={saving} onClick={() => void update({ approvedExamples: profile.approvedExamples.filter((_, j) => j !== i) })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">No examples yet. Keep an assistant edit and it will appear here.</p>
            )}
          </div>
        </div>
      ) : null}
      {error ? <p className="text-xs text-red-600" role="alert">{error}</p> : null}
    </section>
  );
}
