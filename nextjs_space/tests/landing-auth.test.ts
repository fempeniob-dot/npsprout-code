import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { readFileSync } from 'node:fs';
const { create, act } = require('react-test-renderer');
let url = new URL('https://example.test/?v=redesign&getstarted=1&tab=login&intent=website&plan=pro&returnTo=%2Fdomains#pricing');
Object.assign(globalThis, { window: {
  location: { get href() { return url.href; } },
  history: { replaceState(_state: unknown, _title: string, href: string) { url = new URL(href, url); } },
} });
const loader = Module as any, original = loader._load;
loader._load = function(id: string, ...args: any[]) {
  if (id === 'next/navigation') return { useSearchParams: () => url.searchParams };
  return original.call(this, id, ...args);
};
const { useLandingAuth } = require('../hooks/use-landing-auth');
loader._load = original;
let state: ReturnType<typeof useLandingAuth>;
function Probe() { state = useLandingAuth(); return null; }
let renderer: any;
act(() => { renderer = create(React.createElement(Probe)); });
assert.equal(state!.showAuth, true);
assert.equal(state!.authTab, 'login');
for (let attempt = 0; attempt < 3; attempt++) {
  act(() => state!.closeAuth());
  assert.equal(state!.showAuth, false);
  assert.equal(url.searchParams.has('getstarted'), false);
  assert.equal(url.searchParams.has('tab'), false);
  assert.equal(url.searchParams.get('v'), 'redesign');
  assert.equal(url.searchParams.get('intent'), 'website');
  assert.equal(url.searchParams.get('plan'), 'pro');
  assert.equal(url.searchParams.get('returnTo'), '/domains');
  assert.equal(url.hash, '#pricing');
  url.searchParams.set('getstarted', '1'); url.searchParams.set('tab', 'login');
  act(() => renderer.update(React.createElement(Probe)));
  assert.equal(state!.showAuth, true, 'login reopens after dismissal');
  assert.equal(state!.authTab, 'login');
}
act(() => state!.closeAuth());
url = new URL('https://example.test/?getstarted=1&plan=free');
act(() => renderer.update(React.createElement(Probe)));
assert.equal(state!.showAuth, true);
assert.equal(state!.authTab, 'signup', 'legacy signup URL must not retain login tab');
act(() => state!.closeAuth());
act(() => { state!.setAuthTab('signup'); state!.setShowAuth(true); });
assert.equal(state!.showAuth, true, 'hero and inline plan buttons still open locally');
url = new URL('https://example.test/?getstarted=1&tab=login');
act(() => renderer.update(React.createElement(Probe)));
url = new URL('https://example.test/');
act(() => renderer.update(React.createElement(Probe)));
assert.equal(state!.showAuth, false, 'back navigation closes URL-opened dialog');
act(() => renderer.unmount());
for (const variant of ['landing-page', 'landing-page-a2', 'landing-page-v2', 'landing-page-redesign']) {
  const source = readFileSync(`components/${variant}.tsx`, 'utf8');
  assert.ok(source.includes('useLandingAuth()'), `${variant} shares URL lifecycle`);
  assert.ok(source.includes('onClick={closeAuth}'), `${variant} clears URL on close`);
  assert.ok(source.includes('<Tabs value={authTab}'), `${variant} honors requested tab`);
}
const nav = readFileSync('components/marketing-glass/glass-nav.tsx', 'utf8');
assert.equal((nav.match(/href="\/\?getstarted=1&tab=signup"/g) || []).length, 2, 'desktop and mobile signup links');
assert.ok(readFileSync('components/marketing-glass/glass-closing-cta.tsx', 'utf8').includes('href="/?getstarted=1&tab=signup"'));
console.log('PASS: landing auth repeated reopen, signup tab reset, local CTA, back navigation, preserved context, all variant wiring and desktop/mobile signup destinations. No database writes.');
