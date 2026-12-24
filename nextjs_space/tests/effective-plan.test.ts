/**
 * Unit tests for resolveEffectivePlan() — the pure core of useEffectivePlan().
 * Run: yarn tsx --require dotenv/config tests/effective-plan.test.ts
 */
import { resolveEffectivePlan } from '../hooks/use-effective-plan';

let passed = 0;
let failed = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { passed++; } else { failed++; console.error('  FAIL:', msg); }
}

// --- self: returns the real plan unchanged ---
assert(resolveEffectivePlan('self', 'free').plan === 'free', "self + free -> free");
assert(resolveEffectivePlan('self', 'pro').plan === 'pro', "self + pro -> pro");
assert(resolveEffectivePlan('self', 'starter').plan === 'starter', "self + starter -> starter (legacy preserved)");
assert(resolveEffectivePlan('self', 'free').source === 'real', "self -> source real");
assert(resolveEffectivePlan('self', 'free').isPersona === false, "self -> not persona");

// --- self: invalid/missing real plan falls back to free ---
assert(resolveEffectivePlan('self', undefined).plan === 'free', "self + undefined -> free");
assert(resolveEffectivePlan('self', null).plan === 'free', "self + null -> free");
assert(resolveEffectivePlan('self', 'bogus').plan === 'free', "self + bogus -> free");

// --- personas: override the plan regardless of the real plan argument ---
const freeNew = resolveEffectivePlan('free_new_user', 'pro');
assert(freeNew.plan === 'free', "free_new_user ignores real 'pro' -> free");
assert(freeNew.isPersona === true, "free_new_user -> isPersona true");
assert(freeNew.source === 'persona', "free_new_user -> source persona");
assert(freeNew.isFree === true && freeNew.isPro === false, "free_new_user -> isFree flags");

const advanced = resolveEffectivePlan('advanced_user', 'free');
assert(advanced.plan === 'pro', "advanced_user ignores real 'free' -> pro");
assert(advanced.isPersona === true, "advanced_user -> isPersona true");
assert(advanced.isPro === true && advanced.isFree === false, "advanced_user -> isPro flags");

// --- expected-results matrix from the brief (Phase 4) ---
assert(resolveEffectivePlan('free_new_user', 'free').plan === 'free', "matrix: New Free User -> Free");
assert(resolveEffectivePlan('advanced_user', 'pro').plan === 'pro', "matrix: Pro User -> Pro");
assert(resolveEffectivePlan('self', 'starter').plan === 'starter', "matrix: Myself -> real plan");

console.log(`\neffective-plan.test.ts: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
