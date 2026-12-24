'use client';

import type { ReactNode } from 'react';
import { Radio } from 'lucide-react';
import type { GapMeta } from '@/lib/gap-finder/model';
import { CARD } from './ui';

const H = ({ children }: { children: ReactNode }) => (
  <h3 className="mb-2 mt-5 text-sm font-semibold text-gray-900 first:mt-0">{children}</h3>
);
const P = ({ children }: { children: ReactNode }) => <p className="mb-2 text-[13.5px] leading-relaxed text-gray-600">{children}</p>;
const UL = ({ items }: { items: ReactNode[] }) => (
  <ul className="mb-2 space-y-1.5 text-[13.5px] leading-relaxed text-gray-600">
    {items.map((it, i) => (
      <li key={i} className="flex gap-2">
        <span aria-hidden className="mt-[9px] h-1 w-1 flex-shrink-0 rounded-full bg-gray-400" />
        <span>{it}</span>
      </li>
    ))}
  </ul>
);

export function GapMethod({ meta, onOpenLive }: { meta: GapMeta; onOpenLive: () => void }) {
  const w = meta.refW.map((x) => `${Math.round(x * 100)}%`);
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-3">
        <section className={`${CARD} p-6`}>
          <H>Supply</H>
          <P>
            <b className="text-gray-900">Prescribers</b> = PMHNPs (plus psych CNSs) and psychiatrists. <b className="text-gray-900">Therapists</b> = psychologists, LCSWs and
            counselors/MFTs. Each individual is counted once, at their practice-location ZIP, from the CMS NPI file ({meta.vintage}).
          </P>
          <P>
            <b className="text-gray-900">Catchment</b> = the county plus every bordering county and any county whose center is within 30 miles. Effective supply is the average
            of the in-county and catchment rates.
          </P>
          <H>Need</H>
          <P>
            Adults reporting 14+ poor mental-health days a month (CDC PLACES 2025, age-adjusted). Pennsylvania and Kentucky use the 2022 survey, because CDC has no 2023
            estimates for them.
          </P>
        </section>

        <section className={`${CARD} p-6`}>
          <H>Scores (0–100, percentile-based)</H>
          <UL
            items={[
              '70%: distressed adults per effective prescriber (or therapist)',
              '15%: catchment population (market size)',
              '15%: insured rate (ability to pay)',
            ]}
          />
          <H>Referral opportunity (PMHNP referral pool)</H>
          <P>
            This score finds places with many therapists and few prescribers. There, a new PMHNP would get medication-management referrals from LCSWs, psychologists and
            counselors. It combines {w[0]} therapists per prescriber, {w[1]} therapist density, {w[2]} low prescriber density, {w[3]} market size and {w[4]} insured rate.
            All densities are catchment-blended. The U.S. average is about {meta.nat.tpr} therapists per prescriber.
          </P>
          <H>Practice authority</H>
          <P>
            AANP categories, adjusted for an experienced PMHNP as of September 2026. This includes New Jersey’s March 2026 law, Wisconsin’s law effective 9/1/2026, and
            Oklahoma’s HB 2298, which does not cover Schedule II. Confirm with the state board.
          </P>
        </section>

        <section className={`${CARD} p-6`}>
          <H>Before you sign a lease</H>
          <UL
            items={[
              <>
                Provider counts are from {meta.vintage}, and PMHNP supply is growing fast. Re-check the{' '}
                <button type="button" onClick={onOpenLive} className="font-medium text-[#1c6d41] underline-offset-2 hover:underline">
                  live NPI feed
                </button>{' '}
                for your short-listed towns.
              </>,
              'Telehealth supply doesn’t show up here. A county can look underserved and still be well covered virtually.',
              'Hospital, prison and academic clinicians count as supply even if they don’t take outpatients.',
              'Distress estimates carry about ±2 points of uncertainty, so small gaps between counties aren’t meaningful.',
              'HRSA shortage-area status (which affects NHSC loan repayment eligibility) and Medicaid/commercial payer mix aren’t included.',
            ]}
          />
        </section>
      </div>

      <section className={`${CARD} flex flex-col gap-3 p-6 sm:flex-row sm:items-start`}>
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-violet-50 text-[#1c6d41]">
          <Radio className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-gray-900">How the live feed works</h3>
          <p className="mt-1 text-[13.5px] leading-relaxed text-gray-600">
            The map and scores are a fixed {meta.vintage} snapshot. The live feed queries the public CMS NPPES NPI Registry for the selected county’s town, keeps clinicians
            whose practice location is in that city and state, and sorts them by NPI enumeration date. It re-checks every 60 seconds while the page is open (paused when the
            browser tab is hidden) and flags anyone who appears between checks. Newly enumerated NPIs are a leading signal of new supply; they are not yet reflected in the
            scores.
          </p>
        </div>
      </section>
    </div>
  );
}
