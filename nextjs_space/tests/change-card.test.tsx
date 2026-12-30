import assert from 'node:assert/strict';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { ChangeCard, joinLines, replyWords } from '../components/ai-team/change-card';
import { getAiAgent } from '../lib/ai-team/agents';
import { withChanges } from '../lib/ai-team/direct-changes';

// The card under a finished change: a short list, plain words, and the next step first. Made-up data only.
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const words = (node: any): string => (typeof node === 'string' ? node : Array.isArray(node) ? node.map(words).join('') : node ? words(node.children) : '');
const make = (lines: string[], extra: object = {}, props: object = {}) => {
  let shown: any;
  act(() => { shown = create(<ChangeCard agent={getAiAgent('webster')} messageId="m1" onChange={() => {}} change={{ id: 'c1', kind: 'website', title: 'Changed your website', lines, status: 'done', live: false, href: '/my-website', at: 1, canUndo: true, ...extra } as any} {...props} /> as any); });
  const all = (type: string) => shown.root.findAll((node: any) => node.type === type);
  return { items: () => all('li'), buttons: () => all('button'), links: () => all('a'), order: () => shown.root.findAll((node: any) => node.type === 'a' || node.type === 'button').map((node: any) => words(node.props.children)) };
};

// The same words on several pages are one line. Other lines stay as they are.
assert.deepEqual(joinLines(['Changed "By video" to "Evenings, by video" on Home', 'Changed the colors', 'Changed "By video" to "Evenings, by video" on Services', 'Changed "By video" to "Evenings, by video" on Services, ADHD', 'Changed "A" to "B" on Home']),
  ['Changed "By video" to "Evenings, by video" on Home, Services, ADHD', 'Changed the colors', 'Changed "A" to "B" on Home']);

const lines = (count: number) => Array.from({ length: count }, (_, i) => `Changed "old ${i}" to "new ${i}" on Home`);
assert.equal(make(lines(4)).items().length, 4); assert.equal(make(lines(4)).buttons().length, 1);
const long = make(lines(12)), more = () => long.buttons().find((node: any) => /^Show/.test(words(node.props.children)))!;
assert.equal(long.items().length, 3); assert.match(long.items()[0].props.className, /line-clamp-2/);
assert.equal(words(more().props.children), 'Show all 12 changes'); assert.equal(more().props['aria-expanded'], false); assert.match(more().props.className, /min-h-\[44px\]/);
act(() => more().props.onClick());
assert.equal(long.items().length, 12); assert.doesNotMatch(long.items()[0].props.className, /line-clamp/); assert.equal(words(more().props.children), 'Show fewer'); assert.equal(more().props['aria-expanded'], true);

// "Open my website" is the filled button and comes first. On My Website itself it is left out.
const card = make(lines(1));
assert.deepEqual(card.order(), ['Open my website', 'Undo']); assert.match(card.links()[0].props.className, /bg-\[#23864f\]/); assert.equal(card.links()[0].props.href, '/my-website');
assert.deepEqual(make(lines(1), {}, { here: true }).order(), ['Undo']);
assert.deepEqual(make(lines(1), { status: 'undone' }).order(), ['Put it back']);
assert.deepEqual(make(lines(1), { kind: 'practice', href: '/practice-info' }).order(), ['Undo', 'Open it']);
assert.deepEqual(make(lines(1), { live: true, viewHref: '/site/x' }).order(), ['Undo', 'See it']);

// The bubble does not repeat the list that the card shows.
for (const count of [1, 12]) { const change: any = { kind: 'website', lines: lines(count) }, saved = withChanges('Your website is light blue now.', [change]); assert.notEqual(saved, 'Your website is light blue now.'); assert.equal(replyWords(saved, [change]), 'Your website is light blue now.'); assert.equal(replyWords(saved, []), saved); assert.equal(replyWords(saved), saved); }
console.log('change-card: ok');
