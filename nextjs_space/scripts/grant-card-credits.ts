import { prisma } from '@/lib/db';

async function main() {
  const GRANT = 10;
  const users = await prisma.user.findMany({ select: { id: true, email: true, cardCredits: true } });
  console.log(`Granting ${GRANT} card credits to ${users.length} account(s).`);
  for (const u of users) {
    const balanceAfter = (u.cardCredits ?? 0) + GRANT;
    await prisma.$transaction([
      prisma.user.update({ where: { id: u.id }, data: { cardCredits: balanceAfter } }),
      prisma.creditTransaction.create({
        data: {
          userId: u.id,
          amount: GRANT,
          type: 'bonus',
          description: 'Card credits granted by admin',
          balanceAfter,
        },
      }),
    ]);
    console.log(`  ${u.email}: ${u.cardCredits ?? 0} -> ${balanceAfter}`);
  }
  console.log('Done.');
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
