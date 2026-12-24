'use client';

import { X } from 'lucide-react';
import { LANDING_PREVIEW_COOKIE, LANDING_VARIANT_LABELS, LANDING_VARIANT_SHORT_LABELS, LANDING_VARIANTS, type LandingMode, type LandingVariant } from '@/lib/landing-variant';

const ORDER: LandingVariant[] = LANDING_VARIANTS;

function writeCookie(value: string) {
  document.cookie = value;
}

/**
 * Floating switch for previewing the homepage variations (A1 / A2 / B) back and forth.
 * Only rendered after someone opens /?v=… (or has used the switch before); regular visitors never see it.
 * Picking a variation pins it in a 365-day preview cookie so plain "/" keeps showing that choice until "Hide" is clicked.
 */
export function LandingVariantSwitch({ current, mode }: { current: LandingVariant; mode: LandingMode }) {
  const choose = (v: LandingVariant) => {
    writeCookie(`${LANDING_PREVIEW_COOKIE}=${v}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`);
    // Full navigation so the server re-reads the cookie (the client router would reuse its cached page).
    window.location.assign(`/?v=${v}`);
  };

  const hide = () => {
    writeCookie(`${LANDING_PREVIEW_COOKIE}=; path=/; max-age=0; samesite=lax`);
    window.location.assign('/');
  };

  return (
    <div className="fixed bottom-4 left-4 z-[90] flex items-center gap-1 rounded-full border border-gray-200 bg-white/95 p-1 shadow-lg backdrop-blur-sm">
      <span className="hidden pl-2 pr-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400 sm:inline">Homepage</span>
      {ORDER.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => choose(v)}
          aria-pressed={current === v}
          title={LANDING_VARIANT_LABELS[v]}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${current === v ? 'bg-[#074469] text-white' : 'text-gray-600 hover:bg-[#f3f5f7]'}`}
        >
          <span className="sm:hidden">{LANDING_VARIANT_SHORT_LABELS[v]}</span>
          <span className="hidden sm:inline">{LANDING_VARIANT_LABELS[v]}</span>
        </button>
      ))}
      <span className="hidden px-1 text-[10px] text-gray-400 md:inline" title="What visitors currently see">visitors: {mode}</span>
      <button type="button" onClick={hide} aria-label="Hide switch" className="rounded-full p-1.5 text-gray-400 hover:bg-[#f3f5f7] hover:text-gray-600"><X className="h-3.5 w-3.5" /></button>
    </div>
  );
}
