import { useId } from 'react';
import {
  BRAND_COLORS,
  LOGO_MARK_SHIFT,
  LOGO_VIEWBOX,
  MARK_VIEWBOX,
  SPROUT_GRADIENT,
  SPROUT_PATH,
  SPROUT_STOPS,
  WORDMARK_PATH,
} from '@/lib/brand-paths';
import { cn } from '@/lib/utils';

/** Green-to-sky leaf gradient; ids are per-instance so hidden copies never break visible ones. */
function SproutGradient({ id }: { id: string }) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" {...SPROUT_GRADIENT}>
      {SPROUT_STOPS.map((s) => (
        <stop key={s.offset} offset={s.offset} stopColor={s.color} />
      ))}
    </linearGradient>
  );
}

function useGradientId() {
  return `npsprout-leaf-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

interface MarkProps {
  className?: string;
  /** Play the sprout grow-in animation on mount (respects reduced motion). */
  animated?: boolean;
  /** Render the sprout in white for dark or brand-colored surfaces. */
  tone?: 'color' | 'white';
  title?: string;
}

/** The NPSprout two-leaf sprout mark (no wordmark). */
export function BrandMark({ className, animated, tone = 'color', title = 'NPSprout' }: MarkProps) {
  const gid = useGradientId();
  const white = tone === 'white';
  return (
    <svg
      viewBox={MARK_VIEWBOX}
      role="img"
      aria-label={title}
      className={cn('brand-mark shrink-0', className)}
      data-animated={animated ? '' : undefined}
      xmlns="http://www.w3.org/2000/svg"
    >
      {!white && (
        <defs>
          <SproutGradient id={gid} />
        </defs>
      )}
      <g className="sprout-leaves">
        <path d={SPROUT_PATH} fill={white ? '#ffffff' : `url(#${gid})`} />
      </g>
    </svg>
  );
}

interface LogoProps {
  className?: string;
  /** 'white' renders the sprout and wordmark in white for dark surfaces. */
  variant?: 'color' | 'white';
  animated?: boolean;
}

/** Full NPSprout lockup: sprout mark + "NPSprout" wordmark. */
export function BrandLogo({ className, variant = 'color', animated }: LogoProps) {
  const gid = useGradientId();
  const white = variant === 'white';
  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      role="img"
      aria-label="NPSprout"
      className={cn('brand-logo shrink-0', className)}
      data-animated={animated ? '' : undefined}
      xmlns="http://www.w3.org/2000/svg"
    >
      {!white && (
        <defs>
          <SproutGradient id={gid} />
        </defs>
      )}
      <g transform={`translate(${-LOGO_MARK_SHIFT} 0)`}>
        <g className="sprout-leaves">
          <path d={SPROUT_PATH} fill={white ? '#ffffff' : `url(#${gid})`} />
        </g>
      </g>
      <g className="sprout-word">
        <path d={WORDMARK_PATH} fill={white ? '#ffffff' : BRAND_COLORS.navy} />
      </g>
    </svg>
  );
}
