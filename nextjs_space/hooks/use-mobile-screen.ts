'use client';

import { useEffect, useState } from 'react';

/** Phones (below the md breakpoint) get the mobile view only; tablets and desktops keep every view. */
export const MOBILE_SCREEN_QUERY = '(max-width: 767px)';

/** True when the browser window is phone-sized. Always false during SSR and the first paint. */
export function useMobileScreen(query: string = MOBILE_SCREEN_QUERY): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}
