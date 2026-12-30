import type {Editor,Component} from 'grapesjs';
import {type Node,clone} from './types';
const INLINE=new Set(['b','strong','i','em','u','s','br','span','a']);
const NOT_TEXT=new Set(['svg','path','g','textarea','select','option','input','img','video','iframe','title']);
const decode=(s:string)=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g,'\u00a0').replace(/&amp;/g,'&');
export const escapeHtml=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const plain=(html:string)=>decode(html.replace(/<br\s*\/?>/gi,' ').replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim();
const kids=(n:Node):Node[]=>Array.isArray(n.components)?n.components:[];
const inlineOnly=(n:Node):boolean=>kids(n).every(k=>k.type==='textnode'||(INLINE.has(k.tagName||'')&&inlineOnly(k)));
/** Saved words sit in plain items on imported pages. Mark those items as text so people can double-click them.
 *  Only the editor's copy changes: tags, classes, IDs and order stay the same. */
export function prepareProject<T extends {pages:any[]}>(project:T):T{
 const copy=clone(project);
 const go=(n:Node)=>{
  if(n.type==='textnode'){if(typeof n.content==='string')n.content=decode(n.content);return;}
  const words=kids(n).some(k=>k.type==='textnode'&&String(k.content||'').trim());
  if((!n.type||n.type==='default')&&!NOT_TEXT.has(n.tagName||'')&&words&&inlineOnly(n))n.type='text';
  kids(n).forEach(go);
 };
 copy.pages.forEach(p=>p.frames?.forEach((f:any)=>f.component&&go(f.component)));
 return copy;
}
export function eachItem(c:Component,fn:(c:Component,depth:number)=>void,depth=0){c.components().forEach((x:Component)=>{if(x.get('type')==='textnode')return;fn(x,depth);eachItem(x,fn,depth+1);});}
/** The editor hands out temporary IDs on every load. Write them down once so an item keeps its ID after it is saved. */
export function pinIds(editor:Editor){for(const p of editor.Pages.getAll()){const root=p.getMainComponent();if(root)eachItem(root,c=>{if(!c.getAttributes().id)c.addAttributes({id:c.getId()},{silent:true} as any);});}}
const textNodes=(c:Component)=>c.components().filter((x:Component)=>x.get('type')==='textnode'&&!!String(x.get('content')||'').trim());
/** The words that belong to this item itself, not to items inside it. */
export function textParts(c:Component):string[]{if(c.components().length)return textNodes(c).map((x:Component)=>String(x.get('content')||''));const v=String(c.get('content')||'');return v?[plain(v)]:[];}
export function setTextPart(c:Component,index:number,value:string,asTyped=false){
 if(!c.components().length){c.set('content',escapeHtml(value));return;}
 const node=textNodes(c)[index];if(!node)throw new Error('That text no longer exists. Read the page again.');
 // Keep the spaces around the words, so text next to a link or bold word does not run together.
 const old=String(node.get('content')||''),next=asTyped?value:/^\s*/.exec(old)![0]+value.trim()+/\s*$/.exec(old)![0];
 node.set('content',next);const el=(node as any).getEl?.();if(el)el.textContent=next;
}
export type ItemKind='section'|'heading'|'text'|'button'|'photo'|'video'|'field'|'group';
export function itemKind(c:Component):ItemKind{
 const tag=c.get('tagName')||'div';
 if(c.get('vbSection')||['section','header','footer'].includes(tag))return 'section';
 if(/^h[1-6]$/.test(tag))return 'heading';if(tag==='a'||tag==='button')return 'button';if(tag==='img'||c.is('image'))return 'photo';if(tag==='video')return 'video';
 if(['input','textarea','select'].includes(tag))return 'field';return textParts(c).length?'text':'group';
}
export function itemLabel(c:Component):string{
 const a=c.getAttributes(),kind=itemKind(c);
 if(kind==='section')return c.getName();if(kind==='photo')return String(a.alt||'no description');if(kind==='field')return String(a['aria-label']||a.placeholder||a.name||'field');
 const own=textParts(c).join(' / ');if(own)return own;
 const inner:string[]=[];if(kind!=='group')eachItem(c,x=>inner.push(...textParts(x)));return inner.join(' ')||String(a['aria-label']||c.getName());
}
/** Gives every row and arrow in the Layers list a role and its own name, so keyboards, screen readers and the page agent can use it. */
export function labelLayers(editor:Editor){
 const root=editor.getWrapper();if(!root)return;const put=(el:Element|null|undefined,k:string,v:string)=>{if(el&&el.getAttribute(k)!==v)el.setAttribute(k,v);};
 eachItem(root,c=>{const row=(c as any).viewLayer?.el?.querySelector(':scope > .gjs-layer-item') as HTMLElement|null;if(!row)return;
  const id=c.getId(),label=itemLabel(c).slice(0,60);
  put(row,'role','button');put(row,'tabindex','0');
  let note=row.querySelector(':scope > .vb-layer-note');if(!note){note=row.ownerDocument.createElement('span');note.className='vb-layer-note vb-sr-only';row.append(note);}
  const words=` ${id} "${label}"`;if(note.textContent!==words)note.textContent=words;
  const arrow=row.querySelector('[data-toggle-open]');if(arrow&&c.components().some((x:Component)=>x.get('type')!=='textnode')){const open=!!row.parentElement?.classList.contains('open');put(arrow,'role','button');put(arrow,'aria-expanded',String(open));put(arrow,'aria-label',`${open?'Close':'Open'} ${id}`);}
  const eye=row.querySelector('[data-toggle-visible]');if(eye){put(eye,'role','button');put(eye,'aria-label',`Hide ${id}`);}
 });
}
