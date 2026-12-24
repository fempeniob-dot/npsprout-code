'use client';

import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { hasPhoneCharacters, phoneValidationError, PHONE_CHARACTERS_MESSAGE } from '@/lib/phone-validation';

export function PhoneInput({ value, onValueChange, id, label = 'Phone number', className }: {
  value: string; onValueChange: (value: string) => void; id?: string; label?: string; className?: string;
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const [touched, setTouched] = useState(false);
  const [characterError, setCharacterError] = useState(false);
  const error = characterError ? PHONE_CHARACTERS_MESSAGE : touched ? phoneValidationError(value) : null;
  return <div className="space-y-1">
    <Input id={inputId} type="tel" inputMode="tel" autoComplete="tel" maxLength={32}
      aria-label={label} aria-invalid={!!error} aria-describedby={error ? `${inputId}-error` : undefined}
      variant={error ? 'error' : 'default'} className={className} placeholder="(555) 123-4567" value={value}
      onChange={event => {
        if (!hasPhoneCharacters(event.target.value)) { setCharacterError(true); return; }
        setCharacterError(false);
        onValueChange(event.target.value);
      }}
      onBlur={() => setTouched(true)} />
    {error && <p id={`${inputId}-error`} role="alert" className="text-xs font-medium text-destructive">{error}</p>}
  </div>;
}
