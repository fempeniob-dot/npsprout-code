'use client';

import { useTracker } from '@/hooks/use-tracker';

// This component initializes the tracker (auto page view tracking)
// It should be placed inside SessionProvider in the root layout
export function TrackerProvider({ children }: { children: React.ReactNode }) {
  // Just calling useTracker initializes the page view auto-tracking
  useTracker();
  return <>{children}</>;
}
