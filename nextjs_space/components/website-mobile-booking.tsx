'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar } from 'lucide-react';
import { recordWebsiteActivity } from './website-activity';
import styles from './website-brand.module.css';

// Escape template containment while staying inside the preview iframe's own document.
export function WebsiteMobileBooking({ href, color, token }: { href:string; color:string; token?:string | null }) {
  const marker = useRef<HTMLSpanElement>(null);
  const lastClick = useRef(0);
  const [body, setBody] = useState<HTMLElement | null>(null);
  useEffect(() => { setBody(marker.current?.ownerDocument.body || null); }, []);
  return <><span hidden ref={marker} data-mobile-booking="enabled" />{body && createPortal(
    <a href={href} target="_blank" rel="noopener noreferrer" className={styles.stickyBooking} style={{ color }} onClick={event => {
      if (!event.isTrusted || Date.now() - lastClick.current < 800) return;
      lastClick.current = Date.now(); recordWebsiteActivity(token, 'booking');
    }}><Calendar className="h-4 w-4 shrink-0" />Book an appointment</a> as Parameters<typeof createPortal>[0], body
  )}</>;
}
