'use client';

// Input renderers for one interview question. Reuses the exact components the
// Practice Information form uses (AddressCascade, StateMultiSelect,
// OfficeHoursEditor, InsuranceChoices, PhoneInput) so answers behave identically.

import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AddressCascade, StateMultiSelect } from '@/components/address-cascade';
import { OfficeHoursEditor } from '@/components/office-hours-editor';
import { InsuranceChoices } from '@/components/insurance-choices';
import { PhoneInput } from '@/components/phone-input';
import { DONE_FOR_YOU_CONSENT_TEXT } from '@/lib/practice-profile/consent';
import { optionsWithSaved } from '@/lib/practice-answer-options';
import type { InterviewField } from '@/lib/practice-interview/field-registry';

export type AnswerValue = unknown;

const chipBase = 'min-h-[44px] rounded-full border px-4 py-2 text-sm font-medium transition-colors sm:min-h-[40px]';
const chipOn = 'border-[#23864f] bg-[#23864f] text-white shadow-sm';
const chipOff = 'border-[#23864f]/25 bg-white text-[#0b102e] hover:border-[#23864f]/60 hover:bg-[#e3f4ea]/70';

export function Chip({ on, onClick, children, ariaLabel }: { on: boolean; onClick: () => void; children: React.ReactNode; ariaLabel?: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={ariaLabel} onClick={onClick} className={`${chipBase} ${on ? chipOn : chipOff}`}>
      {children}
    </button>
  );
}

function OtherInput({ onAdd, placeholder = 'Add my own…' }: { onAdd: (value: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const commit = () => {
    const value = text.trim();
    if (value) onAdd(value);
    setText('');
    setOpen(false);
  };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${chipBase} ${chipOff} border-dashed inline-flex items-center gap-1.5`}>
        <Plus className="h-4 w-4" /> Other / Add my own
      </button>
    );
  }
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <Input
        autoFocus
        value={text}
        placeholder={placeholder}
        aria-label="Add my own option"
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') { setOpen(false); setText(''); } }}
        className="h-11 rounded-full"
      />
      <button type="button" onClick={commit} className="h-11 rounded-full bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41]">Add</button>
      <button type="button" onClick={() => { setOpen(false); setText(''); }} aria-label="Cancel" className="rounded-full p-2 text-muted-foreground hover:bg-black/5"><X className="h-4 w-4" /></button>
    </div>
  );
}

function asStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(v => String(v).trim()).filter(Boolean) : [];
}

export function QuestionInput({ field, value, onChange, onZipValidity }: {
  field: InterviewField;
  value: AnswerValue;
  onChange: (value: AnswerValue) => void;
  onZipValidity?: (ok: boolean) => void;
}) {
  switch (field.type) {
    case 'text':
      return (
        <Input
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          maxLength={field.maxLength}
          aria-label={field.label}
          autoComplete="off"
          onChange={e => onChange(e.target.value)}
          className="h-12 rounded-2xl text-base"
        />
      );
    case 'textarea':
      return (
        <Textarea
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder ?? 'Type here…'}
          maxLength={field.maxLength}
          aria-label={field.label}
          rows={field.key === 'bio' ? 6 : 3}
          onChange={e => onChange(e.target.value)}
          className="rounded-2xl text-base"
        />
      );
    case 'number':
      return (
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={80}
          value={value == null ? '' : String(value)}
          placeholder={field.placeholder}
          aria-label={field.label}
          onChange={e => onChange(e.target.value)}
          className="h-12 w-40 rounded-2xl text-base"
        />
      );
    case 'single': {
      const options = (field.options ?? []).map(o => (typeof o === 'string' ? { value: o, label: o } : o));
      return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {options.map(o => (
            <button
              key={o.value}
              type="button"
              aria-pressed={value === o.value}
              onClick={() => onChange(o.value)}
              className={`min-h-[52px] rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-colors ${value === o.value ? chipOn : chipOff}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      );
    }
    case 'chips': {
      const selected = asStringList(value);
      const options = optionsWithSaved((field.options ?? []).map(o => (typeof o === 'string' ? o : o.value)), selected);
      const toggle = (option: string) => {
        const lower = option.toLowerCase();
        onChange(selected.some(s => s.toLowerCase() === lower) ? selected.filter(s => s.toLowerCase() !== lower) : [...selected, option]);
      };
      return (
        <div className="flex flex-wrap gap-2">
          {options.map(option => (
            <Chip key={option} on={selected.some(s => s.toLowerCase() === option.toLowerCase())} onClick={() => toggle(option)}>{option}</Chip>
          ))}
          {field.allowOther && <OtherInput onAdd={v => { if (!selected.some(s => s.toLowerCase() === v.toLowerCase())) onChange([...selected, v]); }} />}
        </div>
      );
    }
    case 'tags': {
      const selected = asStringList(value);
      return (
        <div className="flex flex-wrap items-center gap-2">
          {selected.map(item => (
            <span key={item} className="inline-flex items-center gap-1 rounded-full bg-[#e3f4ea] px-3 py-1.5 text-sm font-medium text-[#1c6d41]">
              {item}
              <button type="button" aria-label={`Remove ${item}`} onClick={() => onChange(selected.filter(s => s !== item))} className="rounded-full p-0.5 hover:bg-black/10"><X className="h-3.5 w-3.5" /></button>
            </span>
          ))}
          <OtherInput placeholder="e.g. ANCC board certified" onAdd={v => { if (!selected.some(s => s.toLowerCase() === v.toLowerCase())) onChange([...selected, v]); }} />
        </div>
      );
    }
    case 'states':
      return <StateMultiSelect value={typeof value === 'string' ? value : asStringList(value).join(', ')} onChange={onChange} />;
    case 'address': {
      const v = (value ?? {}) as { state?: string; city?: string; zipCode?: string };
      return (
        <AddressCascade
          value={{ state: v.state ?? '', city: v.city ?? '', zip: v.zipCode ?? '' }}
          onChange={p => onChange({
            state: p.state !== undefined ? p.state : (v.state ?? ''),
            city: p.city !== undefined ? p.city : (v.city ?? ''),
            zipCode: p.zip !== undefined ? p.zip : (v.zipCode ?? ''),
          })}
          onZipValidity={onZipValidity}
        />
      );
    }
    case 'phone':
      return <PhoneInput id="interview-phone" label="Contact number" value={typeof value === 'string' ? value : ''} onValueChange={onChange} />;
    case 'hours':
      return <OfficeHoursEditor value={typeof value === 'string' ? value : ''} onChange={onChange} />;
    case 'insurance': {
      const v = (value ?? {}) as { insurances?: string[]; insuranceNotSure?: boolean };
      return <InsuranceChoices value={asStringList(v.insurances)} notSure={!!v.insuranceNotSure} onChange={answer => onChange({ insurances: answer.insurances, insuranceNotSure: answer.insuranceNotSure })} />;
    }
    case 'yesno':
      return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[{ v: true, l: 'Yes, accepting' }, { v: false, l: 'Waitlist / not right now' }].map(o => (
            <button key={o.l} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)} className={`min-h-[52px] rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-colors ${value === o.v ? chipOn : chipOff}`}>
              {o.l}
            </button>
          ))}
        </div>
      );
    case 'consent':
      return (
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#23864f]/20 bg-white p-4">
          <input type="checkbox" checked={value === true} onChange={e => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-input accent-[#23864f]" />
          <span className="text-sm text-[#0b102e]">{DONE_FOR_YOU_CONSENT_TEXT}</span>
        </label>
      );
    default:
      return null;
  }
}

/** Local draft value for a question, seeded from the saved value when editing. */
export function useAnswerDraft(field: InterviewField | null, initial: unknown) {
  const [draft, setDraft] = useState<unknown>(initial);
  const key = field?.key ?? null;
  useEffect(() => {
    setDraft(initial);
    // Only reseed when the question changes, not on every render of the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [draft, setDraft] as const;
}
