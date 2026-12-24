'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PhoneInput } from '@/components/phone-input';
import { WebsiteStepsEditor } from '@/components/website-steps-editor';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { websiteChecks } from '@/lib/website-experience';
import { ChevronUp, ChevronDown, EyeOff, Sparkles } from 'lucide-react';

const fields: Record<string, { key: string; label: string; multiline?: boolean }[]> = {
  hero: [{ key: 'heroTitle', label: 'Headline' }, { key: 'heroSubtitle', label: 'Introduction', multiline: true }, { key: 'ctaLabel', label: 'Appointment button' }],
  about: [{ key: 'aboutContent', label: 'About you', multiline: true }],
  services: [{ key: 'servicesContent', label: 'Services, one per line', multiline: true }],
  booking: [{ key: 'bookingUrl', label: 'Secure appointment link' }, { key: 'ctaLabel', label: 'Button text' }],
  contact: [{ key: 'contactEmail', label: 'Contact email' }, { key: 'contactPhone', label: 'Phone' }, { key: 'bookingUrl', label: 'Appointment link' }],
};
export function WebsiteSectionPanel({ selected, form, onChange, onUp, onDown, onHide, canAi, onAi, onAdvanced }: {
  selected: string; form: Record<string, any>; onChange: (patch: Record<string, any>) => void;
  onUp: () => void; onDown: () => void; onHide: () => void; canAi: boolean;
  onAi: (instruction: string) => void; onAdvanced: () => void;
}) {
  const editable = fields[selected] || [];
  const index = form.enabledSections.indexOf(selected);
  return <div className="space-y-4 border-t pt-4">
    <div className="flex gap-2"><Button size="icon" variant="outline" aria-label="Move section up" disabled={index <= 0} onClick={onUp}><ChevronUp className="h-4 w-4" /></Button><Button size="icon" variant="outline" aria-label="Move section down" disabled={index < 0 || index === form.enabledSections.length - 1} onClick={onDown}><ChevronDown className="h-4 w-4" /></Button><Button size="sm" variant="outline" disabled={['hero', 'contact'].includes(selected)} onClick={onHide}><EyeOff className="mr-1 h-4 w-4" />Hide</Button></div>
    {websiteChecks(form).filter(issue => issue.section === selected && issue.severity === 'error').map(issue => <p key={issue.id} role="status" className="text-sm text-destructive">{issue.message}</p>)}
    {selected === 'whatToExpect' && <WebsiteStepsEditor steps={form.whatToExpect || []} onChange={whatToExpect => onChange({ whatToExpect })} />}
    {editable.map(field => <div key={field.key} className="space-y-2"><Label htmlFor={`section-${field.key}`}>{field.label}</Label>{field.key === 'contactPhone' ? <PhoneInput id={`section-${field.key}`} value={form[field.key] || ''} onValueChange={value => onChange({ [field.key]: value })} /> : field.multiline ? <Textarea id={`section-${field.key}`} rows={6} value={form[field.key] || ''} onChange={event => onChange({ [field.key]: event.target.value })} /> : <Input id={`section-${field.key}`} value={form[field.key] || ''} onChange={event => onChange({ [field.key]: event.target.value })} />}</div>)}
    {!editable.length && selected !== 'whatToExpect' && <><p className="text-sm text-muted-foreground">Use the controls on this section to edit its content. Practice credentials and insurance come from your practice profile.</p><Button variant="outline" size="sm" onClick={onAdvanced}>Open detailed settings</Button></>}
    {canAi && editable.some(field => field.multiline) && <div className="space-y-2"><p className="text-xs font-medium">Improve this section with AI</p><div className="flex flex-wrap gap-2">{['Make it warmer', 'Shorten it', 'Use plain language'].map(text => <Button key={text} size="sm" variant="outline" onClick={() => onAi(`Only edit ${editable.filter(field => field.multiline).map(field => field.key).join(', ')}. ${text}. Preserve every fact; do not add services or claims.`)}><Sparkles className="mr-1 h-3 w-3" />{text}</Button>)}</div></div>}
  </div>;
}
