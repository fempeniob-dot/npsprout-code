'use client';
import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { getReferenceDesign } from '@/lib/website-reference-designs';
import { imageAdjustStyle, type ImageMeta } from '@/lib/website-section-styles';
import styles from './reference-practice.module.css';
export function ReferencePracticeHero({design,color,image,practiceName,title,subtitle,actions,imageControl,caption,meta}:{design:string;color:string;image?:string|null;practiceName:string;title:ReactNode;subtitle:ReactNode;actions:ReactNode;imageControl?:ReactNode;caption?:ReactNode;meta?:ImageMeta|null}) {
 const [failed,setFailed]=useState<string|null>(null);
 const d=getReferenceDesign(design); if(!d)return null;
 return <section className={`${styles.hero} ${styles[d.id]}`} data-reference-design={d.id} style={{'--ref-ink':color,'--ref-bg':d.background,'--ref-accent':d.accent} as React.CSSProperties}>
  <div className={styles.composition}>
   <div className={styles.copy}><p className={styles.eyebrow}>{practiceName} <span>/ Mental health care</span></p><div className={styles.title}>{title}</div><div className={styles.subtitle}>{subtitle}</div><div className={styles.actions}>{actions}</div></div>
   <div className={`${styles.visual} wb-img-slot`}><div className={styles.photo}>{image&&image!==failed?<Image src={image} alt={`Illustrative ${d.name.toLowerCase()} setting for mental health care`} fill sizes="(max-width: 700px) 100vw, 60vw" className="object-cover" style={imageAdjustStyle(meta)} onError={()=>setFailed(image)}/>:<div className={styles.fallback}/>}</div>{imageControl&&<div className={styles.control}>{imageControl}</div>}{caption!==''&&<p className={styles.caption}>{caption===undefined?'A considered place to begin.':caption}</p>}</div>
  </div>
  <div className={styles.path}><span>01 <b>Explore your options</b></span><span>02 <b>Get to know the practice</b></span><span>03 <b>Take your next step</b></span></div>
 </section>;
}
