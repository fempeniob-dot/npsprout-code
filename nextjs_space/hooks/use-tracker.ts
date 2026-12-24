'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';

interface TrackEvent {
  eventType: string;
  eventName: string;
  metadata?: Record<string, any>;
  page?: string;
  duration?: number;
}

// Generate a session ID that persists for the browser tab
function getSessionId(): string {
  if (typeof window === 'undefined') return '';
  let sid = sessionStorage.getItem('_tracker_sid');
  if (!sid) {
    sid = `s_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    sessionStorage.setItem('_tracker_sid', sid);
  }
  return sid;
}

const EVENT_QUEUE: (TrackEvent & { sessionId: string })[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let isFlushing = false;

async function flushEvents() {
  if (isFlushing || EVENT_QUEUE.length === 0) return;
  isFlushing = true;
  const batch = EVENT_QUEUE.splice(0, 50);
  try {
    await fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events: batch }),
      keepalive: true, // ensures delivery on page unload
    });
  } catch {
    // If failed, don't re-queue — avoid infinite loops
  }
  isFlushing = false;
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushEvents();
  }, 10000); // flush every 10 seconds
}

export function useTracker() {
  const { data: session } = useSession() || {};
  const pathname = usePathname();
  const pageEntryTime = useRef<number>(0);
  const lastPath = useRef<string>('');

  const track = useCallback((eventType: string, eventName: string, metadata?: Record<string, any>) => {
    if (typeof window === 'undefined') return;
    const sessionId = getSessionId();
    EVENT_QUEUE.push({
      eventType,
      eventName,
      metadata: metadata ? JSON.stringify(metadata) as any : undefined,
      page: window.location.pathname,
      sessionId,
    });
    scheduleFlush();
  }, []);

  // Auto-track page views with duration
  useEffect(() => {
    if (!pathname || typeof window === 'undefined') return;

    // Track duration of previous page
    if (lastPath.current && lastPath.current !== pathname) {
      const duration = Date.now() - pageEntryTime.current;
      const sessionId = getSessionId();
      EVENT_QUEUE.push({
        eventType: 'page_view',
        eventName: 'page_exit',
        page: lastPath.current,
        sessionId,
        duration,
      });
    }

    // Track new page entry
    pageEntryTime.current = Date.now();
    lastPath.current = pathname;
    const sessionId = getSessionId();
    EVENT_QUEUE.push({
      eventType: 'page_view',
      eventName: 'page_enter',
      page: pathname,
      sessionId,
    });
    scheduleFlush();
  }, [pathname]);

  // Flush on page unload
  useEffect(() => {
    const handleUnload = () => {
      if (EVENT_QUEUE.length > 0) {
        const batch = EVENT_QUEUE.splice(0, 50);
        try {
          navigator.sendBeacon('/api/events', JSON.stringify({ events: batch }));
        } catch {
          // sendBeacon might not work in all contexts
        }
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  return { track };
}

// Standalone track function for non-hook contexts (API routes, etc.)
export function trackEvent(eventType: string, eventName: string, metadata?: Record<string, any>) {
  if (typeof window === 'undefined') return;
  const sessionId = getSessionId();
  EVENT_QUEUE.push({
    eventType,
    eventName,
    metadata: metadata ? JSON.stringify(metadata) as any : undefined,
    page: window.location.pathname,
    sessionId,
  });
  scheduleFlush();
}
