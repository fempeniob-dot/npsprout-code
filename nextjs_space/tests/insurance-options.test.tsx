import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { InsuranceChoices, SavedInsuranceAnswer } from '../components/insurance-choices';
import { INSURANCE_OPTIONS, PAYMENT_OPTIONS, NOT_SURE_LABEL, insuranceList, insuranceAnswered, insuranceSummary, insuranceMetadata, insuranceNotSure, toggleInsurance } from '../lib/insurance-options';
import { prefillOnboarding } from '../lib/practice-answer-options';
import { practiceChanges, makePracticeDraft, restorePracticeDraft } from '../lib/practice-form-draft';

(globalThis as any).React = React;
// The shared test environment carries separate React type copies for react-dom.
const render = (element: React.ReactElement) => renderToStaticMarkup(element as unknown as Parameters<typeof renderToStaticMarkup>[0]);
const empty = { insurances: [], insuranceNotSure: false };
let answer = toggleInsurance(empty, 'Aetna');
answer = toggleInsurance(answer, 'Cigna');
answer = toggleInsurance(answer, 'Self-pay / private pay');
assert.deepEqual(answer.insurances, ['Aetna', 'Cigna', 'Self-pay / private pay']);
answer = toggleInsurance(answer, 'Aetna');
assert.deepEqual(answer.insurances, ['Cigna', 'Self-pay / private pay']);
answer = toggleInsurance(answer, 'Self-pay only');
assert.deepEqual(answer.insurances, ['Self-pay only']);
answer = toggleInsurance(answer, 'Regional custom plan');
assert.deepEqual(answer.insurances, ['Regional custom plan']);
answer = toggleInsurance(answer, NOT_SURE_LABEL);
assert.deepEqual(answer, { insurances: [], insuranceNotSure: true });
assert(insuranceAnswered(answer.insurances, answer.insuranceNotSure));
assert.equal(insuranceSummary([], true), NOT_SURE_LABEL);
assert(!insuranceAnswered([], false));
assert.deepEqual(toggleInsurance(answer, 'Medicaid'), { insurances: ['Medicaid'], insuranceNotSure: false });
assert.deepEqual(insuranceList('Aetna, aetna; Regional plan\nSelf-Pay/Sliding Scale'), ['Aetna', 'Regional plan', 'Self-Pay/Sliding Scale']);
assert.deepEqual(insuranceList(['Not sure yet']), [], 'Uncertainty is never accepted coverage');
const metadata = insuranceMetadata({ practiceName: 'Keep provenance', insurances: 'Aetna' }, true);
assert(insuranceNotSure(metadata));
assert.equal(metadata.practiceName, 'Keep provenance');
assert(!insuranceNotSure(insuranceMetadata(metadata, false)));
const form = prefillOnboarding({ insurances: 'Aetna, Regional plan', insuranceNotSure: false }, 'Member');
assert(insuranceAnswered(form.insurances, form.insuranceNotSure));
assert.deepEqual(form.insurances, ['Aetna', 'Regional plan']);
assert(insuranceAnswered(prefillOnboarding({ insurances: '', insuranceNotSure: true }, '').insurances, true));

const baseline = { insurances: 'Aetna', insuranceNotSure: false, bio: 'Keep', fees: '$250 intake' };
const draftValue = { ...baseline, insurances: '', insuranceNotSure: true };
const draft = makePracticeDraft(draftValue, baseline);
assert.deepEqual(restorePracticeDraft(baseline, draft), draftValue);
const newer = { ...baseline, insurances: 'Cigna' };
assert.deepEqual(restorePracticeDraft(newer, draft), newer, 'A stale uncertainty draft must not erase newer plans');
assert.deepEqual(practiceChanges({ ...baseline, bio: 'Edited' }, baseline), { bio: 'Edited' }, 'Unchanged insurance is never re-submitted');
assert.deepEqual(practiceChanges(draftValue, baseline), { insurances: '', insuranceNotSure: true });

const fresh = render(React.createElement(InsuranceChoices, { value: [], onChange: () => {} }));
for (const choice of [...INSURANCE_OPTIONS, ...PAYMENT_OPTIONS]) {
  const label = choice === 'United Healthcare' ? 'UnitedHealthcare' : choice === 'Tricare' ? 'TRICARE' : choice;
  assert(fresh.includes(label), `Choice is rendered: ${choice}`);
}
assert(fresh.includes('Other insurance') && fresh.includes('aria-pressed="false"'));
const saved = render(React.createElement(InsuranceChoices, { value: form.insurances, defaultCollapsed: true, onChange: () => {} }));
assert(saved.includes('insurance-answer-summary'));
assert(saved.includes('Regional plan'));
assert(saved.includes('Edit insurance and payment options'));
assert(!saved.includes('aria-pressed'), 'Saved answers render a summary, not another question');
const uncertain = render(React.createElement(InsuranceChoices, { value: [], notSure: true, defaultCollapsed: true, onChange: () => {} }));
assert(uncertain.includes(NOT_SURE_LABEL) && !uncertain.includes('aria-pressed'));
const downstream = render(React.createElement(SavedInsuranceAnswer, { value: form.insurances }));
assert(downstream.includes('/practice-info#insurance'));
assert(!downstream.includes('<input') && !downstream.includes('aria-pressed'));
console.log('PASS: insurer/payment toggles, custom/legacy preservation, uncertainty, draft conflicts, prefill reuse, and rendered ask-once summaries.');
