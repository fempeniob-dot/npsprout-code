// Real React hook with memory-only viewport/storage and deterministic animation boundary.
import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
const { create, act } = require('react-test-renderer');
const memory = new Map<string, string>();
const events = new Map<string, () => void>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => memory.get(k) || null, setItem: (k: string, v: string) => memory.set(k, v) },
  window: { innerWidth: 1440, innerHeight: 900, addEventListener: (n: string, fn: () => void) => events.set(n, fn), removeEventListener: (n: string) => events.delete(n) },
});
let animations = 0;
const loader = Module as any, original = loader._load;
loader._load = function(id: string, ...args: any[]) {
  if (id === 'framer-motion') return {
    useMotionValue: (initial: number) => {
      const value = React.useRef(initial);
      return React.useMemo(() => ({ get: () => value.current, set: (n: number) => { value.current = n; }, stop: () => {} }), []);
    },
    animate: (value: any, to: number) => { animations++; value.set(to); return { stop: () => {} }; },
  };
  return original.call(this, id, ...args);
};
const { useRailPosition } = require('../components/ai-team/use-rail-position');
loader._load = original;
let rail: ReturnType<typeof useRailPosition>;
function Probe({ collapsed = false, userId = 'one', open = false, reduced = false }) {
  rail = useRailPosition(userId, collapsed, open, 6, 38, reduced);
  return null;
}
const captures = new Set<number>();
const target = { setPointerCapture: (id: number) => captures.add(id), hasPointerCapture: (id: number) => captures.has(id), releasePointerCapture: (id: number) => captures.delete(id) };
const event = (x: number, y: number, id = 1) => ({ clientX: x, clientY: y, pointerId: id, isPrimary: true, button: 0, currentTarget: target, preventDefault() {} });
let renderer: any;
act(() => { renderer = create(React.createElement(Probe, {})); });
const x = rail!.x.get(), y = rail!.y.get();
act(() => rail!.pointerDown(event(500, 500)));
act(() => rail!.pointerMove(event(497, 497)));
assert.equal(rail!.dragging, false); assert.equal(rail!.x.get(), x);
act(() => rail!.pointerMove(event(400, 450)));
assert.equal(rail!.dragging, true); assert.equal(rail!.x.get(), x - 100); assert.equal(rail!.y.get(), y - 50);
const atDrag = animations;
act(() => rail!.pointerMove(event(350, 420)));
assert.equal(animations, atDrag, 'no animation/easing while pointer tracks');
assert.equal(rail!.x.get(), x - 150); assert.equal(rail!.y.get(), y - 80);
act(() => rail!.pointerMove(event(0, 0, 99)));
assert.equal(rail!.x.get(), x - 150, 'unrelated pointer ignored');
const landingY = rail!.y.get();
act(() => rail!.pointerEnd(event(350, 420)));
assert.equal(rail!.dragging, false); assert.equal(rail!.suppressClick.current, true); assert.equal(captures.size, 0);
assert.equal(rail!.y.get(), landingY, 'expanded rail does not jump vertically');
const saved = memory.get('np:agent-rail-position:one'); assert.ok(saved);
act(() => rail!.pointerDown(event(500, 500)));
assert.equal(rail!.suppressClick.current, false, 'next intentional tap is usable');
act(() => rail!.pointerMove(event(300, 400)));
act(() => rail!.pointerEnd(event(300, 400), true));
assert.equal(memory.get('np:agent-rail-position:one'), saved, 'cancel never persists');
assert.equal(rail!.y.get(), landingY, 'cancel restores the parked position');
act(() => { rail!.moveWithKeyboard('ArrowLeft'); });
assert.equal(rail!.edge, 'left'); assert.equal(rail!.x.get(), 16);
act(() => renderer.update(React.createElement(Probe, { collapsed: true })));
act(() => rail!.pointerDown(event(100, 100)));
act(() => rail!.pointerMove(event(1000, 50)));
act(() => rail!.pointerEnd(event(1000, 50)));
assert.equal(rail!.edge, 'right');
act(() => renderer.update(React.createElement(Probe, { userId: 'two', collapsed: true })));
assert.equal(memory.has('np:agent-rail-position:two'), false);
assert.equal(rail!.edge, 'right');
act(() => renderer.unmount());
assert.equal(events.size, 0, 'viewport listeners cleaned');

// Mobile parking remains temporary until the member deliberately drags it.
(window as any).innerWidth = 390; (window as any).innerHeight = 844;
memory.set('np:agent-rail-position:mobile', JSON.stringify({ edge: 'left', fraction: 0.2 }));
act(() => { renderer = create(React.createElement(Probe, { userId: 'mobile', collapsed: true, open: true, reduced: true })); });
const parked = rail!.y.get();
act(() => rail!.pointerDown(event(40, parked)));
act(() => rail!.pointerMove(event(80, parked - 100)));
act(() => rail!.pointerEnd(event(80, parked - 100)));
assert.equal(rail!.y.get(), parked - 100, 'mobile drag is not undone by automatic parking');
act(() => renderer.update(React.createElement(Probe, { userId: 'mobile', collapsed: true, open: false, reduced: true })));
assert.equal(rail!.y.get(), parked - 100, 'deliberate position survives closing chat');
act(() => renderer.unmount());
console.log('PASS: real rail hook — expanded/collapsed pointer tracking, dead zone, no drag easing, release, cancellation, click suppression, keyboard, account isolation and mobile persistence.');
