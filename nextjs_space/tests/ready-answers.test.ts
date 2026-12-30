import assert from 'node:assert/strict';
import { parseDecision } from '../lib/copilot/step';

/** Ready answers are shown only when all of them can be shown: a list with one left out would hide a choice. */
const ask = (answers?: unknown, type = 'ask') => parseDecision(JSON.stringify({ type, text: 'Which day?', answers })) as any;
assert.deepEqual(ask([' Saturday  morning ', 'All day Saturday']).answers, ['Saturday morning', 'All day Saturday']);
for (const wrong of [undefined, [], ['Yes'], ['Yes', 'yes ', 'Yes'], ['a', 'b', 'c', 'd', 'e'], ['Yes', 'x'.repeat(61)], ['Yes', 4], ['Yes', ''], 'Yes or no', { a: 1 }]) { const read = ask(wrong); assert.equal(read?.type, 'ask', JSON.stringify(wrong)); assert.equal(read.text, 'Which day?'); assert.equal('answers' in read, false, JSON.stringify(wrong)); }
assert.equal('answers' in ask(['Yes', 'No'], 'say'), false);
console.log('ready answers: ok');
