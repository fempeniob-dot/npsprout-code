// Unit tests for the returnTo validation + locked-route logic (Phase 2).
// Run: yarn tsx --require dotenv/config tests/return-to.test.ts
import assert from 'node:assert/strict';
import {
  isSafeInternalPath,
  routeIsLocked,
  safeReturnTo,
  appendReturnTo,
} from '../lib/onboarding/return-to';
import { buildJourney } from '../lib/journey';

let passed = 0;
function ok(name: string, cond: boolean) {
  assert.ok(cond, name);
  passed++;
}

// --- isSafeInternalPath ---
ok('accepts simple internal path', isSafeInternalPath('/referrals'));
ok('accepts internal path with query', isSafeInternalPath('/listings?tab=x'));
ok('rejects null', !isSafeInternalPath(null));
ok('rejects empty', !isSafeInternalPath(''));
ok('rejects absolute http url', !isSafeInternalPath('http://evil.com'));
ok('rejects protocol-relative', !isSafeInternalPath('//evil.com'));
ok('rejects backslash trick', !isSafeInternalPath('/\\evil.com'));
ok('rejects encoded protocol-relative', !isSafeInternalPath('%2f%2fevil.com'));
ok('rejects non-slash path', !isSafeInternalPath('referrals'));

// --- routeIsLocked ---
// Fresh user (stage 1): website-builder, listings, referrals, etc. all locked.
const fresh = buildJourney(false);
ok('my-website locked for fresh user', routeIsLocked('/my-website', fresh));
ok('listings locked for fresh user', routeIsLocked('/listings', fresh));
ok('referrals locked for fresh user', routeIsLocked('/referrals', fresh));
ok('practice-info never locked', !routeIsLocked('/practice-info', fresh));
ok('dashboard never locked', !routeIsLocked('/dashboard', fresh));
ok('nested locked route also locked', routeIsLocked('/referrals/discover', fresh));

// Info + website done (stage 3): listings unlocked, referrals still locked.
const midway = buildJourney(true, true);
ok('listings unlocked at stage 3', !routeIsLocked('/listings', midway));
ok('referrals still locked at stage 3', routeIsLocked('/referrals', midway));

// Fully done: nothing locked.
const done = buildJourney(true, true, true, true);
ok('nothing locked when complete', !routeIsLocked('/referrals', done));

// --- safeReturnTo (internal AND not still locked) ---
ok('safeReturnTo rejects external', safeReturnTo('http://evil.com', fresh) === null);
ok('safeReturnTo rejects still-locked route', safeReturnTo('/referrals', fresh) === null);
ok('safeReturnTo allows unlocked route', safeReturnTo('/listings', midway) === '/listings');
ok('safeReturnTo allows always-open route', safeReturnTo('/dashboard', fresh) === '/dashboard');

// --- appendReturnTo (survives existing query + hash) ---
ok(
  'appendReturnTo adds param to bare href',
  appendReturnTo('/website-builder', '/listings') === '/website-builder?returnTo=%2Flistings',
);
ok(
  'appendReturnTo merges with existing query and keeps hash',
  appendReturnTo('/website-builder?guide=wb#easy-start', '/listings') ===
    '/website-builder?guide=wb&returnTo=%2Flistings#easy-start',
);

console.log(`return-to.test.ts: all ${passed} assertions passed`);
