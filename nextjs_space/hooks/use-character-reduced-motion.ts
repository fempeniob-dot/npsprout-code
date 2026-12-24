'use client';
import { useSyncExternalStore } from 'react';

const query = '(prefers-reduced-motion: reduce)';
function subscribe(notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}
const snapshot = () => window.matchMedia(query).matches;
// Keep initial hydration still until the browser preference is known.
const serverSnapshot = () => true;

/** Every mascot surface respects OS changes, even without a parent preference. */
export function useCharacterReducedMotion(forced = false) {
  const preferred = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return forced || preferred;
}
