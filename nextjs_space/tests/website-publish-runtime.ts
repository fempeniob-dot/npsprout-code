// Disposable browser/API fixture. Does not change existing member data or send email.
// Run with: yarn tsx --require dotenv/config tests/website-publish-runtime.ts
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { encode } from 'next-auth/jwt';
import { prisma } from '../lib/db';

async function main() {
  let userId: string | undefined;
  try {
    const unique = randomUUID();
    const user = await prisma.user.create({ data: {
      email: `publish-check-${unique}@example.invalid`, name: 'Publishing Verification', role: 'user', plan: 'free', onboardingStage: 'completed', autoGuides: false,
      practiceProfile: { create: { practiceName: 'Publishing Verification', specialties: ['Anxiety'], states: ['CA'], licenseStates: ['CA'], zipCode: '94103', bio: 'A temporary practice profile used only for website publishing verification.' } },
    } });
    userId = user.id;
    const tokenData = { id:user.id, sub:user.id, email:user.email, name:user.name, role:user.role, plan:user.plan, onboardingStage:'completed', signupSource:'direct' };
    const secret = process.env.NEXTAUTH_SECRET!;
    const token = await encode({ secret, token:tokenData, maxAge:1200 });
    const previewToken = await encode({ secret, token:{...tokenData, previewActor:'free_new_user'}, maxAge:1200 });
    const result = spawnSync('python3', ['tests/website-publish-browser.py'], {
      input:JSON.stringify({ token, previewToken, slug:`publish-check-${unique}` }), encoding:'utf8', timeout:240000,
    });
    process.stdout.write(result.stdout || '');
    process.stderr.write(result.stderr || '');
    if (result.status !== 0) throw new Error('Publishing browser regression did not pass.');
  } finally {
    if (userId) {
      await prisma.user.delete({ where:{id:userId} });
      console.log('Removed only the disposable publishing fixture. Existing accounts and provisioned email routing were unchanged.');
    }
    await prisma.$disconnect();
  }
}
main().catch(error => { console.error(error.message); process.exitCode=1; });
