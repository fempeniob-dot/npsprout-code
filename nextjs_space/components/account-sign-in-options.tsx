'use client';

import Link from 'next/link';
import { GoogleSignInButton } from './google-sign-in-button';

export function AccountSignInOptions({ mode = 'signin', className = '' }: { mode?: 'signup' | 'signin'; className?: string }) {
  return <div className={className}>
    <div className="space-y-2">
      <GoogleSignInButton mode={mode} compact />
      <GoogleSignInButton mode={mode} provider="apple" compact />
      <GoogleSignInButton mode={mode} provider="microsoft-entra-id" compact />
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
      <Link className="font-medium text-blue-800 underline underline-offset-4" href="/auth/email?method=link">Email me a magic link</Link>
      <Link className="font-medium text-blue-800 underline underline-offset-4" href="/auth/email?method=code">Use an email code</Link>
    </div>
    <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wide text-gray-600">
      <span className="h-px flex-1 bg-gray-200" />or use email and password<span className="h-px flex-1 bg-gray-200" />
    </div>
  </div>;
}
