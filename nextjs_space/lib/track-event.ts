/**
 * Lightweight standalone event tracker.
 * Import and call from any component — no hook required.
 * Events are fire-and-forget (non-blocking).
 */
export function trackEvent(
  category: string,
  action: string,
  metadata?: Record<string, unknown>
) {
  if (typeof window === 'undefined') return;
  try {
    const payload = {
      events: [
        {
          eventType: category,
          eventName: action,
          metadata: {
            ...metadata,
            url: window.location.pathname,
            timestamp: new Date().toISOString(),
          },
        },
      ],
    };
    // Use sendBeacon for reliability, fall back to fetch
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/events', blob);
    } else {
      fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // fail silently
  }
}
