import assert from 'node:assert/strict';
import React from 'react';
import { act, create } from 'react-test-renderer';
import StartScreen from '../components/website-start/start-screen';
import { factsFrom } from '../lib/website-start/facts';
import { rankLooks } from '../lib/website-start/looks';
import { questionsFor } from '../lib/website-start/questions';

const facts = factsFrom({ name: 'Sam' }, { specialties: ['Anxiety', 'ADHD'], phone: '555-010-2000', bookingLink: 'https://b.example', ageGroups: ['Adults (18–64)'] });
const globals: any = globalThis, posts: any[] = [], events: string[] = [];
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.window = Object.assign(new EventTarget(), { setInterval: () => 0, clearInterval() {} });
globals.window.addEventListener('np:open-support', () => events.push('support'));
let answer: any = { ok: true }, next: any = null;
globals.fetch = async (_: string, init: any) => { posts.push(JSON.parse(init.body)); if (answer instanceof Error) throw answer; return new Response(JSON.stringify(answer)); };
const base = { enough: true, ...rankLooks(facts), fits: true, questions: questionsFor(facts) };
let tree: any, info: any;
const draw = () => <StartScreen info={info} onChanged={async () => { if (next) { info = next; next = null; tree.update(draw()); } }} />;
const open = async (value: any) => { info = value; if (tree) await act(async () => tree.unmount()); await act(async () => { tree = create(draw() as any); }); };
const inner = (node: any): string => (typeof node === 'string' ? node : (node.children || []).map(inner).join(''));
const screen = () => inner(tree.root), has = (text: string) => screen().includes(text);
const button = (label: string) => tree.root.findAll((n: any) => n.type === 'button').find((n: any) => inner(n) === label);
const press = async (label: string) => { assert.ok(button(label), `no button "${label}" in: ${screen()}`); assert.ok(!button(label).props.disabled, `${label} is off`); await act(async () => { await button(label).props.onClick(); }); };
const radio = async (value: string) => act(async () => tree.root.findAll((n: any) => n.type === 'input' && n.props.value === value && n.props.type === 'radio')[0].props.onChange());
const type = async (id: string, value: string) => act(async () => tree.root.findAll((n: any) => n.props.id === id && typeof n.type === 'string')[0].props.onChange({ target: { value } }));
const picks = () => tree.root.findAll((n: any) => n.type === 'input' && n.props.type === 'radio').length;

(async () => {
  await open({ ...base, fits: false });
  assert.equal(picks(), 3); assert.ok(button('Continue').props.disabled); assert.ok(!has('Fits your practice best'));
  await press('See all 9 looks'); assert.equal(picks(), 9); await radio('soft-stone'); await press('Back'); assert.equal(picks(), 3); assert.ok(has('Soft Stone'));

  await open(base); assert.ok(has('Fits your practice best')); await press('Continue');
  assert.ok(button('Continue').props.disabled); await type('start-goal', 'Help adults book'); await press('Continue');
  assert.ok(has('Question 1 of 3')); assert.ok(button('Continue').props.disabled); await radio('warm'); await press('Continue');
  await radio('call'); await type('start-own', 'Send me an email'); assert.ok(!tree.root.findAll((n: any) => n.props.type === 'radio').some((n: any) => n.props.checked));
  await press('Back'); assert.ok(tree.root.findAll((n: any) => n.type === 'input' && n.props.value === 'warm')[0].props.checked, 'Back keeps the answer'); await press('Continue'); await press('Continue');
  assert.ok(has('Question 3 of 3')); next = { ...base, kept: { look: base.looks[0], answers: [] }, making: { step: 'writing' } };
  await press('Skip');
  assert.deepEqual(posts.at(-1), { action: 'start', choice: { look: base.looks[0], goal: 'Help adults book', answers: [{ id: 'voice', option: 'warm' }, { id: 'button', text: 'Send me an email' }] } });
  assert.ok(has('Webster is making your first draft') && has('Practice Information read') && has('Webster keeps working'));

  next = { ...info, making: undefined, ended: 'stopped' }; await press('Stop');
  assert.deepEqual(posts.at(-1), { action: 'stop' }); assert.ok(has('You stopped the draft')); await press('Change my answers'); assert.ok(has('Start your website'));

  await open({ ...base, ended: 'failed', kept: { look: 'quiet-page', answers: [{ id: 'voice', option: 'calm' }] } });
  await press('Get help'); assert.deepEqual(events, ['support']);
  answer = new Error('offline'); await press('Try again'); assert.equal(posts.at(-1).choice.look, 'quiet-page'); assert.ok(has('Your draft was not made'));
  await open({ enough: false, looks: [], fits: false, questions: [] }); assert.ok(has('Add your Practice Information first')); assert.equal(tree.root.findByType('a').props.href, '/practice-info');
  await open({ ...base, questions: [] }); await press('Continue'); assert.ok(button('Make my draft'));
  console.log('website-start-screen: ok');
})().catch(e => { console.log(e); process.exit(1); });
