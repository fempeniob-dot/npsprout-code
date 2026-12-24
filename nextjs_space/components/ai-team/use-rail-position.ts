'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { animate, useMotionValue } from 'framer-motion';
import { DEFAULT_POSITION, isRailDrag, moveRail, settleRail, railLayout, readRailPosition, RAIL_SPRING, SNAP_SPRING, type RailBounds, type RailPosition } from '@/lib/ai-team/bubble-motion';

export function useRailPosition(userId: string, collapsed: boolean, open: boolean, count: number, footer: number, reduced: boolean, fixedDock = false) {
  const root = useRef<HTMLElement>(null);
  const [bounds, setBounds] = useState<RailBounds>({ left: 16, top: 20, right: 88, bottom: 160 });
  const [position, setPosition] = useState<RailPosition>(DEFAULT_POSITION);
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [mobileMoved, setMobileMoved] = useState(false);
  const [release, setRelease] = useState(0);
  useEffect(() => { setMobileMoved(false); }, [open, userId]);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const suppressClick = useRef(false);
  const pointer = useRef<{ id: number; clientX: number; clientY: number; x: number; y: number; moved: boolean } | null>(null);
  const key = `np:agent-rail-position:${userId}`;
  const mobileChat = open && bounds.right - bounds.left < 740;
  // Keep the mobile composer clear temporarily, without overwriting the parked spot.
  const displayed = fixedDock ? { edge: 'right' as const, fraction: 0, upward: false } : mobileChat && !mobileMoved ? { ...position, fraction: 1 } : position;
  const layout = railLayout(displayed, bounds, collapsed, count, footer, fixedDock ? 16 : 0);
  const initialized = useRef(false);
  const immediate = useRef(false);

  useEffect(() => {
    try { setPosition(readRailPosition(localStorage.getItem(key))); } catch { setPosition(DEFAULT_POSITION); }
    const measure = () => {
      const viewport = window.visualViewport;
      const style = root.current ? getComputedStyle(root.current) : null;
      const safe = (name: string) => parseFloat(style?.getPropertyValue(name) || '0') || 0;
      const left = viewport?.offsetLeft || 0;
      const top = viewport?.offsetTop || 0;
      setBounds({
        left: left + Math.max(16, safe('--safe-left') + 8),
        top: top + Math.max(fixedDock && !open ? 72 : 20, safe('--safe-top') + 10),
        right: left + (viewport?.width || window.innerWidth) - Math.max(16, safe('--safe-right') + 8),
        bottom: top + (viewport?.height || window.innerHeight) - Math.max(12, safe('--safe-bottom') + 8),
      });
    };
    measure();
    setReady(true);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('scroll', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('scroll', measure);
      x.stop(); y.stop();
    };
  }, [key, x, y, fixedDock, open]);

  useEffect(() => {
    if (!ready || dragging) return;
    const instant = !initialized.current || reduced;
    initialized.current = true;
    const transition = instant ? { duration: 0 } : immediate.current ? SNAP_SPRING : RAIL_SPRING;
    immediate.current = false;
    const horizontal = animate(x, layout.x, transition);
    const vertical = animate(y, layout.y, transition);
    return () => { horizontal.stop(); vertical.stop(); };
  }, [ready, dragging, layout.x, layout.y, reduced, x, y, release]);

  const save = useCallback((next: RailPosition) => {
    immediate.current = true;
    setPosition(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* Optional local preference. */ }
  }, [key]);

  function pointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || pointer.current) return;
    // Freeze any settling spring at the exact grabbed position.
    x.stop(); y.stop();
    suppressClick.current = false;
    pointer.current = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY, x: x.get(), y: y.get(), moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    if (!start.moved && !isRailDrag(dx, dy)) return;
    if (!start.moved) { start.moved = true; x.stop(); y.stop(); setDragging(true); }
    event.preventDefault();
    suppressClick.current = true;
    const point = moveRail(start.x + dx, start.y + dy, bounds, layout.height, footer);
    x.set(point.x);
    y.set(point.y);
  }
  function pointerEnd(event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    pointer.current = null;
    setRelease(n => n + 1);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (start.moved) {
      suppressClick.current = true;
      if (!cancelled) {
        if (mobileChat) setMobileMoved(true);
        save(settleRail(x.get(), y.get(), bounds, footer, layout, collapsed));
      }
      setDragging(false);
    }
  }
  function moveWithKeyboard(keyName: string) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(keyName)) return false;
    if (mobileChat) setMobileMoved(true);
    if (keyName === 'ArrowLeft' || keyName === 'ArrowRight') {
      save({ ...position, edge: keyName === 'ArrowLeft' ? 'left' : 'right' });
    } else {
      save(settleRail(x.get(), y.get() + (keyName === 'ArrowUp' ? -40 : 40), bounds, footer, layout, collapsed));
    }
    return true;
  }
  return { root, x, y, bounds, ready, dragging, suppressClick, layout, edge: displayed.edge, pointerDown, pointerMove, pointerEnd, moveWithKeyboard };
}
