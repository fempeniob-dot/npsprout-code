export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { authOptions } from '@/lib/auth';
import { LandingPage } from '@/components/landing-page';
import { LandingPageV2 } from '@/components/landing-page-v2';
import { LandingPageA2 } from '@/components/landing-page-a2';
import { LandingPageRedesign } from '@/components/landing-page-redesign';
import { LandingVariantShell } from '@/components/landing-variant-shell';
import { domainSalesEnabled } from '@/lib/domains/config';
import { getLandingMode, resolveLandingVariant, LANDING_COOKIE, LANDING_PREVIEW_COOKIE, isLandingVariant } from '@/lib/landing-variant';

export default async function Home({ searchParams }: { searchParams?: Promise<{ v?: string }> }) {
  const session = await getServerSession(authOptions);
  if (session) {
    redirect('/dashboard');
  }

  const mode = await getLandingMode();
  const sp = await searchParams;
  const override = sp?.v ?? null;
  const cookieStore = await cookies();
  const preview = cookieStore.get(LANDING_PREVIEW_COOKIE)?.value ?? null;
  const { variant, pin } = resolveLandingVariant({
    mode,
    override,
    cookie: cookieStore.get(LANDING_COOKIE)?.value ?? null,
    preview,
  });
  // The floating A/B switch appears once someone previews via ?v= (or used the switch), never for regular visitors.
  const showSwitch = isLandingVariant(override) || isLandingVariant(preview);

  return (
    <LandingVariantShell variant={variant} mode={mode} pin={pin} showSwitch={showSwitch}>
      {variant === 'ownership' ? (
        <LandingPageV2 />
      ) : variant === 'original-enhanced' ? (
        <LandingPageA2 />
      ) : variant === 'original' ? (
        <LandingPage />
      ) : (
        <LandingPageRedesign showDomainLink={domainSalesEnabled()} />
      )}
    </LandingVariantShell>
  );
}
