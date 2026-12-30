'use client';
// On a computer, a picture dragged onto the builder or pasted opens the same card as "Add photo". Other files,
// and words, go where they always went.
import { useEffect, useRef } from 'react';

const isPicture = ({ type, name }: File) => type.startsWith('image/') || (!type && /\.hei[cf]$/i.test(name));

export function useDroppedPhoto(on: boolean, choose: (file: File) => void) {
  const latest = useRef(choose);
  latest.current = choose;
  useEffect(() => {
    if (!on) return;
    /** The pictures, when pictures are all there is. Taken before the conversation sees them. */
    const take = (event: Event, data: DataTransfer | null | undefined) => {
      const files = Array.from(data?.files || []);
      if (!files.length || !files.every(isPicture)) return;
      event.preventDefault(); event.stopPropagation();
      latest.current(files[0]);
    };
    const paste = (event: Event) => take(event, (event as ClipboardEvent).clipboardData);
    const drop = (event: Event) => take(event, (event as DragEvent).dataTransfer);
    // The preview is a page of its own, and would open a dropped file in itself, so it lets the drag through.
    const frames = (value: string) => document.querySelectorAll<HTMLIFrameElement>('[data-website-builder] iframe').forEach(frame => { frame.style.pointerEvents = value; });
    const over = (event: Event) => {
      const data = (event as DragEvent).dataTransfer;
      if (!data?.types?.includes('Files')) return;
      const items = Array.from(data.items || []);
      // Only for what may be a picture. Another file is left exactly as before.
      if (!items.length || items.every(item => !item.type || item.type.startsWith('image/'))) frames('none');
      // Kept from the conversation, which would otherwise offer to attach the picture and then never hear of it.
      // A drag does not tell the name yet, so a file of no known type may still turn out to be a picture.
      if (items.length && items.every(item => !item.type || item.type.startsWith('image/'))) { event.preventDefault(); event.stopPropagation(); }
    };
    const end = () => frames('');
    const left = (event: Event) => { if (!(event as DragEvent).relatedTarget) end(); };
    const listen: [string, (event: Event) => void][] = [['paste', paste], ['drop', drop], ['dragenter', over], ['dragover', over], ['dragleave', left], ['dragend', end], ['drop', end]];
    for (const [name, handler] of listen) window.addEventListener(name, handler, true);
    return () => { end(); for (const [name, handler] of listen) window.removeEventListener(name, handler, true); };
  }, [on]);
}
