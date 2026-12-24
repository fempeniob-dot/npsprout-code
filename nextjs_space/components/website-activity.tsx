'use client';
import { useEffect, useRef } from 'react';
export function recordWebsiteActivity(token:string | null | undefined, event:string) {
  if (!token || navigator.doNotTrack === '1' || (navigator as Navigator & { globalPrivacyControl?:boolean }).globalPrivacyControl) return;
  void fetch('/api/website-metrics/collect', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ token,event }), keepalive:true }).then(response => { if (!response.ok) console.error('Website activity was not recorded:', response.status); }).catch(error => console.error('Website activity:', error));
}
export function WebsiteActivity({ token, bookingLinks }: { token?:string | null; bookingLinks: (string | null | undefined)[] }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const viewed = useRef<string | null>(null);
  const links = bookingLinks.filter(Boolean).join('|');
  useEffect(() => {
    if (!token || navigator.doNotTrack === '1' || (navigator as Navigator & { globalPrivacyControl?:boolean }).globalPrivacyControl) return;
    const root = anchor.current?.parentElement; if (!root) return;
    let last = 0;
    const send = (event:string) => recordWebsiteActivity(token, event);
    if (viewed.current !== token) { viewed.current = token; send('views'); }
    const click = (event:MouseEvent) => {
      if (!event.isTrusted) return;
      const target = event.target as Element;
      const a = target.closest('a'); if (!a || !root.contains(a)) return;
      const href = a.getAttribute('href') || '';
      const kind = href.startsWith('tel:') ? 'phone' : href.startsWith('mailto:') || href === '#contact' ? 'contact' : links.split('|').includes(href) ? 'booking' : '';
      if (!kind || Date.now()-last < 800) return; last = Date.now(); send(kind);
    };
    root.addEventListener('click',click); return () => root.removeEventListener('click',click);
  }, [token,links]);
  return <span hidden ref={anchor} />;
}
