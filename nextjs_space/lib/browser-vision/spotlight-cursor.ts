'use client';

/**
 * Visible on-page Spotlight Cursor overlay for live in-app agent execution.
 * - Glides smoothly to the target element on the user's CURRENT visible page.
 * - Draws a glowing highlight ring + floating action pill + click ripple.
 * - Uses `pointer-events: none` and `data-agent-private` / `data-page-agent-ignore`
 *   so it never blocks user clicks or confuses @page-agent/core indexing.
 */
export class SpotlightCursor {
  private root: HTMLDivElement | null = null;
  private ring: HTMLDivElement | null = null;
  private cursor: HTMLDivElement | null = null;
  private pill: HTMLDivElement | null = null;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;

  private ensureMounted() {
    if (this.root && this.root.isConnected) return;
    if (typeof document === 'undefined' || !document.body) return;

    const root = document.createElement('div');
    root.setAttribute('data-agent-private', 'true');
    root.setAttribute('data-page-agent-ignore', 'true');
    root.setAttribute('aria-hidden', 'true');
    root.style.cssText =
      'position:fixed;inset:0;z-index:2147483640;pointer-events:none;overflow:hidden;';

    const ring = document.createElement('div');
    ring.style.cssText = [
      'position:fixed',
      'left:0',
      'top:0',
      'width:0',
      'height:0',
      'opacity:0',
      'border:2.5px solid #15803d',
      'border-radius:10px',
      'box-shadow:0 0 0 4px rgba(21,128,61,0.18), 0 0 22px rgba(21,128,61,0.28)',
      'transition:left 260ms cubic-bezier(.22,1,.36,1), top 260ms cubic-bezier(.22,1,.36,1), width 260ms cubic-bezier(.22,1,.36,1), height 260ms cubic-bezier(.22,1,.36,1), opacity 180ms ease',
      'pointer-events:none',
    ].join(';');

    const cursor = document.createElement('div');
    cursor.style.cssText = [
      'position:fixed',
      'left:0',
      'top:0',
      'width:24px',
      'height:24px',
      'opacity:0',
      'transform:translate(-2px,-2px)',
      'transition:left 300ms cubic-bezier(.22,1,.36,1), top 300ms cubic-bezier(.22,1,.36,1), opacity 180ms ease',
      'pointer-events:none',
      'filter:drop-shadow(0 2px 6px rgba(0,0,0,0.32))',
    ].join(';');
    cursor.innerHTML =
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M5 3L19 10.5L12.2 12.6L9.8 19.5L5 3Z" fill="#15803d" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>' +
      '</svg>';

    const pill = document.createElement('div');
    pill.style.cssText = [
      'position:fixed',
      'left:0',
      'top:0',
      'opacity:0',
      'max-width:260px',
      'padding:4px 10px',
      'border-radius:999px',
      'background:#14362a',
      'color:#ffffff',
      'font:600 11.5px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif',
      'white-space:nowrap',
      'overflow:hidden',
      'text-overflow:ellipsis',
      'box-shadow:0 6px 18px rgba(0,0,0,0.2)',
      'transition:left 260ms cubic-bezier(.22,1,.36,1), top 260ms cubic-bezier(.22,1,.36,1), opacity 180ms ease',
      'pointer-events:none',
    ].join(';');

    root.append(ring, cursor, pill);
    document.body.appendChild(root);
    this.root = root;
    this.ring = ring;
    this.cursor = cursor;
    this.pill = pill;
  }

  /** Glide spotlight & cursor to a target element with a short action label. */
  async moveTo(el: HTMLElement, label: string, tone: 'normal' | 'warn' | 'error' = 'normal') {
    this.ensureMounted();
    if (!this.ring || !this.cursor || !this.pill) return;
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }

    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    } catch {
      /* ignore */
    }
    await new Promise((r) => setTimeout(r, 90));

    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;

    const accent = tone === 'error' ? '#b91c1c' : tone === 'warn' ? '#b45309' : '#15803d';
    const glow =
      tone === 'error'
        ? 'rgba(185,28,28,0.22)'
        : tone === 'warn'
        ? 'rgba(180,83,9,0.22)'
        : 'rgba(21,128,61,0.18)';

    this.ring.style.borderColor = accent;
    this.ring.style.boxShadow = `0 0 0 4px ${glow}, 0 0 22px ${glow}`;
    this.ring.style.left = `${Math.max(2, r.left - 5)}px`;
    this.ring.style.top = `${Math.max(2, r.top - 5)}px`;
    this.ring.style.width = `${r.width + 10}px`;
    this.ring.style.height = `${r.height + 10}px`;
    this.ring.style.opacity = '1';

    const cx = Math.min(window.innerWidth - 28, Math.max(4, r.left + r.width / 2));
    const cy = Math.min(window.innerHeight - 28, Math.max(4, r.top + r.height / 2));
    this.cursor.style.left = `${cx}px`;
    this.cursor.style.top = `${cy}px`;
    this.cursor.style.opacity = '1';

    const path = this.cursor.querySelector('path');
    if (path) path.setAttribute('fill', accent);

    this.pill.textContent = label;
    this.pill.style.background = accent === '#15803d' ? '#14362a' : accent;
    const pillLeft = Math.min(window.innerWidth - 270, Math.max(8, r.left));
    const pillTop = r.top > 36 ? r.top - 32 : Math.min(window.innerHeight - 36, r.bottom + 10);
    this.pill.style.left = `${pillLeft}px`;
    this.pill.style.top = `${pillTop}px`;
    this.pill.style.opacity = '1';
  }

  /** Pulse a crisp click ripple at the element's center. */
  ripple(el: HTMLElement) {
    this.ensureMounted();
    if (!this.root) return;
    const r = el.getBoundingClientRect();
    const dot = document.createElement('div');
    dot.style.cssText = [
      'position:fixed',
      `left:${r.left + r.width / 2 - 12}px`,
      `top:${r.top + r.height / 2 - 12}px`,
      'width:24px',
      'height:24px',
      'border-radius:999px',
      'border:2.5px solid #15803d',
      'background:rgba(21,128,61,0.2)',
      'transform:scale(0.5)',
      'opacity:0.95',
      'transition:transform 420ms ease-out, opacity 420ms ease-out',
      'pointer-events:none',
    ].join(';');
    this.root.appendChild(dot);
    requestAnimationFrame(() => {
      dot.style.transform = 'scale(2.4)';
      dot.style.opacity = '0';
    });
    setTimeout(() => dot.remove(), 460);
  }

  /** Update pill text without moving the cursor (e.g., "Saved ✓" or "Paused for approval"). */
  status(label: string, tone: 'normal' | 'warn' | 'error' = 'normal') {
    if (!this.pill) return;
    this.pill.textContent = label;
    this.pill.style.background =
      tone === 'error' ? '#b91c1c' : tone === 'warn' ? '#b45309' : '#14362a';
  }

  /** Fade out softly after completing a step or pausing. */
  fadeLater(delayMs = 1600) {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      if (this.ring) this.ring.style.opacity = '0';
      if (this.cursor) this.cursor.style.opacity = '0';
      if (this.pill) this.pill.style.opacity = '0';
    }, delayMs);
  }

  dispose() {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.root?.remove();
    this.root = null;
    this.ring = null;
    this.cursor = null;
    this.pill = null;
  }
}
