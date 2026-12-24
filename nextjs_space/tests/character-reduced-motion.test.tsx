import assert from 'node:assert/strict';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useCharacterReducedMotion } from '../hooks/use-character-reduced-motion';

const listeners = new Set<() => void>();
let matches = false;
(globalThis as any).window = { matchMedia: () => ({ matches, addEventListener: (_: string, fn: () => void) => listeners.add(fn), removeEventListener: (_: string, fn: () => void) => listeners.delete(fn) }) };
const states = new Map<string, boolean>();
function Surface({ id, forced = false }: { id: string; forced?: boolean }) {
  states.set(id, useCharacterReducedMotion(forced));
  return null;
}
let tree: ReactTestRenderer;
act(() => { tree = create(<><Surface id="rail" /><Surface id="header" /><Surface id="standby" /><Surface id="forced" forced /></> as Parameters<typeof create>[0]); });
assert.deepEqual([...states.values()], [false, false, false, true]);
console.log('PASS: ordinary surfaces animate while an explicit restriction stays still');
act(() => { matches = true; listeners.forEach(fn => fn()); });
assert.deepEqual([...states.values()], [true, true, true, true]);
console.log('PASS: a live OS preference change stops rail, header and standby together');
act(() => { matches = false; listeners.forEach(fn => fn()); });
assert.deepEqual([...states.values()], [false, false, false, true]);
console.log('PASS: preference reversal resumes only unrestricted surfaces');
act(() => tree!.unmount());
assert.equal(listeners.size, 0);
console.log('PASS: unmount removes every preference subscription');
