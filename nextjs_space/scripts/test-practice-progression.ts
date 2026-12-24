// Isolated regression fixtures, not platform signups. No customer rows are edited.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { encode } from 'next-auth/jwt';
import { prisma } from '../lib/db';
import { makePracticeDraft, practiceChanges, restorePracticeDraft } from '../lib/practice-form-draft';
import { prefillOnboarding } from '../lib/practice-answer-options';
import { insuranceAnswered } from '../lib/insurance-options';
import { buildPracticeFacts } from '../lib/site/facts';
import { loadMasterProfile } from '../lib/listings/server';

async function main() {
  const baseline = { bio: 'Saved', specialties: ['Anxiety'], phone: 'old', accountEmail: 'readonly' };
  const edited = { ...baseline, bio: '', specialties: ['Anxiety', 'ADHD'], accountEmail: 'ignore' };
  const draft = makePracticeDraft(edited, baseline);
  assert.deepEqual(restorePracticeDraft(baseline, draft), { ...edited, accountEmail: 'readonly' });
  assert.equal(restorePracticeDraft({ ...baseline, bio: 'Newer server edit' }, draft).bio, 'Newer server edit');
  assert.deepEqual(practiceChanges(edited, baseline), { bio: '', specialties: ['Anxiety', 'ADHD'] });
  console.log('PASS: changed-only payloads; intentional clearing; newer server edits win; read-only fields excluded.');
  const user = await prisma.user.create({ data: {
    email: `onboarding-regression-${randomUUID()}@example.invalid`, name: 'Onboarding QA',
    plan: 'free', role: 'user', onboardingStage: 'completed', signupSource: 'direct',
  } });
  try {
    const token = await encode({ secret: process.env.NEXTAUTH_SECRET!, token: { id: user.id, email: user.email, name: user.name, role: 'user', plan: 'free', onboardingStage: 'completed', signupSource: 'direct' }, maxAge: 1800 });
    async function req(path: string, body?: object, authenticated = true) {
      const response = await fetch(`http://localhost:3000${path}`, {
        method: body ? 'PUT' : 'GET',
        headers: { 'Content-Type': 'application/json', ...(authenticated ? { cookie: `next-auth.session-token=${token}; __Secure-next-auth.session-token=${token}` } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        redirect: 'manual',
      });
      const data = response.headers.get('content-type')?.includes('application/json') ? await response.json() : {};
      return { status: response.status, data };
    }
    assert.ok([401, 307].includes((await req('/api/practice-assets', undefined, false)).status));
    assert.ok([401, 307].includes((await req('/api/practice-assets', {}, false)).status));
    assert.equal((await req('/api/feature-access')).data.journey.stage, 1);
    const onboarding = { practiceName: 'QA Practice', practiceType: 'solo', states: ['FL'], serviceCities: ['Tampa'], zipCode: '33602', specialties: ['Anxiety'], ageGroups: ['Adults (18–64)'], populations: ['Veterans'], insurances: ['Self-pay only'], deliveryModes: ['Telehealth'], source: 'onboarding' };
    assert.equal((await req('/api/profile', onboarding)).status, 200);
    const saved = (await req('/api/practice-assets')).data;
    assert.equal(saved.practiceName, onboarding.practiceName);
    assert.deepEqual(saved.specialties, onboarding.specialties);
    assert.equal((await req('/api/feature-access')).data.journey.stage, 1);
    for (let i = 1; i <= 3; i++) {
      const bio = `QA practice biography revision ${i}.`;
      const result = await req('/api/practice-assets', { bio, authorized: true, welcomeSeen: true });
      assert.equal(result.status, 200);
      assert.equal(result.data.informationComplete, true);
      const readBack = (await req('/api/practice-assets')).data;
      assert.equal(readBack.bio, bio);
      assert.equal(readBack.practiceName, onboarding.practiceName);
      assert.deepEqual(readBack.specialties, onboarding.specialties);
      assert.equal(readBack.authorized, true);
      assert.equal((await req('/api/feature-access')).data.journey.stage, 2);
      console.log(`PASS: real free-member save/read-back/progression round ${i}: stage 2, existing answers retained.`);
    }
    // The same real API paths used by onboarding, Practice Information, websites and listings.
    const choices = ['Aetna', 'Regional custom plan', 'Self-pay / private pay', 'Sliding scale available', 'Out-of-network / superbills'];
    assert.equal((await req('/api/profile', { insurances: choices, insuranceNotSure: false, source: 'onboarding' })).status, 200);
    let insuranceSaved = (await req('/api/practice-assets')).data;
    assert.equal(insuranceSaved.insurances, choices.join(', '));
    const reused = prefillOnboarding(insuranceSaved, '');
    assert(insuranceAnswered(reused.insurances, reused.insuranceNotSure));
    assert.deepEqual(reused.insurances, choices);
    assert.deepEqual((await buildPracticeFacts(user.id))?.facts.insurances, choices);
    assert.deepEqual((await loadMasterProfile(user.id)).mp.insurancePanels, choices);
    await req('/api/practice-assets', { fees: '$250 intake, $150 follow-up' });
    assert.equal((await req('/api/practice-assets', { insurances: '', insuranceNotSure: true })).status, 200);
    insuranceSaved = (await req('/api/practice-assets')).data;
    assert.equal(insuranceSaved.insurances, '');
    assert.equal(insuranceSaved.insuranceNotSure, true);
    assert.equal(insuranceSaved.fees, '$250 intake, $150 follow-up');
    assert(insuranceAnswered(prefillOnboarding(insuranceSaved, '').insurances, prefillOnboarding(insuranceSaved, '').insuranceNotSure));
    assert.deepEqual((await buildPracticeFacts(user.id))?.facts.insurances, [], 'Uncertainty never reaches website coverage facts');
    assert.deepEqual((await loadMasterProfile(user.id)).mp.insurancePanels, [], 'Uncertainty never reaches directory coverage facts');
    await req('/api/profile', { source: 'onboarding', practiceName: 'QA Practice' });
    assert.equal((await req('/api/practice-assets')).data.insuranceNotSure, true, 'Later onboarding saves preserve the answer');
    assert.equal((await req('/api/practice-assets', { insuranceNotSure: 'yes' })).status, 400);
    assert.equal((await req('/api/profile', { insurances: 'Aetna' })).status, 400);
    assert.equal((await req('/api/practice-assets')).data.insuranceNotSure, true, 'Rejected saves retain uncertainty');
    assert.equal((await req('/api/profile', { insurances: ['Cigna', 'Another regional plan'] })).status, 200);
    insuranceSaved = (await req('/api/practice-assets')).data;
    assert.equal(insuranceSaved.insuranceNotSure, false);
    assert.equal(insuranceSaved.insurances, 'Cigna, Another regional plan');
    const profile = (await req('/api/profile')).data.practiceProfile;
    assert.deepEqual(profile.insurances, profile.insurancePanels);
    assert.equal(profile.onboardingAnswers.practiceName, 'QA Practice');
    assert.equal(insuranceSaved.fees, '$250 intake, $150 follow-up');
    console.log('PASS: real API save/reopen and answer reuse; insurer aliases stay aligned; custom/payment choices retained; uncertainty private; website/listing facts reuse exact choices; fees/provenance preserved.');
    const before = (await req('/api/practice-assets')).data;
    await req('/api/practice-assets', { education: 'Newer edit from another tab' });
    await req('/api/practice-assets', practiceChanges({ ...before, bio: 'Only my biography changed' }, before));
    assert.equal((await req('/api/practice-assets')).data.education, 'Newer edit from another tab');
    assert.equal((await req('/api/practice-assets', { phone: '123' })).status, 400);
    assert.equal((await req('/api/practice-assets')).data.bio, 'Only my biography changed');
    const incomplete = await req('/api/practice-assets', { bio: '' });
    assert.equal(incomplete.data.informationComplete, false);
    assert.ok(incomplete.data.missingInformation.includes('About your practice (bio)'));
    assert.equal((await req('/api/practice-assets')).data.practiceName, onboarding.practiceName);
    await req('/api/practice-assets', { bio: 'Completed again' });
    assert.equal((await req('/api/feature-access')).data.journey.stage, 2);
    console.log('PASS: unrelated concurrent edits retained; rejected save preserves answers; incomplete draft keeps answers; completion recovers stage 2.');
    await req('/api/practice-assets', { licensedStates: 'CA, FL', state: 'FL', city: 'Tampa', zipCode: '33602' });
    const location = (await req('/api/practice-assets')).data;
    console.log('Location round trip:', JSON.stringify({ submittedState: 'FL', returnedState: location.state, zipCode: location.zipCode }));
    if (process.argv[2] === 'after') assert.equal(location.state, 'FL');
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
    console.log('Isolated QA fixture removed; customer records untouched.');
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
