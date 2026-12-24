import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { Headset } from 'lucide-react';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';
import { TEAM_ROLE, TEAM_ROLE_DISABLED, teamName } from '@/lib/listings/auto-assign';
import { cookies } from 'next/headers';
import { FulfillmentSignOut } from '@/components/fulfillment/sign-out-button';
import { SwitchBackToAdmin } from '@/components/fulfillment/switch-back-button';
import { WorkspaceSwitch } from '@/components/fulfillment/workspace-switch';
import { TEAM_RETURN_COOKIE, readSwitchToken } from '@/lib/team-switch';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Support Inbox', robots: { index: false, follow: false } };

/** Support workspace for reps with the support switch on (and admins). */
export default async function SupportLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect('/');
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { name: true, firstName: true, lastName: true, email: true, role: true, supportAgent: true } });
  if (!user) redirect('/');
  // Admin-level access to the staff support workspace requires the internal allowlist.
  // Support reps (TEAM_ROLE + supportAgent) keep their own access independently.
  const isAdmin = user.role === 'admin' && isInternalEmail(user.email);
  if (!isAdmin && user.role !== TEAM_ROLE && user.role !== TEAM_ROLE_DISABLED) redirect('/dashboard');
  const disabled = user.role === TEAM_ROLE_DISABLED;
  const allowed = isAdmin || (user.role === TEAM_ROLE && user.supportAgent);
  const switchedFromAdmin = !isAdmin && readSwitchToken((await cookies()).get(TEAM_RETURN_COOKIE)?.value, 'return')?.rep === session.user.id;

  return (
    <div className="min-h-screen bg-[#f6f3ee]">
      <header className="sticky top-0 z-30 border-b border-[#181e25]/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#23864f] text-white"><Headset className="h-5 w-5" /></span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[#181e25]">Support Inbox</div>
              <div className="truncate text-xs text-[#181e25]/60">{teamName(user)}{isAdmin ? ' · admin' : ''}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!disabled && <WorkspaceSwitch current="support" />}
            {switchedFromAdmin && <SwitchBackToAdmin />}
            {isAdmin && <Link href="/admin/support" className="hidden rounded-md px-3 py-1.5 text-xs font-medium text-[#1c6d41] hover:bg-[#23864f]/10 sm:inline-flex">Back to Admin Hub</Link>}
            <FulfillmentSignOut />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {disabled ? (
          <div className="mx-auto max-w-md rounded-xl bg-white p-6 text-center shadow-sm">
            <h1 className="text-lg font-semibold text-[#181e25]">Your access is switched off</h1>
            <p className="mt-2 text-sm text-[#181e25]/70">Your admin has paused your team login. If you think this is a mistake, please contact them.</p>
          </div>
        ) : !allowed ? (
          <div className="mx-auto max-w-md rounded-xl bg-white p-6 text-center shadow-sm">
            <h1 className="text-lg font-semibold text-[#181e25]">Support is not switched on for you</h1>
            <p className="mt-2 text-sm text-[#181e25]/70">Ask your admin to switch on Support for your account (Admin Hub → Support → Settings). Your listings tasks are still in the Listings workspace.</p>
            <Link href="/fulfillment" className="mt-4 inline-flex rounded-md bg-[#23864f] px-4 py-2 text-sm font-medium text-white hover:bg-[#1c6d41]">Go to Listings</Link>
          </div>
        ) : children}
      </main>
    </div>
  );
}
