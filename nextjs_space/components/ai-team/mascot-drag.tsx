'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue } from 'framer-motion';
import { ArrowDownToLine, Columns2 } from 'lucide-react';
import { useCharacterReducedMotion } from '@/hooks/use-character-reduced-motion';
import { getAiAgent } from '@/lib/ai-team/agents';
import type { AgentId } from '@/lib/ai-team/workspace-layout';
import { hasMascotMoved, mascotDropAction, MASCOT_DROP_EVENT, type MascotOrigin, type MascotTarget } from '@/lib/ai-team/mascot-drop';
import { AgentAvatar } from './primitives';
import styles from './mascot-drag.module.css';

type Drag = { id: AgentId; origin: MascotOrigin; image: HTMLCanvasElement | null };
type Context = { active: Drag | null; begin: (event: ReactPointerEvent<HTMLElement>, id: AgentId, origin: MascotOrigin, onMove?: () => void) => void; consumeClick: () => boolean };
const DragContext = createContext<Context>({ active: null, begin() {}, consumeClick: () => false });
export const useMascotDrag = () => useContext(DragContext);

/** One pointer controller. Dragging a mascot never changes the rail position or task state. */
export default function MascotDragProvider({ children }: { children: ReactNode }) {
  const reduced = useCharacterReducedMotion();
  const [active, setActive] = useState<Drag | null>(null);
  const [target, setTarget] = useState<MascotTarget>(null);
  const [settling, setSettling] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const x = useMotionValue(0), y = useMotionValue(0);
  const suppress = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { cleanup.current?.(); if (finishTimer.current) clearTimeout(finishTimer.current); x.stop(); y.stop(); delete document.documentElement.dataset.mascotDragging; }, [x, y]);
  function begin(event: ReactPointerEvent<HTMLElement>, id: AgentId, origin: MascotOrigin, onMove?: () => void) {
    if (!event.isPrimary || event.button !== 0 || cleanup.current || settling) return;
    if (finishTimer.current) clearTimeout(finishTimer.current);
    suppress.current = false;
    const source = event.currentTarget, startX = event.clientX, startY = event.clientY, pointerId = event.pointerId;
    const box = source.getBoundingClientRect();
    const homeX = box.left + box.width / 2 - 29, homeY = box.top + Math.min(box.height, 58) / 2 - 29;
    let moved = false;
    const name = getAiAgent(id).name;
    source.setPointerCapture(pointerId);
    function hit(px: number, py: number): MascotTarget {
      // Geometry works across nested canvases, captured pointers and execution frames.
      for (const kind of ['dock', 'workspace'] as const) {
        for (const el of document.querySelectorAll<HTMLElement>(`[data-mascot-drop="${kind}"]`)) {
          const r = el.getBoundingClientRect();
          if (el.getClientRects().length && r.width && r.height && px >= r.left && px <= r.right && py >= r.top && py <= r.bottom) return kind;
        }
      }
      return null;
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      // Let a vertical touch swipe scroll the dock; horizontal drags still open panels.
      if (!moved && event.pointerType === 'touch' && origin === 'dock' && Math.abs(e.clientY - startY) > Math.abs(e.clientX - startX) && hasMascotMoved(e.clientX - startX, e.clientY - startY)) {
        onMove?.(); finish(undefined, true); return;
      }
      if (!moved && hasMascotMoved(e.clientX - startX, e.clientY - startY)) {
        moved = true; suppress.current = true; onMove?.();
        const original = source.querySelector('canvas');
        const image = original ? document.createElement('canvas') : null;
        if (image && original) { image.width = original.width; image.height = original.height; image.getContext('2d')?.drawImage(original, 0, 0); }
        document.documentElement.dataset.mascotDragging = id;
        setActive({ id, origin, image }); setSettling(false);
        setAnnouncement(`Moving ${name}. Drop into the workspace${origin === 'panel' ? ' or return to the team' : ''}. Escape cancels.`);
      }
      if (!moved) return;
      e.preventDefault();
      x.set(homeX + e.clientX - startX); y.set(homeY + e.clientY - startY);
      setTarget(hit(e.clientX, e.clientY));
    };
    const finish = (e?: PointerEvent, cancelled = false) => {
      if (e && e.pointerId !== pointerId) return;
      cleanup.current?.(); cleanup.current = null;
      if (source.hasPointerCapture(pointerId)) source.releasePointerCapture(pointerId);
      if (!moved) return;
      const destination = cancelled || !e ? null : hit(e.clientX, e.clientY);
      const action = mascotDropAction(origin, destination);
      setSettling(true); setTarget(null);
      const end = destination === 'dock' ? document.querySelector(`[data-agent-bubble="${id}"]`)?.getBoundingClientRect() : null;
      const tx = action === 'open' ? x.get() : end ? end.left : homeX;
      const ty = action === 'open' ? y.get() - (reduced ? 0 : 8) : end ? end.top : homeY;
      const spring = reduced ? { duration: 0 } : { type: 'spring' as const, stiffness: 390, damping: 19, mass: 0.65 };
      animate(x, tx, spring); animate(y, ty, spring);
      if (action) window.dispatchEvent(new CustomEvent(MASCOT_DROP_EVENT, { detail: { id, action } }));
      setAnnouncement(action === 'open' ? `${name} added to the workspace.` : action === 'return' ? `${name} returned to the team. Conversation kept; any work continues.` : 'Move cancelled. Your workspace is unchanged.');
      finishTimer.current = setTimeout(() => { setActive(null); setSettling(false); suppress.current = false; delete document.documentElement.dataset.mascotDragging; }, reduced ? 80 : 420);
    };
    const up = (e: PointerEvent) => finish(e);
    const cancel = (e: PointerEvent) => finish(e, true);
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); finish(undefined, true); } };
    const blur = () => finish(undefined, true);
    const hidden = () => { if (document.hidden) blur(); };
    window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel); window.addEventListener('keydown', escape); window.addEventListener('blur', blur); document.addEventListener('visibilitychange', hidden);
    cleanup.current = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); window.removeEventListener('keydown', escape); window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', hidden); };
  }
  return <DragContext.Provider value={{ active, begin, consumeClick: () => { const value = suppress.current; suppress.current = false; return value; } }}>
    {children}
    <span className="sr-only" role="status" aria-live="polite">{announcement}</span>
    {active && createPortal(<>
      {!settling && <>
        <div data-mascot-drop="workspace" data-hot={target === 'workspace'} className={styles.workspaceTarget}><Columns2 size={22} /><strong>Open {getAiAgent(active.id).name} beside your chat</strong><span>Independent conversations. Nothing is sent automatically.</span></div>
        <div data-mascot-drop="dock" data-hot={target === 'dock'} className={styles.dockTarget}><ArrowDownToLine size={18} /><span>{active.origin === 'panel' ? 'Return to team' : 'Keep in team'}</span></div>
      </>}
      <motion.div data-mascot-ghost={active.id} className={styles.ghost} style={{ x, y }} animate={{ scale: settling ? 1 : reduced ? 1 : 1.12, rotate: reduced || settling ? 0 : -5 }} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 17 }}>
        {active.image ? <canvas width={active.image.width} height={active.image.height} ref={canvas => { if (canvas && active.image) canvas.getContext('2d')?.drawImage(active.image, 0, 0); }} style={{ width: 58, height: 58 }} /> : <AgentAvatar agent={getAiAgent(active.id)} size={58} frameless />}
      </motion.div>
    </> as unknown as Parameters<typeof createPortal>[0], document.body) as unknown as ReactNode}
  </DragContext.Provider>;
}
