/**
 * Coreference resolver (plan §3.3): union-find over LeadPoolEntry rows.
 *
 * Every identifying key of a row is claimed once in LeadIdentity. A new row whose keys
 * are already claimed is compared with the owning group; when the merge rule passes the
 * two groups share one root (LeadPoolEntry.canonicalId). Nothing is ever deleted: rows,
 * keys and facts all stay, the root just tells readers which rows describe one entity.
 * A clinician sharing a phone/domain with a practice at the same street gets worksAtId.
 */
import { prisma } from '@/lib/db';
import type { Prisma } from '@prisma/client';
import { sameStreet, streetKey } from '@/lib/enrichment/identity';
import { normalizePhone } from '@/lib/listings/nap';
import { factsFor, upsertFacts } from './facts';
import {
  asRecord, identityKeysFor, isPerson, keyId, namesCompatible, SHARED_PHONE_MIN, SOURCE_ID_KINDS, STRENGTH_SCORE, strList,
  type CorefRow, type IdentityKey,
} from './keys';
import { materializeGroups } from './materialize';

export const COREF_SELECT = {
  id: true, key: true, npi: true, placeId: true, name: true, address: true, city: true, state: true, zip: true, phone: true,
  website: true, emails: true, enrichment: true, sources: true, canonicalId: true, worksAtId: true, createdAt: true,
} satisfies Prisma.LeadPoolEntrySelect;

export interface CorefStats { rows: number; identities: number; factsCreated: number; factsUpdated: number; merges: number; worksAt: number; conflicts: number; filled: number }
export const emptyStats = (): CorefStats => ({ rows: 0, identities: 0, factsCreated: 0, factsUpdated: 0, merges: 0, worksAt: 0, conflicts: 0, filled: 0 });
export function addStats(a: CorefStats, b: CorefStats): CorefStats {
  return Object.fromEntries(Object.keys(a).map((k) => [k, a[k as keyof CorefStats] + b[k as keyof CorefStats]])) as unknown as CorefStats;
}

const BATCH = 100;
const zip5 = (z: string) => (z || '').replace(/\D/g, '').slice(0, 5);

/** Phones already seen on many pool rows (plus within this batch) → switchboards. */
async function sharedPhonesFor(rows: CorefRow[]): Promise<Set<string>> {
  const local = new Map<string, number>();
  for (const r of rows) {
    const all = [r.phone, ...strList(asRecord(r.enrichment).altPhones)].map((p) => normalizePhone(p)).filter((p): p is string => Boolean(p));
    for (const p of new Set(all)) local.set(p, (local.get(p) ?? 0) + 1);
  }
  if (!local.size) return new Set();
  const counts = await prisma.leadFact.groupBy({ by: ['value'], where: { field: 'phone', value: { in: [...local.keys()] } }, _count: { _all: true } });
  const db = new Map(counts.map((c) => [c.value, c._count._all]));
  return new Set([...local.keys()].filter((p) => Math.max(db.get(p) ?? 0, local.get(p) ?? 0) >= SHARED_PHONE_MIN));
}

/** Resolve + record one batch of pool rows (already persisted). */
async function resolveBatch(batch: CorefRow[]): Promise<CorefStats> {
  const stats = emptyStats();
  if (!batch.length) return stats;
  stats.rows = batch.length;
  const shared = await sharedPhonesFor(batch);
  const keysOf = new Map(batch.map((r) => [r.id, identityKeysFor(r, shared)]));

  // Who already owns these keys?
  const byKind = new Map<string, Set<string>>();
  for (const ks of keysOf.values()) for (const k of ks) byKind.set(k.kind, (byKind.get(k.kind) ?? new Set()).add(k.value));
  const owned = byKind.size
    ? await prisma.leadIdentity.findMany({ where: { OR: [...byKind].map(([kind, vals]) => ({ kind, value: { in: [...vals] } })) }, select: { kind: true, value: true, entityId: true } })
    : [];
  const keyOwner = new Map(owned.map((o) => [keyId(o), o.entityId]));

  // Load every group touched (owners + batch rows), following canonical pointers to the root.
  const rowsById = new Map<string, CorefRow>(batch.map((r) => [r.id, r]));
  let pending = [...new Set([...owned.map((o) => o.entityId), ...batch.map((r) => r.canonicalId)].filter((id): id is string => Boolean(id) && !rowsById.has(id as string)))];
  for (let hop = 0; hop < 3 && pending.length; hop++) {
    const got = await prisma.leadPoolEntry.findMany({ where: { id: { in: pending } }, select: COREF_SELECT });
    got.forEach((r) => rowsById.set(r.id, r));
    pending = [...new Set(got.map((r) => r.canonicalId).filter((id): id is string => Boolean(id) && !rowsById.has(id as string)))];
  }
  const rootOfStored = (id: string) => {
    let cur = id;
    for (let i = 0; i < 4; i++) {
      const next = rowsById.get(cur)?.canonicalId;
      if (!next || next === cur || !rowsById.has(next)) break;
      cur = next;
    }
    return cur;
  };
  const roots = [...new Set([...rowsById.keys()].map(rootOfStored))];
  const extra = await prisma.leadPoolEntry.findMany({ where: { canonicalId: { in: roots }, id: { notIn: [...rowsById.keys()] } }, select: COREF_SELECT });
  extra.forEach((r) => rowsById.set(r.id, r));

  const rootOf = new Map<string, string>();
  const members = new Map<string, Set<string>>();
  for (const id of rowsById.keys()) {
    const root = rootOfStored(id);
    rootOf.set(id, root);
    members.set(root, (members.get(root) ?? new Set()).add(id));
  }
  const find = (id: string) => rootOf.get(id) ?? id;
  const groupRows = (root: string) => [...(members.get(root) ?? [root])].map((id) => rowsById.get(id)).filter((r): r is CorefRow => Boolean(r));
  const touched = new Set<string>();

  const better = (a: CorefRow, b: CorefRow) => {
    const rank = (r: CorefRow) => (isPerson(r) ? 0 : 4) + (r.placeId ? 2 : 0) + (r.npi ? 1 : 0);
    return rank(a) !== rank(b) ? rank(a) > rank(b) : a.createdAt <= b.createdAt;
  };
  const union = (a: string, b: string) => {
    const keep = better(rowsById.get(a) as CorefRow, rowsById.get(b) as CorefRow) ? a : b;
    const drop = keep === a ? b : a;
    const keepSet = members.get(keep) ?? new Set([keep]);
    for (const id of members.get(drop) ?? [drop]) { rootOf.set(id, keep); keepSet.add(id); }
    members.set(keep, keepSet);
    members.delete(drop);
    touched.add(keep);
  };

  const decide = (e: CorefRow, eRoot: string, r: string, sharedKeys: IdentityKey[]): 'merge' | 'link' | 'none' => {
    const gE = groupRows(eRoot);
    const gR = groupRows(r);
    const nE = new Set(gE.map((x) => x.npi).filter(Boolean));
    const nR = new Set(gR.map((x) => x.npi).filter(Boolean));
    const npiConflict = nE.size > 0 && nR.size > 0 && ![...nE].some((n) => nR.has(n));
    // Two different Google listings are two different locations (chain branches share a
    // domain, inboxes and often a central phone) — never the same entity.
    const pE = new Set(gE.map((x) => x.placeId).filter(Boolean));
    const pR = new Set(gR.map((x) => x.placeId).filter(Boolean));
    const placeConflict = pE.size > 0 && pR.size > 0 && ![...pE].some((p) => pR.has(p));
    // Without a shared source id, both sides must sit in the same ZIP (when both have one).
    const zE = new Set(gE.map((x) => zip5(x.zip)).filter(Boolean));
    const zR = new Set(gR.map((x) => zip5(x.zip)).filter(Boolean));
    const sameArea = !zE.size || !zR.size || [...zE].some((z) => zR.has(z));
    const compatible = gE.some((a) => gR.some((b) => namesCompatible({ name: a.name, person: isPerson(a) }, { name: b.name, person: isPerson(b) })));
    if (!npiConflict && !placeConflict) {
      if (sharedKeys.some((k) => SOURCE_ID_KINDS.has(k.kind))) return 'merge';
      if (!sameArea) return 'none';
      const score = sharedKeys.reduce((s, k) => s + STRENGTH_SCORE[k.strength], 0) + (compatible ? STRENGTH_SCORE.weak : 0);
      const strong = sharedKeys.filter((k) => k.strength === 'strong').length;
      const medium = sharedKeys.filter((k) => k.strength === 'medium').length;
      if (compatible && score >= 50 && (strong >= 1 || medium >= 2)) return 'merge';
    }
    // Clinician → practice link: shared phone or own-site domain AND the same street + ZIP.
    if (isPerson(e) && sharedKeys.some((k) => k.kind === 'phone' || k.kind === 'domain')) {
      const ek = streetKey(e.address);
      if (gR.some((x) => !isPerson(x) && zip5(x.zip) === zip5(e.zip) && sameStreet(ek, streetKey(x.address)))) return 'link';
    }
    return 'none';
  };

  const newIdentities: Prisma.LeadIdentityCreateManyInput[] = [];
  const worksAt = new Map<string, string>();
  const conflicts = new Map<string, string[]>();
  for (const e of batch) {
    const keys = keysOf.get(e.id) ?? [];
    const eRoot = find(e.id);
    const cands = new Map<string, IdentityKey[]>();
    for (const k of keys) {
      const owner = keyOwner.get(keyId(k));
      if (!owner) continue;
      const r = find(owner);
      if (r !== eRoot) cands.set(r, [...(cands.get(r) ?? []), k]);
    }
    const merges: string[] = [];
    const links: string[] = [];
    for (const [r, sk] of cands) {
      const d = decide(e, eRoot, r, sk);
      if (d === 'merge') merges.push(r);
      else if (d === 'link') links.push(r);
    }
    if (merges.length === 1) { union(eRoot, merges[0]); stats.merges++; }
    else if (merges.length > 1) { conflicts.set(e.id, merges.slice(0, 5)); stats.conflicts++; }
    if (merges.length !== 1 && links.length === 1 && !e.worksAtId) { worksAt.set(e.id, links[0]); stats.worksAt++; }
    touched.add(find(e.id));
    for (const k of keys) {
      if (keyOwner.has(keyId(k))) continue;
      keyOwner.set(keyId(k), e.id);
      newIdentities.push({ entityId: e.id, kind: k.kind, value: k.value, strength: k.strength, source: e.key.split(':')[0] });
    }
  }

  // Persist: identities, root pointers, practice links, conflicts, facts, then fill blanks.
  for (let i = 0; i < newIdentities.length; i += 500) {
    stats.identities += (await prisma.leadIdentity.createMany({ data: newIdentities.slice(i, i + 500), skipDuplicates: true })).count;
  }
  const reroot = new Map<string | null, string[]>();
  for (const [id, row] of rowsById) {
    const root = find(id);
    const desired = root === id ? null : root;
    if (desired !== row.canonicalId) reroot.set(desired, [...(reroot.get(desired) ?? []), id]);
  }
  for (const [canonicalId, ids] of reroot) {
    await prisma.leadPoolEntry.updateMany({ where: { id: { in: ids } }, data: { canonicalId } });
    ids.forEach((id) => { const r = rowsById.get(id); if (r) r.canonicalId = canonicalId; });
  }
  for (const [id, target] of worksAt) {
    await prisma.leadPoolEntry.updateMany({ where: { id, worksAtId: null }, data: { worksAtId: target } });
  }
  for (const [id, ids] of conflicts) {
    const patch = JSON.stringify({ corefConflicts: ids });
    await prisma.$executeRaw`UPDATE "LeadPoolEntry" SET enrichment = COALESCE(enrichment, '{}'::jsonb) || ${patch}::jsonb WHERE id = ${id}`;
  }
  const f = await upsertFacts(batch.map((r) => ({ entityId: r.id, facts: factsFor(r, shared) })));
  stats.factsCreated = f.created;
  stats.factsUpdated = f.updated;
  const groups = new Map([...touched].map((root) => [root, groupRows(root)]));
  stats.filled = await materializeGroups(groups);
  return stats;
}

/** Resolve + record pool rows (any number; processed in sequential batches). */
export async function recordCorefRows(rows: CorefRow[]): Promise<CorefStats> {
  let total = emptyStats();
  for (let i = 0; i < rows.length; i += BATCH) total = addStats(total, await resolveBatch(rows.slice(i, i + BATCH)));
  return total;
}

/** Resolve pool rows by key. onlyMissing: skip rows that already have facts recorded. */
export async function recordCorefForKeys(keys: string[], opts: { onlyMissing?: boolean } = {}): Promise<CorefStats> {
  const uniq = [...new Set(keys.filter(Boolean))];
  if (!uniq.length) return emptyStats();
  let rows = await prisma.leadPoolEntry.findMany({ where: { key: { in: uniq } }, select: COREF_SELECT });
  if (opts.onlyMissing && rows.length) {
    const have = await prisma.leadFact.findMany({ where: { entityId: { in: rows.map((r) => r.id) } }, distinct: ['entityId'], select: { entityId: true } });
    const done = new Set(have.map((h) => h.entityId));
    rows = rows.filter((r) => !done.has(r.id));
  }
  return recordCorefRows(rows);
}

// One background job at a time per server process: keeps DB load to one connection and
// stops two searches from resolving the same rows concurrently.
let chain: Promise<unknown> = Promise.resolve();

/** Fire-and-forget coreference for rows just written to the pool (never blocks the caller). */
export function recordCorefInBackground(keys: string[], opts: { onlyMissing?: boolean } = {}): void {
  if (!keys.length) return;
  chain = chain
    .then(() => recordCorefForKeys(keys, opts))
    .catch((e) => console.error('[coref] background resolve failed', e instanceof Error ? e.message : e));
}
