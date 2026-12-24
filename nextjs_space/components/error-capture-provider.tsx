'use client';

import React, { Component, ErrorInfo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw } from 'lucide-react';

// ============================================
// ERROR BOUNDARY (catches render errors)
// ============================================

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundaryInner extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log to our error tracking API
    logError('js_error', error.message, error.stack, errorInfo.componentStack || undefined);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-[300px] p-8">
          <div className="text-center max-w-md">
            <div className="w-12 h-12 mx-auto rounded-full bg-red-50 flex items-center justify-center mb-4">
              <AlertTriangle className="h-6 w-6 text-red-500" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">Something went wrong</h3>
            <p className="text-sm text-gray-500 mb-4">
              An unexpected error occurred. This has been automatically reported.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Reload Page
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// ============================================
// API ERROR INTERCEPTOR + GLOBAL ERROR HANDLER
// ============================================

function GlobalErrorListeners() {
  useEffect(() => {
    // Catch unhandled promise rejections
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const message = event.reason?.message || String(event.reason) || 'Unhandled promise rejection';
      const stack = event.reason?.stack;
      logError('js_error', message, stack);
    };

    // Catch global errors
    const handleError = (event: ErrorEvent) => {
      // Skip hydration errors and known benign errors
      if (event.message?.includes('Hydration') || event.message?.includes('hydrat')) return;
      if (event.message?.includes('ResizeObserver')) return;
      logError('js_error', event.message, event.error?.stack, undefined, {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    };

    // Intercept fetch to catch API errors
    const fetchUrl = (input: unknown) => {
      if (typeof input === 'string') return input;
      if (input instanceof URL) return input.pathname + input.search;
      if (input && typeof input === 'object' && typeof (input as Request).url === 'string') return (input as Request).url;
      return 'unknown';
    };
    const originalFetch = window.fetch;
    window.fetch = async function (...args) {
      const startTime = Date.now();
      try {
        const response = await originalFetch.apply(this, args);
        const duration = Date.now() - startTime;

        // Log slow requests (> 5s)
        if (duration > 5000) {
          const url = fetchUrl(args[0]);
          // Don't log tracking endpoints
          if (!url.includes('/api/events') && !url.includes('/api/errors')) {
            logError('slow_page', `Slow API call: ${url} (${duration}ms)`, undefined, undefined, {
              url, duration, status: response.status,
            });
          }
        }

        // Log API errors (4xx/5xx) — skip tracking endpoints
        if (response.status >= 400) {
          const url = fetchUrl(args[0]);
          if (!url.includes('/api/events') && !url.includes('/api/errors') && !url.includes('/api/health')) {
            logError('api_error', `API ${response.status}: ${url}`, undefined, undefined, {
              url, status: response.status, duration,
            });
          }
        }

        return response;
      } catch (error: any) {
        const url = fetchUrl(args[0]);
        if (!url.includes('/api/events') && !url.includes('/api/errors')) {
          logError('api_error', `Fetch failed: ${url} — ${error?.message || 'Network error'}`, error?.stack, undefined, {
            url, errorMessage: error?.message,
          });
        }
        throw error;
      }
    };

    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    window.addEventListener('error', handleError);

    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      window.removeEventListener('error', handleError);
      window.fetch = originalFetch;
    };
  }, []);

  return null;
}

// ============================================
// ERROR LOGGING UTILITY
// ============================================

const errorQueue: Array<{ errorType: string; message: string; stack?: string; page?: string; metadata?: any; severity?: string }> = [];
let errorFlushTimer: ReturnType<typeof setTimeout> | null = null;

function logError(errorType: string, message: string, stack?: string, componentStack?: string, extra?: Record<string, any>) {
  if (typeof window === 'undefined') return;

  errorQueue.push({
    errorType,
    message: message.substring(0, 2000),
    stack: (stack || componentStack || '').substring(0, 5000) || undefined,
    page: window.location.pathname,
    metadata: extra,
    severity: errorType === 'slow_page' ? 'warning' : 'error',
  });

  // Debounce: send after 2 seconds of no new errors
  if (errorFlushTimer) clearTimeout(errorFlushTimer);
  errorFlushTimer = setTimeout(flushErrors, 2000);
}

async function flushErrors() {
  if (errorQueue.length === 0) return;
  const batch = errorQueue.splice(0, 10);
  for (const err of batch) {
    try {
      await fetch('/api/errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(err),
        keepalive: true,
      });
    } catch {
      // fail silently
    }
  }
}

// ============================================
// COMBINED PROVIDER
// ============================================

export function ErrorCaptureProvider({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundaryInner>
      <GlobalErrorListeners />
      {children}
    </ErrorBoundaryInner>
  );
}
