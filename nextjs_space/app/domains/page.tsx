export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getDomainAccess } from '@/lib/domains/access';
import { DomainStartPanel } from '@/components/custom-domain-panel';

/** Public information is flag-gated; practice details require owner access. */
export default async function DomainsPage() {
  const access = await getDomainAccess();
  if (access.state === 'disabled') redirect('/');

  if (access.state === 'allowed') {
    return <main className="min-h-[60vh] bg-paper px-6 py-10" data-testid="domain-public-page">
      {access.site.hasLegacyDomain ? <div className="mx-auto max-w-xl text-forest">
        <h1 className="font-display text-2xl font-medium">Your domain</h1>
        <p className="mt-3 text-sm text-ink-muted">You already have a domain setup in progress or connected. Manage it from My Website.</p>
        <Link href="/my-website/settings" className="mt-6 inline-block rounded-full bg-primary px-5 py-2 text-sm text-white hover:bg-brand-700">Manage your domain</Link>
      </div> : <DomainStartPanel site={access.site} />}
    </main>;
  }

  return <main className="min-h-[60vh] bg-paper px-6 py-12" data-testid="domain-public-page">
    <div className="mx-auto max-w-2xl">
      <Link href={access.state === 'anonymous' ? '/' : '/dashboard'} className="text-sm text-ink-muted hover:text-forest">← NP Sprout</Link>
      <h1 className="mt-8 font-display text-3xl font-medium tracking-tight text-forest">Get a domain for your practice</h1>
      <p className="mt-3 text-lg text-ink-muted">An address of your own, with your practice website in one place.</p>
      <p className="mt-6 text-sm leading-relaxed text-ink-muted">Keep your free shared address, connect a domain you already own, or buy a new one when checkout becomes available. Your domain is registered in your name and stays yours. Your registrar handles billing and renewal; NP Sprout handles your website.</p>
      {access.state === 'anonymous' ? <>
        <p className="mt-6 text-sm text-forest">Create an account or sign in before purchasing. Domain setup is in a limited beta; creating an account does not automatically enable it.</p>
        <Link href="/?v=redesign&getstarted=1&intent=website&returnTo=%2Fdomains" className="mt-5 inline-block rounded-full bg-primary px-5 py-3 text-sm font-medium text-white hover:bg-brand-700" data-testid="domain-account-entry">Create an account or sign in</Link>
      </> : <div className="mt-6 rounded-[20px] bg-mist p-5 text-sm text-forest" data-testid="domain-restricted">Custom domain setup is rolling out gradually. Your account is not enabled yet. You can continue using your existing website address.</div>}
      <p className="mt-6 text-xs text-ink-muted">Purchasing and automatic connection are not enabled yet. No purchase or website publication happens on this page.</p>
    </div>
  </main>;
}
