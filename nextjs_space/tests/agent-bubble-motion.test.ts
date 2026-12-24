import assert from 'node:assert/strict';
import { moveRail, settleRail, floatingChatLayout, BUBBLE_STEP, DEFAULT_POSITION, GATHER_STYLES, isRailDrag, nextGatherStyle, railAnchor, railLayout, readRailPosition, snapRail, RAIL_WIDTH, STACK_HEIGHT, type RailBounds } from '../lib/ai-team/bubble-motion';

let checks = 0;
function check(name: string, run: () => void) { run(); checks++; console.log(`PASS: ${name}`); }
const desktop: RailBounds = { left: 16, top: 20, right: 1424, bottom: 888 };
const phone: RailBounds = { left: 16, top: 55, right: 374, bottom: 810 };
const keyboard: RailBounds = { left: 16, top: 55, right: 374, bottom: 340 };
const footer = 97;

check('Invalid preferences safely fall back without affecting another account', () => {
  for (const raw of [null, '', '{', '{}', 'null', '{"edge":"middle","fraction":0.5}', '{"edge":"left","fraction":"0.5"}', '{"edge":"left","fraction":1e999}']) assert.deepEqual(readRailPosition(raw), DEFAULT_POSITION);
  assert.deepEqual(readRailPosition('{"edge":"left","fraction":2}'), { edge: 'left', fraction: 1 });
  assert.deepEqual(readRailPosition('{"edge":"right","fraction":-2}'), { edge: 'right', fraction: 0 });
});
check('Pointer displacement distinguishes clicks from mouse/touch drags', () => {
  assert.equal(isRailDrag(0, 0), false);
  assert.equal(isRailDrag(1, 1), false);
  assert.equal(isRailDrag(3, 0), true);
  assert.equal(isRailDrag(3, 4), true);
  assert.equal(isRailDrag(6, 0), true);
  assert.equal(isRailDrag(0, -6), true);
  assert.equal(isRailDrag(5, 5), true);
});
check('Left/right snap uses the bubble center and the available viewport', () => {
  assert.equal(snapRail(30, 100, desktop, footer).edge, 'left');
  assert.equal(snapRail(1200, 100, desktop, footer).edge, 'right');
  assert.equal(snapRail(600, 100, desktop, footer).edge, 'left');
});
check('Overscroll and offscreen releases clamp to safe space', () => {
  assert.deepEqual(snapRail(-1000, -1000, desktop, footer), { edge: 'left', fraction: 0 });
  assert.deepEqual(snapRail(5000, 5000, desktop, footer), { edge: 'right', fraction: 1 });
});
check('Parked positions round-trip through storage, resize and snapping', () => {
  for (const bounds of [desktop, phone, keyboard]) for (const edge of ['left', 'right'] as const) for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
    const saved = readRailPosition(JSON.stringify({ edge, fraction }));
    const anchor = railAnchor(saved, bounds, footer);
    const restored = snapRail(anchor.x, anchor.y, bounds, footer);
    assert.equal(restored.edge, edge);
    assert.ok(Math.abs(restored.fraction - fraction) < 0.00001);
    assert.ok(anchor.x >= bounds.left && anchor.x + RAIL_WIDTH <= bounds.right);
    assert.ok(anchor.y >= bounds.top && anchor.y + STACK_HEIGHT + footer <= bounds.bottom);
  }
});
check('Expanded rail fits safe bounds at every parked height', () => {
  for (const bounds of [desktop, phone, keyboard]) for (const fraction of [0, 0.1, 0.49, 0.5, 0.8, 1]) {
    const layout = railLayout({ edge: 'right', fraction }, bounds, false, 5, footer);
    assert.ok(layout.y >= bounds.top);
    assert.ok(layout.y + layout.height + footer <= bounds.bottom);
    assert.equal(layout.fullHeight, 4 * BUBBLE_STEP + STACK_HEIGHT);
  }
});
check('Top unfolds down; bottom unfolds up with the front bubble anchored', () => {
  for (const fraction of [0, 1]) {
    const saved = { edge: 'left' as const, fraction };
    const stack = railLayout(saved, desktop, true, 5, footer);
    const expanded = railLayout(saved, desktop, false, 5, footer);
    assert.equal(expanded.upward, fraction === 1);
    assert.equal(expanded.y + (expanded.upward ? 4 * BUBBLE_STEP : 0), stack.y);
    assert.equal(expanded.scrollable, false);
  }
});
check('Short viewports use a scrollable list rather than hiding agents', () => {
  const layout = railLayout(DEFAULT_POSITION, keyboard, false, 5, footer);
  assert.equal(layout.scrollable, true);
  assert.ok(layout.height < layout.fullHeight);
  assert.ok(layout.height >= STACK_HEIGHT);
});
check('Each gathering animation is reachable and immediate repeats are excluded', () => {
  for (const previous of [null, ...GATHER_STYLES]) {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const next = nextGatherStyle(previous, i / 100);
      assert.notEqual(next, previous);
      seen.add(next);
    }
    assert.deepEqual([...seen].sort(), GATHER_STYLES.filter(style => style !== previous).sort());
  }
});
check('Animation choice handles random boundary samples', () => {
  for (const sample of [-1, 0, 0.999999, 1]) assert.ok(GATHER_STYLES.includes(nextGatherStyle(null, sample)));
});
check('Expanded dragging preserves rows and exact vertical landing across six-agent layouts', () => {
  for (const bounds of [desktop, phone, keyboard]) for (const upward of [true, false]) for (const fraction of [0, 0.3, 0.8, 1]) {
    const layout = railLayout({ edge: 'right', fraction, upward }, bounds, false, 6, footer);
    for (const dy of [-1000, -90, 0, 75, 1000]) {
      const point = moveRail(120, layout.y + dy, bounds, layout.height, footer);
      const saved = settleRail(point.x, point.y, bounds, footer, layout, false);
      const restored = railLayout(readRailPosition(JSON.stringify(saved)), bounds, false, 6, footer);
      assert.equal(restored.upward, upward, 'no row flip on release');
      assert.ok(Math.abs(restored.y - point.y) < 0.00001, 'no vertical jump on release');
      assert.ok(point.y >= bounds.top && point.y + layout.height + footer <= bounds.bottom);
    }
  }
});
check('Dragging is one-to-one away from bounds and collapsed movement resets expansion direction', () => {
  assert.deepEqual(moveRail(300 + 42, 100 + 30, desktop, 484, 38), { x: 342, y: 130 });
  assert.equal(settleRail(300, 100, desktop, footer, { height: STACK_HEIGHT, upward: true }, true).upward, undefined);
});
check('Floating panel stays inside the viewport and chooses the inward side', () => {
  for (const bounds of [desktop, phone, keyboard]) for (const x of [bounds.left, (bounds.left + bounds.right) / 2, bounds.right - RAIL_WIDTH]) for (const y of [-100, 300, 10000]) {
    const panel = floatingChatLayout(x, y, bounds);
    assert.ok(panel.left >= bounds.left && panel.left + panel.width <= bounds.right);
    assert.ok(panel.top >= bounds.top && panel.top + panel.height <= bounds.bottom);
  }
  assert.equal(floatingChatLayout(desktop.left, 200, desktop).side, 'right');
  assert.equal(floatingChatLayout(desktop.right - RAIL_WIDTH, 200, desktop).side, 'left');
  const first = floatingChatLayout(100, 100, desktop), next = floatingChatLayout(130, 125, desktop);
  assert.equal(next.left - first.left, 30); assert.equal(next.top - first.top, 25);
});
console.log(`PASS: ${checks} focused motion/position groups. Pure tests only; no browser, database, or external calls.`);
