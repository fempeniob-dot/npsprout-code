'use client';

// A lightweight, honest CSS "mini-mockup" of what a template's site looks like.
// Renders a browser frame with a hero band, headline lines, a CTA button, and
// section stripes tinted from the template's palette. No image generation \u2014 fast + accurate.

import { GalleryTemplate } from '@/lib/website-template-gallery';

export function TemplateThumbnail({ t, compact = false }: { t: GalleryTemplate; compact?: boolean }) {
  return (
    <div
      className="w-full overflow-hidden rounded-lg border border-black/10 bg-white shadow-sm"
      aria-hidden="true"
    >
      {/* Browser chrome */}
      <div className="flex items-center gap-1.5 border-b border-black/5 bg-slate-50 px-2.5 py-1.5">
        <span className="h-2 w-2 rounded-full bg-red-300" />
        <span className="h-2 w-2 rounded-full bg-amber-300" />
        <span className="h-2 w-2 rounded-full bg-green-300" />
        <span className="ml-2 h-3 flex-1 rounded-full bg-slate-200" />
      </div>

      {/* Hero band */}
      <div
        className="relative px-4 py-5"
        style={{ background: `linear-gradient(135deg, ${t.primaryColor} 0%, ${t.accentColor} 100%)` }}
      >
        <div className="h-2 w-2/3 rounded-full bg-white/85" />
        <div className="mt-2 h-2 w-1/2 rounded-full bg-white/55" />
        <div
          className="mt-3 inline-flex h-4 w-20 items-center justify-center rounded-full text-[7px] font-semibold text-white"
          style={{ backgroundColor: 'rgba(255,255,255,0.25)' }}
        >
          <span className="opacity-90">Book now</span>
        </div>
      </div>

      {/* Body sections */}
      <div className="space-y-2.5 px-4 py-3" style={{ backgroundColor: t.bgTint }}>
        {/* trust row */}
        <div className="flex gap-1.5">
          {[0, 1, 2].map(i => (
            <div key={i} className="flex-1 rounded-md bg-white p-1.5 shadow-sm">
              <div className="mx-auto h-3 w-3 rounded-full" style={{ backgroundColor: t.accentColor, opacity: 0.35 }} />
              <div className="mx-auto mt-1 h-1 w-3/4 rounded-full bg-slate-200" />
            </div>
          ))}
        </div>
        {!compact && (
          <>
            {/* about block */}
            <div className="space-y-1 rounded-md bg-white p-2 shadow-sm">
              <div className="h-1.5 w-1/3 rounded-full" style={{ backgroundColor: t.primaryColor, opacity: 0.6 }} />
              <div className="h-1 w-full rounded-full bg-slate-200" />
              <div className="h-1 w-5/6 rounded-full bg-slate-200" />
            </div>
            {/* CTA strip */}
            <div
              className="flex items-center justify-center rounded-md py-1.5"
              style={{ backgroundColor: t.primaryColor }}
            >
              <div className="h-1.5 w-1/2 rounded-full bg-white/80" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
