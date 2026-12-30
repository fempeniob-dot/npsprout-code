import {contrast} from './design-styles';
import {designOf} from './design-library';
import {MAX_SHEET,SCORES,type Look} from './review-scores';
export type {Look};
/** Looks at a finished page the way a visitor sees it: opens the saved page out of sight at a computer or phone width, measures it, and makes one picture of the whole page for the visual check. */
export type Device='desktop'|'phone';
export type Review={device:Device;width:number;problems:string[];facts:string[];sections:string[];image?:string;pictureNote?:string};
export const REVIEW_WIDTH:Record<Device,number>={desktop:1280,phone:390};
const cut=(s:string,n=46)=>{const t=s.replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1)+'…':t;};
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));

async function open(html:string,width:number){
 const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-same-origin');frame.setAttribute('aria-hidden','true');frame.setAttribute('data-page-agent-ignore','true');frame.tabIndex=-1;frame.title='Page check';
 Object.assign(frame.style,{position:'fixed',left:'-20000px',top:'0',width:`${width}px`,height:width<500?'844px':'900px',border:'0'});
 const loaded=new Promise<void>((ok,no)=>{const t=setTimeout(()=>no(new Error('The page took too long to open.')),12000);frame.onload=()=>{clearTimeout(t);ok();};});frame.srcdoc=html;document.body.append(frame);
 try{await loaded;const doc=frame.contentDocument;if(!doc)throw new Error('The page could not be opened for checking.');await Promise.race([doc.fonts?.ready,wait(4000)]);await Promise.race([Promise.all([...doc.images].filter(i=>i.src&&!i.complete).map(i=>new Promise(r=>{i.onload=i.onerror=r;}))),wait(4000)]);await wait(60);return {frame,doc,win:frame.contentWindow!};}catch(e){frame.remove();throw e;}
}
/** The picture tool cannot read web fonts or step numbers by itself, so write both into the hidden copy first. */
async function prepareForPicture(doc:Document){
 for(const link of [...doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href^="https://fonts.googleapis.com/"]')])try{
  const css=await (await fetch(link.href,{signal:AbortSignal.timeout(5000)})).text();const parts=css.split(/(?=\/\*[^*]*\*\/\s*@font-face)/),latin=parts.filter(x=>/^\/\*\s*latin\s*\*\//.test(x));
  const style=doc.createElement('style');style.textContent=(latin.length?latin.join('\n'):css).replace(/@import[^;]+;/g,'');doc.head.append(style);link.remove();
 }catch{/* The page still measures correctly; only the letters in the picture differ. */}
 doc.querySelectorAll<HTMLElement>('.vbd-steps ol').forEach(list=>[...list.children].forEach((li,i)=>(li as HTMLElement).style.setProperty('--step',`"${i+1}"`)));
 const fix=doc.createElement('style');fix.textContent='.vbd-steps ol>li::before{content:var(--step)!important}html,body{overflow:visible!important}';doc.head.append(fix);
 await Promise.race([doc.fonts?.ready,wait(3000)]);await wait(60);
}
/** Any CSS color as [r,g,b,a]. */
function reader(){const c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d',{willReadFrequently:true});const seen=new Map<string,number[]>();return (color:string)=>{const old=seen.get(color);if(old)return old;let out=[0,0,0,0];if(x){x.clearRect(0,0,1,1);x.fillStyle='rgba(0,0,0,0)';x.fillStyle=color;x.fillRect(0,0,1,1);const d=x.getImageData(0,0,1,1).data;out=[d[0],d[1],d[2],d[3]/255];}seen.set(color,out);return out;};}
const hex=(c:number[])=>'#'+c.slice(0,3).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const COLORS=/#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|color|oklch|oklab|lab|lch)\((?:[^()]|\([^()]*\))*\)/gi;

export function measure(doc:Document,win:Window,device:Device):{problems:string[];facts:string[];sections:string[]}{
 const problems:string[]=[],facts:string[]=[],W=doc.documentElement.clientWidth,phone=device==='phone',read=reader();
 const shown=(e:Element)=>{const s=win.getComputedStyle(e);return e.getClientRects().length>0&&s.visibility!=='hidden'&&s.opacity!=='0';};
 const closed=(e:Element)=>!!e.closest('details:not([open])')&&!e.closest('summary');
 const place=(e:Element)=>{const own=e.id?e:e.closest('[id]');return `[${own?.id||'page'}]`;};
 const texts=[...doc.querySelectorAll<HTMLElement>('h1,h2,h3,h4,p,a,li,summary,button,blockquote,span,label')].filter(e=>shown(e)&&!closed(e)&&!e.closest('.vbd-skip')&&[...e.childNodes].some(n=>n.nodeType===3&&!!(n as Text).data.trim()));
 const box=(e:Element)=>{const r=doc.createRange();r.selectNodeContents(e);return r.getBoundingClientRect();};
 /** Every solid or gradient color that may sit behind an item. A photo or drawing counts as unknown. */
 const behind=(e:Element):number[][]|null=>{let layers:number[][]=[];for(let x:Element|null=e;x;x=x.parentElement){const s=win.getComputedStyle(x);if(/url\(/.test(s.backgroundImage))return null;const list=s.backgroundImage!=='none'?(s.backgroundImage.match(COLORS)||[]).map(read).filter(c=>c[3]>0.95):[];const base=read(s.backgroundColor);if(list.length&&base[3]<0.95)layers=[...layers,...list];if(list.length)return [...layers,...list];if(base[3]>=0.95)return [...layers,base];if(base[3]>0.02)return null;}return [[255,255,255,1]];};
 let low=0;for(const e of texts){const s=win.getComputedStyle(e),size=parseFloat(s.fontSize),big=size>=24||size>=18.6&&Number(s.fontWeight)>=700,grounds=behind(e);if(!grounds)continue;const worst=Math.min(...grounds.map(g=>contrast(hex(read(s.color)),hex(g))));if(worst<(big?3:4.5)-0.05&&low++<6)problems.push(`${place(e)} words are hard to read (contrast ${worst.toFixed(1)}): "${cut(e.textContent||'')}"`);}
 const wide=[...doc.body.querySelectorAll('*')].filter(e=>!e.closest('.vbd-art,svg')&&shown(e)&&e.getBoundingClientRect().right>W+2&&e.getBoundingClientRect().width>0);if(wide.length)problems.push(`${place(wide[0])} is wider than the screen (reaches ${Math.round(wide[0].getBoundingClientRect().right)} of ${W} px)`);
 for(const e of texts){const size=parseFloat(win.getComputedStyle(e).fontSize);if(size<15.5){problems.push(`${place(e)} text is only ${Math.round(size)} px: "${cut(e.textContent||'')}"`);break;}}
 const lines=(e:Element)=>Math.max(1,Math.round(box(e).height/(parseFloat(win.getComputedStyle(e).lineHeight)||parseFloat(win.getComputedStyle(e).fontSize)*1.2)));
 for(const h of doc.querySelectorAll('h1'))if(shown(h)&&lines(h)>(phone?5:4))problems.push(`${place(h)} the headline takes ${lines(h)} lines. Shorten it.`);
 for(const h of doc.querySelectorAll('h2'))if(shown(h)&&lines(h)>(phone?4:3))problems.push(`${place(h)} the heading takes ${lines(h)} lines. Shorten it: "${cut(h.textContent||'')}"`);
 /** A very long word in very large letters can break in the middle on a small screen. */
 for(const h of doc.querySelectorAll('h1,h2,h3')){if(!shown(h))continue;const walk=doc.createTreeWalker(h,4);for(let n=walk.nextNode() as Text|null;n;n=walk.nextNode() as Text|null){for(const m of n.data.matchAll(/[\p{L}\p{N}’']{8,}/gu)){const r=doc.createRange();r.setStart(n,m.index!);r.setEnd(n,m.index!+m[0].length);const tops=new Set([...r.getClientRects()].map(q=>Math.round(q.top/8)));if(tops.size>1)problems.push(`${place(h)} the word "${m[0]}" is cut in two. Use a shorter word or a smaller heading.`);}}}
 const buttons=[...doc.querySelectorAll<HTMLElement>('a.vbd-btn,a.vbd-btn2,button')].filter(shown);for(const b of buttons){if(lines(b)>1)problems.push(`${place(b)} button words wrap to ${lines(b)} lines: "${cut(b.textContent||'')}"`);if(phone&&b.getBoundingClientRect().height<43)problems.push(`${place(b)} button is only ${Math.round(b.getBoundingClientRect().height)} px tall`);}
 for(const p of doc.querySelectorAll('p')){const n=(p.textContent||'').trim().split(/\s+/).length;if(n>60&&!closed(p)){problems.push(`${place(p)} a paragraph has ${n} words. Keep 40 or fewer.`);break;}}
 for(const i of doc.images){if(!i.getAttribute('src'))continue;if(i.complete&&!i.naturalWidth)problems.push(`${place(i)} photo does not load`);else if(shown(i)&&i.naturalWidth&&i.naturalWidth<i.getBoundingClientRect().width*0.75)problems.push(`${place(i)} photo is small and will look blurry (${i.naturalWidth} px wide, shown at ${Math.round(i.getBoundingClientRect().width)})`);}
 const used=[...doc.images].map(i=>i.getAttribute('src')).filter(Boolean) as string[];const twice=used.find((u,i)=>used.indexOf(u)!==i);if(twice)problems.push('The same photo is used twice.');
 const blocks=[...doc.querySelectorAll<HTMLElement>('section,header,footer,[data-vb-section]')].filter((e,i,all)=>shown(e)&&!all.some(x=>x!==e&&x.contains(e)));
 const info=blocks.map(e=>({e,d:designOf(e.getAttribute('data-vb-section')||''),plain:!e.querySelector('img[src],svg,video')&&win.getComputedStyle(e).backgroundImage==='none'&&/^(rgba\(0, 0, 0, 0\)|rgb\(255, 255, 255\))$/.test(win.getComputedStyle(e).backgroundColor)}));
 const mid=info.filter(x=>!/^(HEADER|FOOTER)$/.test(x.e.tagName));for(let i=1;i<mid.length;i++)if(mid[i].d&&mid[i-1].d&&mid[i].d!.layout===mid[i-1].d!.layout)problems.push(`${place(mid[i-1].e)} and ${place(mid[i].e)} have the same layout one after the other`);
 const plain=mid.filter(x=>x.plain).length;if(mid.length>=5&&plain>mid.length/2)problems.push(`${plain} of ${mid.length} sections are plain white with no picture. Give two of them a colored ground or a picture.`);
 const old=mid.filter(x=>!x.d).length;if(mid.length>=4&&old>mid.length/2)facts.push(`${old} of ${mid.length} sections are plain templates. Swapping two for designs from list_designs would help most.`);
 const washes=mid.filter(x=>/gradient/.test(win.getComputedStyle(x.e).backgroundImage)&&!x.e.className.includes('vbd-fin-glass')).length;if(washes>3)problems.push(`Gradients fill ${washes} sections. Keep two.`);
 if([...doc.querySelectorAll('h1,h2,h3')].some(h=>/text/.test(win.getComputedStyle(h).backgroundClip||'')))problems.push('A heading uses gradient text. Use one color.');
 const all=(doc.body.textContent||'').replace(/\s+/g,' ');if(/\bgo(es)? here\b|lorem ipsum/i.test(all))problems.push('Sample text is still on the page. Run check_site to see where.');
 const count=(e:Element)=>(e.textContent||'').trim().split(/\s+/).length;const running=mid.filter(x=>!/Questions|FAQ/i.test(x.e.getAttribute('data-vb-section')||'')).reduce((n,x)=>n+count(x.e),0);if(running>850)problems.push(`The page has about ${running} words. Cut it to 700.`);
 const first=buttons.find(b=>b.matches('a')&&/book|visit|appointment|schedule|request/i.test(b.textContent||'')&&b.getBoundingClientRect().bottom<=win.innerHeight);if(!first&&phone)facts.push('No booking button on the first phone screen.');else if(!first)facts.push('No booking button on the first screen.');
 if(!doc.querySelector('a[href^="tel:"]'))facts.push('No phone link.');if(!/\b988\b/.test(all))facts.push('The 988 crisis line is not on this page.');if(!/insurance|private pay|self-?pay|fees|cash/i.test(all))facts.push('Nothing about insurance or fees. Ask the member.');if(![...doc.links].some(a=>/privacy/i.test(a.textContent||'')))facts.push('No privacy notice link. Ask the member for it.');
 return {problems:[...new Set(problems)].slice(0,16),facts,sections:info.map((x,i)=>`${i+1}=${x.e.id||'section'} (${x.e.getAttribute('data-vb-section')||x.e.tagName.toLowerCase()})`)};
}
/** The whole page as one picture: cut into columns, with a number on every section so a comment can point to it. */
export async function contactSheet(doc:Document,win:Window,width:number):Promise<string>{
 const {domToCanvas}=await import('modern-screenshot');const H=Math.min(Math.max(doc.body.scrollHeight,doc.documentElement.scrollHeight),16000),gap=12,side=30;
 let cols=1,scale=0;for(let c=1;c<=8;c++){const s=Math.min((MAX_SHEET-gap*(c-1)-side*c)/(c*width),MAX_SHEET*c/H,1);if(s>scale){scale=s;cols=c;}}
 const marks=[...doc.querySelectorAll<HTMLElement>('section,header,footer,[data-vb-section]')].filter((e,i,all)=>e.getClientRects().length>0&&!all.some(x=>x!==e&&x.contains(e))).map(e=>e.getBoundingClientRect().top+win.scrollY);
 const page=await domToCanvas(doc.body,{width,height:H,scale,quality:0.9,timeout:9000,maximumCanvasSize:16384,style:{margin:'0'},backgroundColor:win.getComputedStyle(doc.body).backgroundColor||'#ffffff'});
 if(!page.width||!page.height)throw new Error('The picture came out empty.');
 const part=Math.ceil(page.height/cols),sheet=document.createElement('canvas');sheet.width=Math.min(MAX_SHEET,Math.round((page.width+side)*cols+gap*(cols-1)));sheet.height=Math.min(MAX_SHEET,part);const x=sheet.getContext('2d');if(!x)throw new Error('The picture could not be drawn.');
 x.fillStyle='#8a8a8a';x.fillRect(0,0,sheet.width,sheet.height);for(let c=0;c<cols;c++){const h=Math.min(part,page.height-c*part);if(h>0)x.drawImage(page,0,c*part,page.width,h,c*(page.width+side+gap)+side,0,page.width,h);}
 x.font='bold 15px Arial, sans-serif';x.textBaseline='middle';marks.forEach((top,i)=>{const y=top*scale,c=Math.min(cols-1,Math.floor(y/part)),px=c*(page.width+side+gap)+1,py=y-c*part+4;x.fillStyle='#000';x.fillRect(px,py,27,22);x.fillStyle='#fff';x.fillText(String(i+1),px+(i>8?5:9),py+12);});
 for(const q of [0.82,0.7,0.58,0.46]){const url=sheet.toDataURL('image/jpeg',q);if(url.length<1_150_000)return url;}throw new Error('The picture is too large.');
}
export async function reviewPage(html:string,device:Device,name:string):Promise<Review&{name:string}>{
 const width=REVIEW_WIDTH[device],{frame,doc,win}=await open(html,width);
 try{const m=measure(doc,win,device);let image:string|undefined,pictureNote:string|undefined;try{await prepareForPicture(doc);image=await contactSheet(doc,win,width);}catch(e){pictureNote=e instanceof Error?e.message:'No picture.';}return {name,device,width,...m,image,pictureNote};}finally{frame.remove();}
}
/** What Webster reads back: measured facts first, then the visual score, then one clear next step. */
export function reviewText(r:Review,look?:Look|null,note?:string):string{
 const out=[`${r.device==='phone'?'PHONE':'COMPUTER'} CHECK (${r.width} px wide)`,`Sections: ${r.sections.join(', ')}`,r.problems.length?`Measured problems (${r.problems.length}):\n- ${r.problems.join('\n- ')}`:'Measured problems: none'];
 if(r.facts.length)out.push(`Missing or worth asking: ${r.facts.join(' ')}`);
 if(look){const total=SCORES.reduce((n,k)=>n+look.scores[k],0),low=SCORES.filter(k=>look.scores[k]<4);out.push(`Look score ${total} of ${SCORES.length*5}: ${SCORES.map(k=>`${k.replace('_',' ')} ${look.scores[k]}`).join(', ')}.\nFirst impression: ${look.first_impression}`);if(look.weakest.length)out.push(`Weakest first:\n- ${look.weakest.map(w=>`section ${w.section} ${r.sections[w.section-1]?.replace(/^\d+=/,'')||''}: ${w.problem} Fix: ${w.fix}`).join('\n- ')}`);out.push(low.length||r.problems.length?`Next: fix the measured problems${low.length?` and what scored under 4 (${low.map(k=>k.replace('_',' ')).join(', ')})`:''}, then run this check again. Two rounds at most.`:'Next: nothing to repair here.');}
 else out.push(`The picture could not be scored${note?` (${note})`:''}. Fix the measured problems and use guide "score" yourself.`);
 return out.join('\n');
}
