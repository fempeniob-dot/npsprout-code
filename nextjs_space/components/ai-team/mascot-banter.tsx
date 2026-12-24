'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { MotionValue } from 'framer-motion';
import { getAiAgent } from '@/lib/ai-team/agents';
import type { BanterLine } from '@/lib/ai-team/banter';
import styles from './agent-rail.module.css';

/** Outside the scrollable mascot list so a short viewport never clips the speech. */
export function MascotBanter({ line, root, x, y, collapsed, onDismiss }: {
  line: BanterLine; root: RefObject<HTMLElement>; x: MotionValue<number>; y: MotionValue<number>;
  collapsed: boolean; onDismiss: () => void;
}) {
  const speech = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => {
      const rail = root.current;
      const bubble = rail?.querySelector<HTMLElement>(`[data-agent-bubble="${line.speaker}"]`);
      const box = speech.current;
      if (!rail || !bubble || !box) return;
      const rect = bubble.getBoundingClientRect(), origin = rail.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = (viewport?.offsetLeft || 0) + 8, top = (viewport?.offsetTop || 0) + 8;
      const right = left + (viewport?.width || window.innerWidth) - 16;
      const bottom = top + (viewport?.height || window.innerHeight) - 16;
      box.style.width = `${Math.min(232, right - left)}px`;
      const width = box.offsetWidth, height = box.offsetHeight;
      const target = rect.left + rect.width / 2 < (left + right) / 2 ? rect.right + 12 : rect.left - width - 12;
      box.style.left = `${Math.max(left, Math.min(target, right - width)) - origin.left}px`;
      box.style.top = `${Math.max(top, Math.min(rect.top, bottom - height)) - origin.top}px`;
      box.style.visibility = 'visible';
    };
    update();
    // Follow the finite stack/unstack spring too (the rail itself may stay still).
    let frame = 0;
    const until = performance.now() + 1100;
    const follow = () => { update(); if (performance.now() < until) frame = requestAnimationFrame(follow); };
    frame = requestAnimationFrame(follow);
    const offX = x.on('change', update), offY = y.on('change', update);
    root.current?.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);
    const rail = root.current;
    return () => { cancelAnimationFrame(frame); offX(); offY(); rail?.removeEventListener('scroll', update, true); window.removeEventListener('resize', update); window.visualViewport?.removeEventListener('resize', update); };
  }, [line, root, x, y, collapsed]);
  return <div ref={speech} className={styles.banter} style={{ visibility: 'hidden' }} data-mascot-banter={line.speaker}>
    <div className={styles.banterHeading}><strong>{getAiAgent(line.speaker).name}</strong><span>Just for fun</span><button type="button" onClick={onDismiss} aria-label="Dismiss character dialogue">×</button></div>
    <p>{line.text}</p>
  </div>;
}
