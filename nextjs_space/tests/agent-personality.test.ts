import assert from 'node:assert/strict';
import { personalityOf, phaseLine, acknowledgeLine, doneLine, statusForPhase, phaseForTool, INTERVENTION_LINES, type Phase } from '../lib/ai-team/personality';
const phases: Phase[] = ['starting','inspecting','navigating','editing','refining','verifying','recovering','waiting','intervention','reassessing','resuming','completing'];
for (const id of ['sage','webster','maildred','revi']) {
  const p = personalityOf(id);
  const all = new Set([...p.acknowledge, ...p.working.map(w => w.line), ...p.done]);
  assert.ok(all.size >= 10, `${id} needs at least 10 distinct dialogue lines, has ${all.size}`);
  assert.ok(p.here.length > 0, `${id} needs a "working here" line`);
  for (const phase of phases) {
    const line = phaseLine(id, phase, 3);
    assert.ok(typeof line === 'string' && line.length > 0, `${id}/${phase} empty line`);
    assert.equal(line, phaseLine(id, phase, 3), `${id}/${phase} must be deterministic (no timer rotation)`);
  }
  assert.ok(acknowledgeLine(id, 1).length > 0); assert.ok(doneLine(id, 1).length > 0);
}
assert.equal(personalityOf('ava').here, 'Ava is on standby');
assert.deepEqual(personalityOf('ava').working, []);
for (const id of ['ava', 'team-ava']) {
  for (const phase of phases) assert.equal(phaseLine(id, phase, 3), '');
  assert.equal(acknowledgeLine(id, 1), '');
  assert.equal(doneLine(id, 1), '');
}
assert.equal(statusForPhase('intervention'), 'USER IN CONTROL');
assert.equal(statusForPhase('editing'), 'EDITING');
assert.equal(statusForPhase('completing'), 'COMPLETED');
assert.equal(phaseForTool('click_element_by_index', 'inspecting'), 'editing');
assert.equal(phaseForTool('navigate_app', 'editing'), 'navigating');
assert.equal(phaseForTool('verify_action', 'editing'), 'verifying');
for (const key of ['intervention','reassessing','resuming','waiting','paused'] as const) assert.ok(INTERVENTION_LINES[key].length > 0);
console.log('PASS: personalities (>=10 lines each), deterministic phase dialogue, status mapping');
