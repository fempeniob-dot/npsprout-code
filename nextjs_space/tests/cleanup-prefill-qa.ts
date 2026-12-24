import { prisma } from '../lib/db';
const email = process.env.PREFILL_QA_EMAIL || '';
async function main() {
  if (!/^prefill-qa-[a-f0-9]+@example\.invalid$/.test(email)) throw new Error('QA-only cleanup requires its exact unique email.');
  const row = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (row) await prisma.user.delete({ where: { id: row.id } });
  console.log('Isolated prefill QA record cleaned up.');
}
main().finally(() => prisma.$disconnect());
