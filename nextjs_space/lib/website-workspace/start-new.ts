import 'server-only';
import { prisma } from '@/lib/db';

const SWITCH = 'website_start_new';
const LAST_RUN = 'website_archive_cleanup';
const category = 'Older websites';
const runLabel = (date: string) => 'Last complete cleanup: ' + date;

/** The cleanup job calls this only after it has cleared all expired copies and pending photos. */
export async function noteCleanupRun(): Promise<void> {
  const value = new Date().toISOString();
  await prisma.$transaction(async tx => {
    await tx.adminConfig.upsert({
      where: { key: SWITCH }, update: {},
      create: { key: SWITCH, category, value: false, label: 'Members can delete an older website and start a new one' },
    });
    // Admin configuration can edit value (and thereby updatedAt), but cannot edit the label.
    const run = { value, label: runLabel(value) };
    await tx.adminConfig.upsert({
      where: { key: LAST_RUN }, update: run, create: { key: LAST_RUN, category, ...run },
    });
  });
}

export async function mayStartNew(): Promise<boolean> {
  try {
    const rows = await prisma.adminConfig.findMany({
      where: { key: { in: [SWITCH, LAST_RUN] } }, select: { key: true, value: true, label: true },
    });
    if (rows.find(row => row.key === SWITCH)?.value !== true) return false;
    const run = rows.find(row => row.key === LAST_RUN);
    if (!run || typeof run.value !== 'string' || run.label !== runLabel(run.value)) return false;
    const time = Date.parse(run.value);
    if (!Number.isFinite(time) || new Date(time).toISOString() !== run.value) return false;
    const age = Date.now() - time;
    return age >= 0 && age < 3 * 86_400_000;
  } catch {
    return false;
  }
}
