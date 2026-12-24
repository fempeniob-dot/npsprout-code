'use client';

import { SessionProvider } from 'next-auth/react';
import { ThemeProvider } from '@/components/theme-provider';
import { ErrorCaptureProvider } from '@/components/error-capture-provider';
import { TrackerProvider } from '@/components/tracker-provider';
import { ActorProvider } from '@/components/actor-preview';
import { MemberLoginBanner } from '@/components/member-login-banner';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
        <ErrorCaptureProvider>
          <TrackerProvider>
            <ActorProvider>
              {children}
              <MemberLoginBanner />
            </ActorProvider>
          </TrackerProvider>
        </ErrorCaptureProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
