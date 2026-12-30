'use client';
// A page as visitors see it now, drawn at a computer's width and made to fit. Its scripts are off, so
// looking at it counts no visit and sends nothing.
import { useEffect, useRef, useState } from 'react';

const PHONE = 390, COMPUTER = 1280, NARROW = 700;

export default function LiveFrame({ src, title, asPhone = false }: { src: string; title: string; asPhone?: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const width = asPhone || (size.width > 0 && size.width < NARROW) ? PHONE : Math.max(COMPUTER, size.width), scale = size.width ? Math.min(1, size.width / width) : 1;
  return <div ref={stage} className="relative min-h-[220px] flex-1 overflow-hidden rounded-[14px] border border-[#e7e1d6] bg-white">
    <iframe title={title} src={src} sandbox="allow-same-origin" className="absolute top-0 origin-top-left border-0 bg-white"
      style={{ left: Math.max(0, (size.width - width * scale) / 2), width, height: size.height ? size.height / scale : '100%', transform: `scale(${scale})` }} />
  </div>;
}
