'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { cn } from '@/lib/utils';

interface GlidePillProps {
  /** Positioned (relative) element that contains the items and this pill. */
  containerRef: RefObject<HTMLElement | null>;
  /** Items the pill can glide to (matched with closest()). */
  itemSelector: string;
  /** Where the pill rests when nothing is hovered/focused. Hidden when no match. */
  activeSelector?: string;
  className?: string;
}

/**
 * A single highlight that glides between items on hover / keyboard focus and settles back on the
 * active item — the anchor-positioned pill from the reference clip, positioned with JS so it works
 * in every browser and across wrapped (multi-row) layouts. Sets `data-glide-ready` on the container
 * while it is resting on an item so the active item can drop its own background.
 */
export function GlidePill({ containerRef, itemSelector, activeSelector, className }: GlidePillProps) {
  const pillRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const pill = pillRef.current;
    if (!container || !pill) return;

    let target: HTMLElement | null = null; // hovered / focused item
    let frame = 0;

    const findActive = () =>
      activeSelector ? (container.querySelector(activeSelector) as HTMLElement | null) : null;

    const place = () => {
      frame = 0;
      const el = target && container.contains(target) ? target : findActive();
      const c = container.getBoundingClientRect();
      const r = el?.getBoundingClientRect();
      if (!el || !r || r.width === 0 || r.height === 0 || container.offsetWidth === 0) {
        pill.dataset.visible = 'false';
        delete container.dataset.glideReady;
        return;
      }
      // Undo any scale transform on an ancestor (e.g. a dialog zooming in) so offsets stay exact.
      const scale = c.width / container.offsetWidth || 1;
      const x = (r.left - c.left) / scale - container.clientLeft + container.scrollLeft;
      const y = (r.top - c.top) / scale - container.clientTop + container.scrollTop;
      const wasHidden = pill.dataset.visible !== 'true';
      if (wasHidden) pill.dataset.instant = 'true';
      pill.style.transform = `translate(${x}px, ${y}px)`;
      pill.style.width = `${r.width / scale}px`;
      pill.style.height = `${r.height / scale}px`;
      pill.dataset.visible = 'true';
      container.dataset.glideReady = '';
      if (wasHidden) requestAnimationFrame(() => delete pill.dataset.instant);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };

    const itemFrom = (node: EventTarget | null) => {
      const el = node instanceof Element ? (node.closest(itemSelector) as HTMLElement | null) : null;
      return el && container.contains(el) ? el : null;
    };
    const onOver = (e: Event) => {
      const el = itemFrom(e.target);
      if (el !== target) {
        target = el; // null (e.g. hovering a card between items) settles back on the active item
        schedule();
      }
    };
    const onLeave = () => {
      if (container.contains(document.activeElement) && itemFrom(document.activeElement)) {
        target = itemFrom(document.activeElement);
      } else {
        target = null;
      }
      schedule();
    };
    const onFocusOut = (e: FocusEvent) => {
      if (!container.contains(e.relatedTarget as Node | null)) {
        target = null;
        schedule();
      }
    };

    container.addEventListener('pointerover', onOver);
    container.addEventListener('focusin', onOver);
    container.addEventListener('pointerleave', onLeave);
    container.addEventListener('focusout', onFocusOut);

    const ro = new ResizeObserver(schedule);
    ro.observe(container);
    const mo = new MutationObserver((records) => {
      if (records.some((rec) => rec.target !== pill)) schedule();
    });
    mo.observe(container, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-state', 'aria-current', 'class', 'hidden'],
    });
    window.addEventListener('resize', schedule);
    document.fonts?.ready.then(schedule).catch(() => {});
    schedule();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      container.removeEventListener('pointerover', onOver);
      container.removeEventListener('focusin', onOver);
      container.removeEventListener('pointerleave', onLeave);
      container.removeEventListener('focusout', onFocusOut);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', schedule);
      delete container.dataset.glideReady;
    };
  }, [containerRef, itemSelector, activeSelector]);

  return <span ref={pillRef} aria-hidden="true" data-visible="false" className={cn('glide-pill', className)} />;
}
