import assert from 'node:assert/strict';
import React from 'react';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AI_AGENTS } from '../lib/ai-team/agents';
import { appendSuggestion, skillSuggestions } from '../lib/ai-team/skill-suggestions';
(globalThis as any).React = React;
require.extensions['.css'] = (module: any) => { module.exports = { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) }; };
const SkillCards = require('../components/ai-team/skill-cards').default;
const spec = { purpose: 'Draft concise website content for review.', trigger: 'Only when the user asks.', prerequisites: 'Topic and audience.', steps: ['Ask for missing website details.', 'Draft content for review.'], expectedOutcome: 'Clear website copy ready for review.', verification: ['Check facts against supplied details.'], safety: 'Never publish without explicit approval.', recovery: 'Stop and ask when details are missing.' };
const requests: any[] = []; let fail = false;
(globalThis as any).fetch = async (_: string, init: any = {}) => {
  const body = init.body ? JSON.parse(init.body) : {}; requests.push(body);
  if (fail) return Response.json({ error: 'Fixture failure; nothing activated.' }, { status: 502 });
  const data = body.action === 'review' ? { title: 'Website copy', spec, questions: [], warnings: [] }
    : body.action === 'prepare' ? { id: 'fixture', version: 1 }
    : body.action === 'rehearse' ? { rehearsal: { output: 'A clear fictional website draft.', checks: [{ name: 'Draft clarity', result: 'pass', detail: 'Matches supplied facts.' }], limitations: ['Real tools were not tested.'] } }
    : body.action === 'approve' ? { ok: true } : { skills: [] };
  return Response.json(data);
};
let tree: ReactTestRenderer; const drafts: string[] = [];
const text = (node: any): string => typeof node === 'string' ? node : node.children?.map(text).join('') || '';
const button = (label: string) => tree.root.findAllByType('button').find(b => text(b) === label)!;
async function click(label: string) { const b = button(label); assert.ok(b, label); assert.equal(!!b.props.disabled, false, label + ' enabled'); await act(async () => { b.props.onClick(); await new Promise(r => setTimeout(r, 0)); }); }
async function main() {
  const source = ts.createSourceFile('agent-chat.tsx', readFileSync('components/ai-team/agent-chat.tsx', 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let placements = 0;
  function visit(node: ts.Node) {
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(source) === 'SkillCards') {
      placements++;
      const ancestors: ts.JsxElement[] = [];
      for (let parent = node.parent; parent; parent = parent.parent) if (ts.isJsxElement(parent)) ancestors.push(parent);
      const has = (element: ts.JsxElement, name: string) => element.openingElement.attributes.properties.some(p => ts.isJsxAttribute(p) && p.name.getText(source) === name);
      assert.ok(ancestors.some(p => has(p, 'data-agent-messages')), 'suggestions must scroll inside the conversation');
      assert.ok(!ancestors.some(p => has(p, 'data-agent-composer')), 'suggestions must not reserve composer space');
    }
    ts.forEachChild(node, visit);
  }
  visit(source); assert.equal(placements, 1, 'one suggestion group per active chat');
  for (const agent of AI_AGENTS) {
    const options = skillSuggestions(agent); assert.equal(options.length, agent.available ? 3 : 0);
    act(() => { tree = create(React.createElement(SkillCards, { agent, onDraft: (value: string) => drafts.push(value) }) as unknown as Parameters<typeof create>[0]); });
    if (!agent.available) assert.equal(tree.toJSON(), null);
    else { assert.ok(button('Teach me a skill')); assert.equal(tree.root.findAllByType('button').length, 5); assert.equal(tree.root.findAllByType('small').length, 0); assert.equal(tree.root.findByProps({ role: 'group' }).props['aria-label'], `${agent.name} suggestions`); }
    act(() => tree.unmount());
  }
  const agent = AI_AGENTS.find(a => a.id === 'webster')!;
  act(() => { tree = create(React.createElement(SkillCards, { agent, onDraft: (value: string) => drafts.push(value) }) as unknown as Parameters<typeof create>[0]); });
  await click('Edit my website'); assert.equal(drafts.length, 1); assert.equal(requests.length, 0);
  assert.equal(appendSuggestion('Existing unsent draft', drafts[0]), 'Existing unsent draft\n\n' + drafts[0]);
  await click('Teach me a skill');
  act(() => tree.root.findAllByType('textarea')[0].props.onChange({ target: { value: 'Draft warm website content using only facts I provide.' } }));
  await click('Review my instructions');
  assert.equal(button('Try with sample data').props.disabled, true);
  act(() => tree.root.findAllByType('input').find(i => i.props.type === 'checkbox')!.props.onChange({ target: { checked: true } }));
  await click('Try with sample data');
  act(() => { const fields = tree.root.findAllByType('textarea'); fields[0].props.onChange({ target: { value: 'Fictional practice: a warm introduction.' } }); fields[1].props.onChange({ target: { value: 'A concise draft with only supplied facts.' } }); });
  await click('Run sample rehearsal'); assert.deepEqual(requests.map(r => r.action), ['review', 'prepare', 'rehearse']);
  assert.equal(button('Save for reuse').props.disabled, true);
  act(() => { tree.root.findAllByType('textarea')[2].props.onChange({ target: { value: 'The sample has the expected tone and facts. Actual website changes remain untested.' } }); tree.root.findAllByType('input').find(i => i.props.type === 'checkbox')!.props.onChange({ target: { checked: true } }); });
  await click('Save for reuse'); assert.equal(requests.at(-1).action, 'approve'); assert.ok(tree.root.findAllByProps({ role: 'status' }).some(n => text(n).includes('Saved for this agent')));
  const close = tree.root.findByProps({ 'aria-label': 'Close skill teaching' }); act(() => close.props.onClick());
  await click('My saved skills'); assert.ok(text(tree.root).includes('No saved skills for Webster yet.'));
  act(() => tree.root.findByProps({ 'aria-label': 'Close skill teaching' }).props.onClick());
  await click('Teach me a skill');
  act(() => tree.root.findAllByType('textarea')[0].props.onChange({ target: { value: 'Draft website copy from supplied facts only.' } }));
  fail = true; await click('Review my instructions'); assert.match(text(tree.root.findByProps({ role: 'alert' })), /Fixture failure/);
  act(() => tree.unmount());
  console.log('PASS in-conversation placement; compact active-agent buttons; Ava/Desi absent; draft-only suggestions; review/rehearse/approve UI gates; saved list and error handling');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
