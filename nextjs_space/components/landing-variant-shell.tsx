'use client';

import { useEffect } from 'react';
import type { LandingMode, LandingVariant } from '@/lib/landing-variant';
import { LandingVariantSwitch } from './landing-variant-switch';

interface Props {
  variant: LandingVariant;
  mode: LandingMode;
  pin: boolean;
  showSwitch?: boolean;
  children: React.ReactNode;
}

/**
 * Pins the split-test assignment in a cookie (when needed) and records one
 * `landing_variant_view` event per page load so the two homepages can be compared.
 */
export function LandingVariantShell({ variant, mode, pin, showSwitch = false, children }: Props) {
  useEffect(() => {
    if (pin) {
      const maxAge = 60 * 60 * 24 * 90; // 90 days
      document.cookie = `landing_variant=${variant}; path=/; max-age=${maxAge}; samesite=lax`;
    }
    const sessionKey = `landing_view_${variant}`;
    try {
      if (sessionStorage.getItem(sessionKey)) return;
      sessionStorage.setItem(sessionKey, '1');
    } catch {
      // storage unavailable — still log once for this render
    }
    fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          {
            eventType: 'marketing',
            eventName: 'landing_variant_view',
            page: '/',
            metadata: { variant, mode },
          },
        ],
      }),
      keepalive: true,
    }).catch(() => {});
  }, [variant, mode, pin]);

  return (
    <>
      {children}
      {showSwitch && <LandingVariantSwitch current={variant} mode={mode} />}
    </>
  );
}
