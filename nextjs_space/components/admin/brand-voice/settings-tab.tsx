'use client';

import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DEFAULT_TEMPLATES, TEMPLATE_KEYS, type Templates, type Tone } from '@/lib/brand-voice/playbook';
import { ACCENT, api, errorText, type AgentDetail } from './api';
import { ConfirmButton } from './confirm-button';

const TEMPLATE_HELP: Record<keyof Templates, string> = {
  disclosure: 'First message in a conversation, so people know it is automated.',
  crisis: 'Sent when someone may hurt themselves or others. Keep 988 and 911.',
  emergency: 'Sent for possible medical emergencies (chest pain, can’t breathe…).',
  clinical: 'Sent for symptoms, medications or test results. Never answered by the bot.',
  handoff: 'Sent when the person asks for a human or the bot hands off.',
  outOfScope: 'Sent when the knowledge does not cover the question.',
};

const MODES: { value: AgentDetail['mode']; label: string; help: string }[] = [
  { value: 'off', label: 'Off', help: 'Messages are logged; no replies or drafts. Crisis messages are still flagged.' },
  { value: 'draft', label: 'Drafts', help: 'The bot writes replies, a person approves them in the Inbox.' },
  { value: 'auto', label: 'Auto-reply', help: 'Confident, grounded answers are sent right away. Requires voice approval.' },
];

export function SettingsTab({ agent, onChanged, onDeleted }: { agent: AgentDetail; onChanged: () => Promise<void>; onDeleted: () => Promise<void> }) {
  const [form, setForm] = useState(() => ({
    name: agent.name, practiceName: agent.practiceName, persona: agent.persona, mode: agent.mode, voiceApproved: agent.voiceApproved,
    confidenceThreshold: agent.confidenceThreshold, maxBotTurns: agent.maxBotTurns, monthlyReplyCap: agent.monthlyReplyCap,
    bookingUrl: agent.bookingUrl, phone: agent.phone, notifyEmail: agent.notifyEmail, discloseFirst: agent.discloseFirst,
    crisisAutoSend: agent.crisisAutoSend,
  }));
  const [tone, setTone] = useState<Tone>(agent.tone);
  const [templates, setTemplates] = useState<Templates>(agent.templates);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function save() {
    setSaving(true);
    try {
      await api(`/api/admin/brand-voice/agents/${agent.id}`, { method: 'PATCH', json: { ...form, tone, templates } });
      toast.success('Saved');
      await onChanged();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Card title="Reply mode" description="Start in Drafts. Switch to Auto only after the practice has reviewed enough drafts to trust the voice.">
        <div className="grid gap-3 sm:grid-cols-3">
          {MODES.map((m) => {
            const disabled = m.value === 'auto' && !form.voiceApproved;
            const active = form.mode === m.value;
            return (
              <button
                key={m.value} type="button" disabled={disabled} onClick={() => set('mode', m.value)}
                className={`rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'bg-emerald-50' : 'bg-white hover:border-slate-300'}`}
                style={active ? { borderColor: ACCENT } : undefined} aria-pressed={active}
              >
                <div className="font-medium">{m.label}</div>
                <div className="mt-1 text-xs text-slate-600">{m.help}</div>
              </button>
            );
          })}
        </div>
        <Toggle
          id="bv-voice-approved" label="Voice approved by the practice" checked={form.voiceApproved}
          help="Required before Auto-reply. Turning it off moves an Auto agent back to Drafts."
          onChange={(v) => setForm((f) => ({ ...f, voiceApproved: v, mode: !v && f.mode === 'auto' ? 'draft' : f.mode }))}
        />
      </Card>

      <Card title="Identity" description="How the agent introduces the practice. Facts belong in Knowledge, not here.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Agent name" id="bv-name"><Input id="bv-name" value={form.name} maxLength={80} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Practice name" id="bv-practice"><Input id="bv-practice" value={form.practiceName} maxLength={120} onChange={(e) => set('practiceName', e.target.value)} /></Field>
          <Field label="Booking link" id="bv-booking" help="Used in clinical and hand-off replies."><Input id="bv-booking" value={form.bookingUrl} placeholder="https://" onChange={(e) => set('bookingUrl', e.target.value)} /></Field>
          <Field label="Practice phone" id="bv-phone"><Input id="bv-phone" value={form.phone} maxLength={40} onChange={(e) => set('phone', e.target.value)} /></Field>
        </div>
        <Field label="Persona and voice notes" id="bv-persona" help="e.g. 'Warm, small-town family practice. Talks like the front desk, not a brochure.'">
          <Textarea id="bv-persona" rows={3} value={form.persona} maxLength={2000} onChange={(e) => set('persona', e.target.value)} />
        </Field>
      </Card>

      <Card title="Tone" description="Applied to every generated reply.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Formality" id="bv-formality">
            <select id="bv-formality" className="h-10 w-full rounded-md border bg-white px-3 text-sm" value={tone.formality} onChange={(e) => setTone({ ...tone, formality: e.target.value as Tone['formality'] })}>
              <option value="casual">Casual</option><option value="friendly">Friendly</option><option value="professional">Professional</option>
            </select>
          </Field>
          <Field label="Length" id="bv-length">
            <select id="bv-length" className="h-10 w-full rounded-md border bg-white px-3 text-sm" value={tone.length} onChange={(e) => setTone({ ...tone, length: e.target.value as Tone['length'] })}>
              <option value="short">Short (1–3 sentences)</option><option value="medium">Medium</option>
            </select>
          </Field>
          <Field label="Sign-off" id="bv-signoff"><Input id="bv-signoff" value={tone.signOff} maxLength={80} placeholder="e.g. — The Riverside team" onChange={(e) => setTone({ ...tone, signOff: e.target.value })} /></Field>
        </div>
        <Toggle id="bv-emoji" label="Allow emoji" checked={tone.emoji} onChange={(v) => setTone({ ...tone, emoji: v })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Do" id="bv-do"><Textarea id="bv-do" rows={3} value={tone.doList} maxLength={1000} onChange={(e) => setTone({ ...tone, doList: e.target.value })} /></Field>
          <Field label="Don’t" id="bv-dont"><Textarea id="bv-dont" rows={3} value={tone.dontList} maxLength={1000} onChange={(e) => setTone({ ...tone, dontList: e.target.value })} /></Field>
        </div>
      </Card>

      <Card title="Safety and hand-off rules" description="Safety routing always runs first, in every mode.">
        <Toggle
          id="bv-crisis" label="Send crisis and emergency messages immediately, even in Drafts mode" checked={form.crisisAutoSend}
          help="Sends the 988 / 911 template right away and marks the conversation urgent. Turning it off leaves it as an urgent draft. Please have the practice’s compliance contact review this choice."
          onChange={(v) => set('crisisAutoSend', v)}
        />
        <Toggle id="bv-disclose" label="Say it is an automated assistant in the first reply" checked={form.discloseFirst} onChange={(v) => set('discloseFirst', v)} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Confidence needed to answer (0–100)" id="bv-threshold" help="Below this, the bot hands off instead of answering.">
            <Input id="bv-threshold" type="number" min={0} max={100} value={form.confidenceThreshold} onChange={(e) => set('confidenceThreshold', Number(e.target.value))} />
          </Field>
          <Field label="Bot replies before handing off" id="bv-turns"><Input id="bv-turns" type="number" min={1} max={50} value={form.maxBotTurns} onChange={(e) => set('maxBotTurns', Number(e.target.value))} /></Field>
          <Field label="Monthly bot reply cap" id="bv-cap"><Input id="bv-cap" type="number" min={0} max={100000} value={form.monthlyReplyCap} onChange={(e) => set('monthlyReplyCap', Number(e.target.value))} /></Field>
        </div>
        <Field label="Hand-off alert email" id="bv-notify" help="Gets an alert when a conversation needs a person or is urgent. The alert never includes the message text.">
          <Input id="bv-notify" type="email" value={form.notifyEmail} placeholder="frontdesk@practice.com" onChange={(e) => set('notifyEmail', e.target.value)} />
        </Field>
      </Card>

      <Card title="Reply templates" description="Exact wording for safety and hand-off replies. {practice}, {bookingUrl} and {phone} are filled in automatically.">
        {TEMPLATE_KEYS.map((key) => (
          <Field key={key} label={key === 'outOfScope' ? 'Out of scope' : key[0].toUpperCase() + key.slice(1)} id={`bv-tpl-${key}`} help={TEMPLATE_HELP[key]}>
            <Textarea id={`bv-tpl-${key}`} rows={key === 'crisis' || key === 'clinical' ? 4 : 2} maxLength={1000} value={templates[key]} onChange={(e) => setTemplates({ ...templates, [key]: e.target.value })} />
            {templates[key] !== DEFAULT_TEMPLATES[key] && (
              <button type="button" className="mt-1 text-xs text-slate-500 underline" onClick={() => setTemplates({ ...templates, [key]: DEFAULT_TEMPLATES[key] })}>Reset to default</button>
            )}
          </Field>
        ))}
      </Card>

      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white/95 p-4 shadow-lg backdrop-blur">
        <ConfirmButton
          title={`Delete ${agent.name}?`}
          description="This removes the agent, its channels, knowledge, conversations and decision log. Connected Facebook or Instagram accounts stop getting replies. This cannot be undone."
          confirmLabel="Delete agent"
          onConfirm={async () => {
            try {
              await api(`/api/admin/brand-voice/agents/${agent.id}`, { method: 'DELETE' });
              toast.success('Agent deleted');
              await onDeleted();
            } catch (error) { toast.error(errorText(error)); }
          }}
        >
          Delete agent
        </ConfirmButton>
        <Button type="submit" loading={saving} className="text-white" style={{ backgroundColor: ACCENT }}>Save changes</Button>
      </div>
    </form>
  );
}

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, id, help, children }: { label: string; id: string; help?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {help && <p className="text-xs text-slate-500">{help}</p>}
    </div>
  );
}

function Toggle({ id, label, help, checked, onChange }: { id: string; label: string; help?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start gap-3">
      <Switch id={id} checked={checked} onCheckedChange={onChange} className="mt-0.5" />
      <div>
        <Label htmlFor={id} className="cursor-pointer">{label}</Label>
        {help && <p className="mt-0.5 text-xs text-slate-500">{help}</p>}
      </div>
    </div>
  );
}
