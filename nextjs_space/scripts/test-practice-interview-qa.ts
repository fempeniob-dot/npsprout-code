// Practice Interview QA — pure engine checks + one disposable database member
// that is deleted at the end. The LLM is mocked.
// Run: cd nextjs_space && yarn tsx --require dotenv/config scripts/test-practice-interview-qa.ts

import assert from 'node:assert/strict';
import { prisma } from '../lib/db';
import { practiceAssetsView, savePracticeAnswers } from '../lib/practice-profile/service';
import { practiceInformationChecks } from '../lib/journey';
import { answerToBody, buildStatus } from '../lib/practice-interview/engine';
import { INTERVIEW_FIELDS, EXTRACTABLE_KEYS } from '../lib/practice-interview/field-registry';
import { extractAnswers, generateDrafts, generationFacts, lintDraft, type LlmCall } from '../lib/practice-interview/ai';

let passed = 0;
function ok(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve().then(fn).then(() => { passed += 1; console.log(`  ✓ ${name}`); });
}

async function main() {
  console.log('Practice Interview QA');

  await ok('registry: sensitive keys and payers are never extractable', () => {
    for (const k of ['npi', 'licenseNumber', 'insurances', 'authorized', 'address', 'officeHours']) assert.ok(!EXTRACTABLE_KEYS.includes(k), k);
    assert.ok(EXTRACTABLE_KEYS.includes('specialties'));
  });

  await ok('answerToBody: address needs state+city+5-digit ZIP; states uppercase; consent only true', () => {
    assert.equal(answerToBody('address', { state: 'tx', city: 'Austin', zipCode: '787' }).ok, false);
    const a = answerToBody('address', { state: 'tx', city: 'Austin', zipCode: '78701' });
    assert.ok(a.ok && a.body.state === 'TX');
    const s = answerToBody('licensedStates', 'tx, ca');
    assert.ok(s.ok && JSON.stringify(s.body.licensedStates) === '["TX","CA"]');
    assert.equal(answerToBody('authorized', false).ok, false);
    assert.equal(answerToBody('yearsExperience', '200').ok, false);
  });

  await ok('lint: drafts cannot add prices, numbers or credentials', () => {
    const facts = { practiceName: 'Riverside Wellness', specialties: ['Anxiety'], yearsExperience: '8' };
    assert.equal(lintDraft('Riverside Wellness offers calm, steady care for anxiety.', facts).ok, true);
    assert.equal(lintDraft('Sessions are $150.', facts).ok, false);
    assert.equal(lintDraft('Over 20 years of experience.', facts).ok, false);
    assert.equal(lintDraft('With 8 years of experience.', facts).ok, true);
    assert.equal(lintDraft('Led by a PMHNP-BC.', facts).ok, false);
  });

  const fakeUser = { id: 'qa', email: 'qa@example.com', name: 'QA' };
  const emptyView = practiceAssetsView(fakeUser, null, null);

  await ok('generate: mocked LLM, bad draft set aside, facts exclude sensitive values', async () => {
    const facts = generationFacts(emptyView, 'bio');
    assert.ok(!('npi' in facts) && !('zipCode' in facts) && !('streetAddress' in facts) && !('fees' in facts));
    const llm: LlmCall = async () => ({ data: { drafts: [
      { style: 'warm', content: 'Welcome to Riverside Wellness, where anxiety care feels human.' },
      { style: 'clinical', content: 'Riverside Wellness provides $200 evaluations.' },
      { style: 'concise', content: 'Riverside Wellness. Anxiety care.' },
    ] } as any });
    const out = await generateDrafts('bio', { practiceName: 'Riverside Wellness', specialties: ['Anxiety'] }, llm);
    assert.equal(out.drafts.length, 2);
    assert.equal(out.rejected, 1);
  });

  await ok('extract: proposals are registry-constrained and never save', async () => {
    const llm: LlmCall = async () => ({ data: { proposals: [
      { key: 'specialties', value: ['Anxiety', 'ADHD'] },
      { key: 'npi', value: '1234567890' },
      { key: 'acceptingNewPatients', value: true },
      { key: 'bogus', value: 'x' },
    ] } as any });
    const out = await extractAnswers('I treat anxiety and ADHD and I am taking new patients', 'specialties', emptyView, llm);
    assert.deepEqual(out.proposals.map(p => p.key).sort(), ['acceptingNewPatients', 'specialties']);
  });

  // ---- Database: one disposable member (the shared service uses the app's
  // connection, so a wrapping transaction cannot see it); only this fixture is
  // deleted afterwards, in a finally block.
  const stamp = Date.now();
  const user = await prisma.user.create({ data: { email: `qa-interview-${stamp}@example.invalid`, name: 'QA Interview', firstName: 'QA' }, select: { id: true, email: true, name: true } });
  try {
    await ok('db: interview answers save through the shared service and never re-ask', async () => {
      const r1 = await savePracticeAnswers(user, { practiceName: 'QA Practice', specialties: ['Anxiety'] }, { source: 'interview' });
      assert.ok(r1.ok, JSON.stringify(r1));
      const profile = await prisma.practiceProfile.findUnique({ where: { userId: user.id } });
      assert.equal(profile?.practiceName, 'QA Practice');
      const view = practiceAssetsView(user, profile, null);
      const status = buildStatus(view, null, practiceInformationChecks(profile));
      const nameField = status.fields.find(f => f.key === 'practiceName')!;
      assert.equal(nameField.hasValue, true);
      assert.notEqual(status.current?.key, 'practiceName', 'saved facts are shown for confirmation, not re-asked');
    });

    await ok('db: skipped is not absent — a skipped optional field stays unanswered but moves on', async () => {
      const profile = await prisma.practiceProfile.findUnique({ where: { userId: user.id } });
      const view = practiceAssetsView(user, profile, null);
      const state = { answeredKeys: ['practiceName', 'specialties'], skippedKeys: ['practiceType'], dismissedAt: null, completedAt: null, lastMessageAt: null } as any;
      const status = buildStatus(view, state, practiceInformationChecks(profile));
      const pt = status.fields.find(f => f.key === 'practiceType')!;
      assert.equal(pt.skipped, true);
      assert.equal(pt.hasValue, false);
      assert.notEqual(status.current?.key, 'practiceType');
      assert.equal(status.completed, false);
    });
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }

  console.log(`\n${passed} checks passed; disposable QA member removed.`);
  console.log(`Registry fields: ${INTERVIEW_FIELDS.length}`);
}

main().then(() => prisma.$disconnect()).catch(async (e) => { console.error('QA FAILED:', e); await prisma.$disconnect(); process.exit(1); });
