'use client';

import { useState } from 'react';
import { Calendar, Monitor, Smartphone, AlertCircle, ExternalLink } from 'lucide-react';
import { validEmbedUrl } from '@/lib/website-experience';
import { cn } from '@/lib/utils';
import { useMobileScreen } from '@/hooks/use-mobile-screen';

/**
 * Live preview of the embedded booking calendar, shared by the Settings panel and
 * the on-canvas booking section. We build the <iframe> ourselves from a validated
 * HTTPS URL (never raw user HTML) and sandbox it. Lazy-loaded, fixed aspect container.
 */
export function BookingEmbedPreview({
  embedUrl,
  color = '#6f5fb5',
  showDeviceToggle = true,
  minHeight = 560,
  className,
}: {
  embedUrl?: string | null;
  color?: string;
  showDeviceToggle?: boolean;
  minHeight?: number;
  className?: string;
}) {
  const [chosenDevice, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const isMobileScreen = useMobileScreen();
  const device = isMobileScreen ? 'mobile' : chosenDevice;
  const trimmed = (embedUrl ?? '').trim();
  const isEmpty = !trimmed;
  const isValid = validEmbedUrl(trimmed);

  return (
    <div className={cn('rounded-xl border bg-muted/30 p-3', className)}>
      <div className="flex items-center justify-between mb-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Calendar className="w-3.5 h-3.5" /> Live calendar preview
        </span>
        {showDeviceToggle && isValid && !isMobileScreen && (
          <div className="inline-flex rounded-md border bg-background p-0.5" role="group" aria-label="Preview width">
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              aria-pressed={device === 'desktop'}
              className={cn('inline-flex items-center justify-center rounded px-2 py-1', device === 'desktop' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground')}
              title="Desktop width"
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              aria-pressed={device === 'mobile'}
              className={cn('inline-flex items-center justify-center rounded px-2 py-1', device === 'mobile' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground')}
              title="Mobile width"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {isEmpty ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-background py-10 text-center">
          <Calendar className="w-6 h-6 text-muted-foreground/60" />
          <p className="text-xs text-muted-foreground max-w-xs">Paste your calendar embed link above to see a live preview of what patients will book from.</p>
        </div>
      ) : !isValid ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-left">
          <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-xs font-medium text-amber-800">That doesn&rsquo;t look like a valid embed link</p>
            <p className="text-[11px] text-amber-700 mt-0.5">Use the full <span className="font-mono">https://</span> embed/booking-widget URL from your scheduler. Some providers (Calendly, Acuity) only embed from their <span className="font-mono">/embed</span>-style link.</p>
          </div>
        </div>
      ) : (
        <div className="mx-auto transition-all" style={{ maxWidth: device === 'mobile' ? 390 : '100%' }}>
          <div className="relative w-full overflow-hidden rounded-lg border bg-white shadow-sm" style={{ borderColor: `${color}20` }}>
            <iframe
              src={trimmed}
              title="Appointment scheduling calendar preview"
              loading="lazy"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              className="w-full"
              style={{ minHeight, border: 0 }}
              allow="payment"
            />
          </div>
          <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <ExternalLink className="w-3 h-3" /> This is exactly how the calendar will appear on your published page.
          </p>
        </div>
      )}
    </div>
  );
}

export default BookingEmbedPreview;
