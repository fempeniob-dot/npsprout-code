// Shared, browser-independent geometry and motion rules for the member bubble rail.
export const RAIL_WIDTH = 72;
export const STACK_HEIGHT = 74;
export const BUBBLE_STEP = 82;
export const DRAG_THRESHOLD = 3;
export const RAIL_SPRING = { type: 'spring' as const, stiffness: 210, damping: 25, mass: 1.05 };
export const SNAP_SPRING = { type: 'spring' as const, stiffness: 290, damping: 29, mass: 0.85 };
export const GATHER_STYLES = ['huddle', 'jelly', 'shiver', 'peek'] as const;
export type GatherStyle = typeof GATHER_STYLES[number];
export type RailPosition = { edge: 'left' | 'right'; fraction: number; upward?: boolean };
export type RailBounds = { left: number; top: number; right: number; bottom: number };
export const DEFAULT_POSITION: RailPosition = { edge: 'right', fraction: 1 };
export const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max));

export function readRailPosition(raw: string | null): RailPosition {
  try {
    const value = JSON.parse(raw || 'null');
    if ((value?.edge === 'left' || value?.edge === 'right') && typeof value.fraction === 'number' && Number.isFinite(value.fraction)) {
      return { edge: value.edge, fraction: clamp(value.fraction, 0, 1), ...(typeof value.upward === 'boolean' ? { upward: value.upward } : {}) };
    }
  } catch { /* A stale/blocked preference must not prevent navigation. */ }
  return { ...DEFAULT_POSITION };
}

export function railAnchor(position: RailPosition, bounds: RailBounds, footer: number) {
  const maxY = Math.max(bounds.top, bounds.bottom - STACK_HEIGHT - footer);
  return {
    x: position.edge === 'left' ? bounds.left : Math.max(bounds.left, bounds.right - RAIL_WIDTH),
    y: bounds.top + (maxY - bounds.top) * position.fraction,
  };
}

export function snapRail(x: number, y: number, bounds: RailBounds, footer: number): RailPosition {
  const maxY = Math.max(bounds.top, bounds.bottom - STACK_HEIGHT - footer);
  return {
    edge: x + RAIL_WIDTH / 2 < (bounds.left + bounds.right) / 2 ? 'left' : 'right',
    fraction: maxY === bounds.top ? 0 : clamp((y - bounds.top) / (maxY - bounds.top), 0, 1),
  };
}

export function railLayout(position: RailPosition, bounds: RailBounds, collapsed: boolean, count: number, footer: number, bottomPadding = 0) {
  const anchor = railAnchor(position, bounds, footer);
  const fullHeight = Math.max(STACK_HEIGHT, (count - 1) * BUBBLE_STEP + STACK_HEIGHT + bottomPadding);
  const height = collapsed ? STACK_HEIGHT : Math.min(fullHeight, Math.max(STACK_HEIGHT, bounds.bottom - bounds.top - footer));
  const upward = position.upward ?? (anchor.y > (bounds.top + bounds.bottom - footer - STACK_HEIGHT) / 2);
  const y = collapsed ? anchor.y : clamp(upward ? anchor.y - height + STACK_HEIGHT : anchor.y, bounds.top, bounds.bottom - height - footer);
  return { ...anchor, y, height, fullHeight, upward, scrollable: !collapsed && height < fullHeight };
}

/** Drag the rendered rail, not its collapsed anchor. Preserve row direction on release. */
export function moveRail(x: number, y: number, bounds: RailBounds, height: number, footer: number) {
  return { x: clamp(x, bounds.left, bounds.right - RAIL_WIDTH), y: clamp(y, bounds.top, bounds.bottom - height - footer) };
}
export function settleRail(x: number, y: number, bounds: RailBounds, footer: number, layout: { height: number; upward: boolean }, collapsed: boolean): RailPosition {
  const point = moveRail(x, y, bounds, layout.height, footer);
  const anchorY = point.y + (!collapsed && layout.upward ? layout.height - STACK_HEIGHT : 0);
  return { ...snapRail(point.x, anchorY, bounds, footer), ...(!collapsed ? { upward: layout.upward } : {}) };
}

/** Floating chat shares the rail's motion without a React render per pointer event. */
export function floatingChatLayout(x: number, bubbleY: number, bounds: RailBounds) {
  const gap = 12;
  const width = Math.min(400, Math.max(0, bounds.right - bounds.left - RAIL_WIDTH - gap));
  const height = Math.min(680, Math.max(0, bounds.bottom - bounds.top));
  const rightSpace = bounds.right - x - RAIL_WIDTH - gap;
  const leftSpace = x - bounds.left - gap;
  const side = rightSpace >= width || rightSpace > leftSpace ? 'right' : 'left';
  return {
    left: clamp(side === 'right' ? x + RAIL_WIDTH + gap : x - width - gap, bounds.left, bounds.right - width),
    top: clamp(bubbleY - 40, bounds.top, bounds.bottom - height), width, height, side,
  };
}

// Randomness is supplied by an interaction, never during server rendering.
export function nextGatherStyle(previous: GatherStyle | null, random: number): GatherStyle {
  const choices = GATHER_STYLES.filter(style => style !== previous);
  return choices[Math.floor(clamp(random, 0, 0.999999) * choices.length)];
}

export function isRailDrag(dx: number, dy: number) {
  return Math.hypot(dx, dy) >= DRAG_THRESHOLD;
}
