'use client';
import { useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, ChevronDown, Menu, X, Leaf } from 'lucide-react';
import { pageAddress, visiblePages, type WebsiteArchitecture } from '@/lib/website-architecture';
import styles from './website-architecture.module.css';

export function WebsitePageNavigation({ architecture, base, active, name, logo, color, booking }: { architecture: WebsiteArchitecture; base: string; active: string; name: string; logo?: string | null; color: string; booking?: string | null }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const pages = visiblePages(architecture);
  const roots = pages.filter(p => !p.parentId && p.kind !== 'home');
  const contact = pages.find(p => p.kind === 'contact');
  return <header className={styles.header} style={{ '--arch-accent': color } as React.CSSProperties}>
    <div className={styles.navInner}>
      <a href={base} className={styles.logo} aria-label={`${name} home`} onClick={() => { setOpen(false); setExpanded(null); }}>
        {logo ? <span className="relative aspect-square w-9 bg-white"><Image src={logo} alt={`${name} logo`} fill sizes="36px" className="object-contain" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /></span> : <Leaf size={24} aria-hidden />}
        <span>{name}</span>
      </a>
      <button className={styles.menuButton} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close page menu' : 'Open page menu'}>{open ? <X /> : <Menu />}</button>
      <nav className={`${styles.nav} ${open ? styles.open : ''}`} aria-label="Website pages">
        <a className={styles.mobileHome} href={base} onClick={() => setOpen(false)}>Home</a>
        {roots.map(page => {
          const children = pages.filter(p => p.parentId === page.id);
          const selected = page.slug === active || children.some(p => p.slug === active);
          return <div className={styles.navGroup} key={page.id}>
            <div className={styles.navLabel}><a href={pageAddress(base, page.slug)} aria-current={page.slug === active ? 'page' : undefined} data-active={selected || undefined} onClick={() => { setOpen(false); setExpanded(null); }}>{page.title}</a>
              {!!children.length && <button type="button" aria-label={`Show ${page.title} pages`} aria-expanded={expanded === page.id} onClick={() => setExpanded(expanded === page.id ? null : page.id)} onKeyDown={e => { if (e.key === 'Escape') setExpanded(null); }}><ChevronDown size={14} /></button>}
            </div>
            {!!children.length && expanded === page.id && <div className={styles.dropdown}>{children.map(child => <a key={child.id} href={pageAddress(base, child.slug)} aria-current={child.slug === active ? 'page' : undefined} onClick={() => { setOpen(false); setExpanded(null); }}>{child.title}<ArrowUpRight size={14} /></a>)}</div>}
          </div>;
        })}
      </nav>
      {(booking || contact) && <a className={styles.book} href={booking || pageAddress(base, contact!.slug)} {...(booking ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>Get in touch <ArrowUpRight size={15} /></a>}
    </div>
  </header>;
}
