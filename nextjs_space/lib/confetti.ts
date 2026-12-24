'use client';

/**
 * Confetti that never crashes the page.
 *
 * canvas-confetti's default export renders through a web worker on an
 * OffscreenCanvas. When the page canvas is detached (route change, strict
 * mode double-mount) the worker throws "canvas.getBoundingClientRect is not
 * a function" from a background thread, which we saw on /dashboard. This
 * helper always draws on a page-level canvas with the worker disabled and
 * swallows every error, so a celebration can never break a screen.
 */
import type { Options } from 'canvas-confetti';

type Shooter = (opts?: Options) => Promise<null> | null;

let shooter: Shooter | null = null;
let canvasEl: HTMLCanvasElement | null = null;

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

async function getShooter(): Promise<Shooter | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (shooter && canvasEl && canvasEl.isConnected) return shooter;
  try {
    const mod = await import('canvas-confetti');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000;';
    document.body.appendChild(canvas);
    canvasEl = canvas;
    shooter = mod.default.create(canvas, { resize: true, useWorker: false });
    return shooter;
  } catch {
    return null;
  }
}

/** Fire one burst. Safe to call anywhere on the client; resolves even on failure. */
export async function fireConfetti(opts: Options): Promise<void> {
  try {
    if (reducedMotion()) return;
    const shoot = await getShooter();
    if (!shoot) return;
    await shoot(opts);
  } catch {
    /* never let a celebration break the page */
  }
}

/** Repeated bursts for `durationMs` (course completion style). */
export function fireConfettiBurst(
  durationMs: number,
  everyMs: number,
  make: () => Options,
): void {
  if (typeof window === 'undefined' || reducedMotion()) return;
  const end = Date.now() + durationMs;
  const iv = window.setInterval(() => {
    void fireConfetti(make());
    if (Date.now() > end) window.clearInterval(iv);
  }, everyMs);
}
