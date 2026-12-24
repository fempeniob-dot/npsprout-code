import assert from 'node:assert/strict';
import { AI_AGENTS } from '../lib/ai-team/agents';
import { changePreview, createPreviewStore, PREVIEW_MESSAGES, PREVIEW_STATES } from '../lib/ai-team/knowledge-preview';
const initial = createPreviewStore();
for (const agent of AI_AGENTS) {
  const id = agent.id;
  const updated = changePreview(initial, id, { kind: 'review', id: initial[id].skills[0].id, status: 'approved' });
  assert.equal(updated[id].skills[0].status, 'approved');
  assert.equal(initial[id].skills[0].status, 'review');
  for (const other of AI_AGENTS.filter(a => a.id !== id)) assert.deepEqual(updated[other.id], initial[other.id]);
  const assigned = changePreview(updated, id, {kind:'tool',name:'Gmail',enabled:true});
  const twice = changePreview(assigned,id,{kind:'tool',name:'Gmail',enabled:true});
  assert.deepEqual(twice[id].tools,['Gmail']);
  const revoked = changePreview(twice,id,{kind:'tool',name:'Gmail',enabled:false});
  assert.deepEqual(revoked[id].tools,[]);
  assert.equal(changePreview(revoked,id,{kind:'review',id:initial[id].skills[0].id,status:'disabled'})[id].skills[0].status,'disabled');
  const imported = changePreview(initial,id,{kind:'source',name:'Example guide'});
  assert.equal(imported[id].sources.length,2);
  assert.equal(changePreview(imported,id,{kind:'source',name:'Example guide'})[id].sources.length,2);
}
for (const state of PREVIEW_STATES) assert.equal(typeof PREVIEW_MESSAGES[state],'string');
assert.equal(AI_AGENTS.find(a => a.id === 'desi')?.available,false);
console.log('PASS: five agent scopes, immutable review states, source deduplication, assignment/revocation, state copy and existing Desi gate. No network or database writes.');
