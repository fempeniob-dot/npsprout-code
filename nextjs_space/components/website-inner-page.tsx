'use client';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { pageAddress, visiblePages, type ArchitecturePage, type WebsiteArchitecture } from '@/lib/website-architecture';
import styles from './website-architecture.module.css';

export function WebsiteInnerPage({ page, architecture, base, color, image, providerImage, practiceName, booking }: { page: ArchitecturePage; architecture: WebsiteArchitecture; base: string; color: string; image?: string | null; providerImage?: string | null; practiceName: string; booking?: string | null }) {
 const pages = visiblePages(architecture), children = pages.filter(p => p.parentId === page.id), parent = pages.find(p => p.id === page.parentId);
 const contact = pages.find(p => p.kind === 'contact');
 const target = booking || (contact ? pageAddress(base, contact.slug) : base);
 const photo = page.kind === 'about' ? providerImage || image : image;
 return <main className={styles.innerPage} style={{ '--arch-accent': color } as React.CSSProperties} data-page-slug={page.slug}>
   <div className={styles.pageIntro}>
    <div className={styles.introCopy}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}><a href={base}>Home</a><span>/</span>{parent && <><a href={pageAddress(base,parent.slug)}>{parent.title}</a><span>/</span></>}<span aria-current="page">{page.title}</span></nav>
      <p className={styles.kicker}>{practiceName} / {page.title}</p>
      <h1>{page.headline || page.title}</h1><p className={styles.lead}>{page.description}</p>
      {page.kind !== 'contact' && <a href={target} className={styles.primaryLink} {...(booking ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>Ask about an appointment <ArrowRight size={17} /></a>}
    </div>
    {photo && <div className={styles.introPhoto}><Image src={photo} alt={page.kind === 'about' && providerImage ? `${practiceName} clinician` : 'Calm setting, illustrative practice imagery'} fill sizes="(max-width: 800px) 100vw, 35vw" className="object-cover" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /></div>}
   </div>
   <div className={styles.pageContent}>
     <article className={styles.article}>{page.blocks.map((block,i) => <section key={i}><h2>{block.heading}</h2>{block.body.split(/\n\n+/).map((paragraph,n) => <p key={n}>{paragraph}</p>)}</section>)}</article>
     <aside className={styles.aside}><p className={styles.kicker}>A next step that fits you</p><h2>Questions are welcome.</h2><p>Contact the practice to confirm services, availability and fees before making a decision.</p><a href={target} className={styles.textLink} {...(booking ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>Start a conversation <ArrowRight size={16} /></a>{parent && <a href={pageAddress(base,parent.slug)} className={styles.textLink}>Explore {parent.title.toLowerCase()} <ArrowRight size={16} /></a>}</aside>
   </div>
   {!!children.length && <section className={styles.childSection}><p className={styles.kicker}>Explore {page.title.toLowerCase()}</p><h2>Find the information you need.</h2><div className={styles.childGrid}>{children.map(child => <a key={child.id} href={pageAddress(base,child.slug)}><h3>{child.title}</h3><p>{child.description}</p><span>Explore <ArrowRight size={16} /></span></a>)}</div></section>}
 </main>;
}
