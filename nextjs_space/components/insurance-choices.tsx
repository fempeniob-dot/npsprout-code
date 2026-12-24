'use client';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { Check, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { INSURANCE_OPTIONS, PAYMENT_OPTIONS, NOT_SURE_LABEL, insuranceList, insuranceLabel, insuranceSummary, isPaymentOption, toggleInsurance, type InsuranceAnswer } from '@/lib/insurance-options';

const isCustom = (value: string) => !INSURANCE_OPTIONS.some(option => option.toLowerCase() === value.toLowerCase()) && !PAYMENT_OPTIONS.some(option => option.toLowerCase() === value.toLowerCase());

/** Collected in onboarding OR Practice Information; answered fields become optional edits. */
export function InsuranceChoices({ value, notSure = false, onChange, defaultCollapsed = false, disabled = false }: {
  value: string[]; notSure?: boolean; onChange: (answer: InsuranceAnswer) => void; defaultCollapsed?: boolean; disabled?: boolean;
}) {
  const id = useId();
  const [editing, setEditing] = useState(!defaultCollapsed);
  const [showOther, setShowOther] = useState(false);
  const [otherText, setOtherText] = useState(value.filter(isCustom).join(', '));
  const selected = insuranceList(value);
  const selectedCustom = selected.filter(isCustom);
  const picked = (option: string) => selected.some(item => item.toLowerCase() === option.toLowerCase());
  const choose = (option: string) => {
    const next = toggleInsurance({ insurances: selected, insuranceNotSure: notSure }, option);
    setOtherText(next.insurances.filter(isCustom).join(', '));
    onChange(next);
  };
  const choice = (option: string) => <Button key={option} type="button" size="sm" variant={picked(option) ? 'default' : 'outline'} aria-pressed={picked(option)} onClick={() => choose(option)} className="h-auto min-h-10 whitespace-normal text-left justify-start gap-1.5">
    {picked(option) && <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}{insuranceLabel(option)}
  </Button>;

  return <fieldset disabled={disabled} className="min-w-0 space-y-3" data-testid="insurance-choices">
    <legend className="sr-only">Insurance and payment options</legend>
    {!editing ? <div className="rounded-xl bg-muted/50 p-3 space-y-2" data-testid="insurance-answer-summary">
      <p className="text-sm text-foreground">{insuranceSummary(value, notSure)}</p>
      <p className="text-xs text-muted-foreground">This answer is reused throughout setup. No need to choose again.</p>
      <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)} aria-label="Edit insurance and payment options"><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit</Button>
    </div> : <>
      <p className="text-xs text-muted-foreground">Choose all that apply. Select only plans you currently accept; this does not verify network participation.</p>
      <div role="group" aria-label="Insurance plans" className="flex flex-wrap gap-2">{INSURANCE_OPTIONS.map(choice)}</div>
      <div className="space-y-2">
        <Button type="button" variant="outline" size="sm" aria-expanded={showOther} aria-controls={`${id}-other`} onClick={() => setShowOther(open => !open)}>Other insurance{selectedCustom.length ? ` (${selectedCustom.length})` : ''}</Button>
        {selectedCustom.length > 0 && !showOther && <p className="text-sm text-foreground">Additional saved choices: {selectedCustom.join(', ')}</p>}
        {showOther && <div id={`${id}-other`} className="space-y-1.5">
          <label htmlFor={`${id}-names`} className="text-sm font-medium">Other insurance or specific plan names</label>
          <Input id={`${id}-names`} value={otherText} placeholder="Enter names, separated by commas" onChange={event => {
            const text = event.target.value;
            setOtherText(text);
            const custom = insuranceList(text);
            const standard = selected.filter(item => !isCustom(item));
            const compatible = custom.some(item => !isPaymentOption(item)) ? standard.filter(item => item !== 'Self-pay only') : standard;
            onChange({ insurances: insuranceList([...compatible, ...custom]), insuranceNotSure: false });
          }} />
          <p className="text-xs text-muted-foreground">These names are included when you save or continue. Existing custom choices are kept.</p>
        </div>}
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">Other payment arrangements</p>
        <div role="group" aria-label="Payment arrangements" className="flex flex-wrap gap-2">{PAYMENT_OPTIONS.map(choice)}</div>
      </div>
      <Button type="button" size="sm" variant={notSure ? 'default' : 'outline'} aria-pressed={notSure} onClick={() => choose(NOT_SURE_LABEL)}>{notSure && <Check aria-hidden="true" className="mr-1.5 h-3.5 w-3.5" />}{NOT_SURE_LABEL}</Button>
      <p className="text-xs text-muted-foreground">“Not sure yet” replaces the choices above and is not published as accepted coverage. You can update it later.</p>
      {defaultCollapsed && <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>Close choices</Button>}
    </>}
  </fieldset>;
}

/** Later tools read the same answer instead of collecting it a second time. */
export function SavedInsuranceAnswer({ value, notSure = false }: { value?: unknown; notSure?: boolean }) {
  const [loaded, setLoaded] = useState<{ insurances: string; insuranceNotSure: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (value !== undefined) return;
    const controller = new AbortController();
    setFailed(false);
    fetch('/api/practice-assets', { cache: 'no-store', signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Could not load insurance answer'); return response.json(); })
      .then(data => { if (!controller.signal.aborted) setLoaded(data); })
      .catch(error => { if (!controller.signal.aborted) { console.error('Insurance summary load failed:', error); setFailed(true); } });
    return () => controller.abort();
  }, [value, attempt]);
  return <div className="rounded-lg bg-muted/50 p-3 space-y-1.5" data-testid="saved-insurance-answer">
    <p className="text-sm text-foreground">{value !== undefined ? insuranceSummary(value, notSure) : loaded ? insuranceSummary(loaded.insurances, loaded.insuranceNotSure) : failed ? 'Could not load your saved insurance answer.' : 'Loading your saved answer…'}</p>
    {failed && <Button type="button" size="sm" variant="outline" onClick={() => setAttempt(number => number + 1)}>Try again</Button>}
    <p className="text-xs text-muted-foreground">Insurance and payment choices are reused from Practice Information.</p>
    <Link className="inline-block text-sm text-primary underline underline-offset-2" href="/practice-info#insurance">Edit in Practice Information</Link>
  </div>;
}
