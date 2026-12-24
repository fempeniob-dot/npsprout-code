'use client';
import { AddressCascade } from '@/components/address-cascade';
import type { MailLocation } from '@/lib/mail/locations';

/** Mail forms use the shared State → City → ZIP selector. Keep their existing value contract. */
export function MailLocationFields({ value, onChange, disabled = false }: { value: MailLocation; onChange: (v: MailLocation) => void; disabled?: boolean }) {
  return <div className="space-y-2">
    <AddressCascade value={{ state: value.state, city: value.city, zip: value.zipCode }} disabled={disabled}
      onChange={patch => onChange({ state: patch.state ?? value.state, city: patch.city ?? value.city, zipCode: patch.zip ?? value.zipCode })} />
    <p className="text-xs text-muted-foreground">Choose a state, then a city and ZIP. Selecting a ZIP can also fill the city and state. Confirm the ZIP matches the street address.</p>
  </div>;
}
