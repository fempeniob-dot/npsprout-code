// Server-only loader for the bundled Gap Finder snapshot (imported so it ships with the build).
import type { County, GapDataset, GapGeo, GapMeta } from './model';

let memo: Promise<GapDataset> | null = null;

export function loadGapDataset(): Promise<GapDataset> {
  if (!memo) {
    memo = Promise.all([
      import('@/data/gap-finder/counties.json'),
      import('@/data/gap-finder/meta.json'),
      import('@/data/gap-finder/geo.json'),
    ]).then(([c, m, g]) => ({
      counties: c.default as unknown as County[],
      meta: m.default as unknown as GapMeta,
      geo: g.default as unknown as GapGeo,
    }));
    memo.catch(() => { memo = null; });
  }
  return memo;
}
