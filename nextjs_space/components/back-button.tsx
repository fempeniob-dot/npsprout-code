'use client';

import { useRouter, usePathname } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

// Routes that are top-level landing pages — there is nowhere "back" to go from
// here, so the button is hidden to avoid sending people out of the app.
const ROOT_ROUTES = ['/dashboard', '/admin', '/fulfillment', '/support'];

interface BackButtonProps {
  /** Where to go when there is no in-app history to pop (deep link, fresh tab). */
  fallbackHref?: string;
  /**
   * When set, always navigate here instead of popping browser history. Used
   * during the guided free-user journey so "Back" returns Home rather than
   * re-opening the onboarding wizard the member just completed.
   */
  forceHref?: string;
  className?: string;
  /** 'light' for dark backgrounds (admin sidebar colours), default for light. */
  tone?: 'default' | 'light';
}

/**
 * A always-available "Back" control. Pops the browser history when the user
 * arrived from another in-app page; otherwise navigates to a sensible parent
 * so the user is never stranded. Hidden on the top-level landing pages.
 */
export function BackButton({ fallbackHref = '/dashboard', forceHref, className, tone = 'default' }: BackButtonProps) {
  const router = useRouter();
  const pathname = usePathname();

  if (pathname && ROOT_ROUTES.includes(pathname)) return null;

  const handleBack = () => {
    // During the guided journey, always return to the destination rather than
    // popping history (which would re-open the finished onboarding wizard).
    if (forceHref) {
      router.push(forceHref);
      return;
    }
    // window.history.length > 1 means there is a previous entry we can pop.
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Go back to the previous page"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg px-3 min-h-[44px] text-sm font-medium transition-colors flex-shrink-0',
        tone === 'light'
          ? 'text-white/80 hover:bg-white/10 hover:text-white'
          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
        className,
      )}
    >
      <ChevronLeft className="h-5 w-5" />
      <span>Back</span>
    </button>
  );
}
