// Shared by the browser capture tool and its authenticated server endpoint.
export const VISION_MAX_IMAGE_CHARS = 4_000_000;
export const VISION_MAX_REQUEST_BYTES = 4_100_000;
export const VISION_MAX_CALLS = 2;

import { allowedPage } from '@/lib/browser-vision/policy';
// Compatibility capture endpoint uses the same member-screen policy as the active runner.
export function visionPageAllowed(page: unknown): page is string {
  return typeof page === 'string' && allowedPage(page);
}

// AbortSignal.any is not available in every supported browser.
export function visionSignal(signals: AbortSignal[], timeoutMs = 60_000) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  for (const signal of signals) {
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  }
  const timeout = setTimeout(abort, timeoutMs);
  return { signal: controller.signal, dispose: () => {
    clearTimeout(timeout);
    for (const signal of signals) signal.removeEventListener('abort', abort);
  } };
}

export const VISION_EXCLUDED = '[data-sensitive], [data-agent-private], [data-concierge-widget], input, textarea, select, [contenteditable="true"], iframe, video, canvas';

export function redactVisionText(text: string) {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[phone]')
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[ssn]')
    .replace(/\b(?:\d[ -]?){13,19}\b/g, '[card]');
}
