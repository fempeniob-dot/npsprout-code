// Server-only loader for the bundled Smart ZIP reference data (ZIP centroids, county scores,
// national averages and state practice authority). Imported so the JSON ships with the build.
import type { SmartZipData, ZipRow, CountyRow, NationalAverages, PracticeAuthority } from './smart-zip';

let memo: Promise<SmartZipData> | null = null;

/** Parse the ~30k ZIP rows and 3.1k county scores once, then reuse across requests. */
export function loadSmartZipData(): Promise<SmartZipData> {
  if (!memo) {
    memo = Promise.all([
      import('@/data/gap-finder/smartzip/zips.json'),
      import('@/data/gap-finder/smartzip/counties.json'),
      import('@/data/gap-finder/smartzip/national.json'),
      import('@/data/gap-finder/smartzip/practice-authority.json'),
    ]).then(([z, c, n, p]) => ({
      zips: z.default as unknown as ZipRow[],
      counties: c.default as unknown as Record<string, CountyRow>,
      national: n.default as unknown as NationalAverages,
      practiceAuthority: p.default as unknown as PracticeAuthority,
    }));
    memo.catch(() => { memo = null; });
  }
  return memo;
}
