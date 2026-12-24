'use client';

import { Accreditation, getActiveAccreditations } from '@/lib/accreditations';
import {
  Shield,
  Award,
  BadgeCheck,
  GraduationCap,
  Stamp,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<Accreditation['icon'], LucideIcon> = {
  shield: Shield,
  award: Award,
  'badge-check': BadgeCheck,
  'graduation-cap': GraduationCap,
  stamp: Stamp,
};

interface AccreditationBannerProps {
  /**
   * compact — small inline chips (certificate footer, course cards)
   * full    — bordered card with icon + blurb (course landing, academy)
   */
  variant?: 'compact' | 'full';
  /** Optional heading shown above the full banner. */
  title?: string;
  className?: string;
}

export function AccreditationBanner({
  variant = 'full',
  title = 'Recognition & Accreditation',
  className = '',
}: AccreditationBannerProps) {
  const items = getActiveAccreditations();
  if (items.length === 0) return null;

  if (variant === 'compact') {
    return (
      <div className={`flex flex-wrap items-center justify-center gap-2 ${className}`}>
        {items.map((a) => {
          const Icon = ICON_MAP[a.icon] ?? BadgeCheck;
          return (
            <span
              key={a.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#23864f]/20 bg-[#23864f]/5 px-3 py-1 text-xs font-medium text-[#23864f]"
              title={a.blurb}
            >
              <Icon className="h-3.5 w-3.5" />
              {a.shortLabel}
              {a.status === 'pending' && (
                <span className="ml-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                  in progress
                </span>
              )}
            </span>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-gray-200 bg-white p-5 shadow-sm ${className}`}>
      <div className="mb-3 flex items-center gap-2">
        <BadgeCheck className="h-5 w-5 text-[#23864f]" />
        <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          {title}
        </h3>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((a) => {
          const Icon = ICON_MAP[a.icon] ?? BadgeCheck;
          const inner = (
            <div className="flex h-full items-start gap-3 rounded-xl border border-gray-100 bg-gray-50/60 p-3">
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-[#23864f]/10 text-[#23864f]">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-gray-900">{a.name}</p>
                  {a.status === 'pending' && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                      Accreditation in progress
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-gray-600">{a.blurb}</p>
              </div>
            </div>
          );
          return a.url ? (
            <a key={a.id} href={a.url} target="_blank" rel="noopener noreferrer" className="block">
              {inner}
            </a>
          ) : (
            <div key={a.id}>{inner}</div>
          );
        })}
      </div>
    </div>
  );
}
