'use client';
import {useRef,useState} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import './builder-color-field.css';

type HSV={h:number;s:number;v:number;a:number};
const COLOR_TOKEN=/#(?:[a-f\d]{8}|[a-f\d]{6}|[a-f\d]{4}|[a-f\d]{3})\b|(?:url|rgba?|hsla?|hwb|oklch|oklab|lab|lch|color|var)\((?:[^()]|\([^()]*\))*\)|\b[a-z]+\b/gi;
function colorTokens(value:string){return Array.from(value.matchAll(COLOR_TOKEN)).filter(m=>CSS.supports('color',m[0]));}
function hsvFromColor(value:string,context?:HTMLElement|null):HSV{
 const probe=document.createElement('span');probe.style.color=value;probe.style.display='none';(context||document.body).appendChild(probe);
 const resolved=getComputedStyle(probe).color;probe.remove();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');
 if(!ctx)return {h:0,s:0,v:100,a:100};ctx.fillStyle=resolved;ctx.fillRect(0,0,1,1);
 const [r0,g0,b0,a0]=ctx.getImageData(0,0,1,1).data;const r=r0/255,g=g0/255,b=b0/255,max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
 const h=d===0?0:max===r?60*(((g-b)/d+6)%6):max===g?60*((b-r)/d+2):60*((r-g)/d+4);
 return {h,s:max?d/max*100:0,v:max*100,a:a0/255*100};
}
function cssColor({h,s,v,a}:HSV){
 const c=v/100*s/100,x=c*(1-Math.abs((h/60)%2-1)),m=v/100-c;
 const rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
 const hex=rgb.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('');
 return `#${hex}${a<100?Math.round(a/100*255).toString(16).padStart(2,'0'):''}`;
}
export default function BuilderColorField({label,value,onChange,property,context}:{label:string;value:string;onChange:(value:string)=>void;property?:string;context?:()=>HTMLElement|undefined}){
 const trigger=useRef<HTMLButtonElement>(null);const [open,setOpen]=useState(false);const [draft,setDraft]=useState('');const [hsv,setHsv]=useState<HSV>({h:0,s:0,v:100,a:100});const [valid,setValid]=useState(true);const [tokenIndex,setTokenIndex]=useState(0);const [tokens,setTokens]=useState<{text:string;index:number}[]>([]);
 const compound=property==='background'||property==='border'||property==='box-shadow'||property==='text-shadow'||property==='shadow';
 const begin=()=>{const found=compound?colorTokens(value).map(m=>({text:m[0],index:m.index!})):[];setTokens(found);setTokenIndex(0);const color=found[0]?.text||(!compound&&value)||'#ffffff';setDraft(color);setHsv(hsvFromColor(color,context?.()||trigger.current));setValid(true);setOpen(true);};
 const pick=(next:HSV)=>{setHsv(next);setDraft(cssColor(next));setValid(true);};
 const apply=()=>{let next=draft;if(compound){const token=tokens[tokenIndex];if(token)next=value.slice(0,token.index)+draft+value.slice(token.index+token.text.length);else if(['inherit','initial','unset','revert','revert-layer'].includes(value))next=draft;else if(property==='border')next=`${!value||value==='none'?'1px solid':value} ${draft}`;else if(property?.includes('shadow'))next=`${!value||value==='none'?'0 2px 8px':value} ${draft}`;else if(value&&value!=='none')next=`${value} ${draft}`;}onChange(next);setOpen(false);};
 return <div className="vb-color-field"><span className="vb-color-label">{label}</span><div className="vb-color-input-row"><button ref={trigger} type="button" className="vb-color-trigger" aria-label={`${label} color picker`} onClick={begin}><span style={{background:compound?(property==='background'?value:undefined):value||'transparent'}}/><span className="sr-only">Choose color</span></button><input aria-label={label} value={value||''} placeholder="Inherit" onChange={e=>onChange(e.target.value)}/></div>
 <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="vb-color-overlay"/><Dialog.Content className="vb-color-dialog" onCloseAutoFocus={e=>{e.preventDefault();trigger.current?.focus();}}><Dialog.Title className="vb-color-title">{label} color</Dialog.Title><Dialog.Description className="vb-color-description">Choose a color or enter a CSS color value. Changes apply only when you confirm.</Dialog.Description>
 {tokens.length>1&&<label className="vb-color-control">Color to edit<select value={tokenIndex} onChange={e=>{const i=Number(e.target.value);setTokenIndex(i);setDraft(tokens[i].text);setHsv(hsvFromColor(tokens[i].text,context?.()||trigger.current));setValid(true);}}>{tokens.map((t,i)=><option key={i} value={i}>Color {i+1}: {t.text}</option>)}</select></label>}
 <div className="vb-color-plane" style={{backgroundColor:`hsl(${hsv.h},100%,50%)`}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const rect=e.currentTarget.getBoundingClientRect();pick({...hsv,s:Math.max(0,Math.min(100,(e.clientX-rect.left)/rect.width*100)),v:Math.max(0,Math.min(100,100-(e.clientY-rect.top)/rect.height*100))});}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const rect=e.currentTarget.getBoundingClientRect();pick({...hsv,s:Math.max(0,Math.min(100,(e.clientX-rect.left)/rect.width*100)),v:Math.max(0,Math.min(100,100-(e.clientY-rect.top)/rect.height*100))});}}><span style={{left:`${hsv.s}%`,top:`${100-hsv.v}%`}}/></div>
 {([['h','Hue',359],['s','Saturation',100],['v','Brightness',100],['a','Opacity',100]] as const).map(([key,name,max])=><label key={key} className="vb-color-control">{name}<input aria-label={`${label} ${name.toLowerCase()}`} type="range" min={0} max={max} value={hsv[key]} onChange={e=>pick({...hsv,[key]:Number(e.target.value)})}/></label>)}
 <label className="vb-color-control">Color value<input aria-label={`${label} color value`} value={draft} aria-invalid={!valid} onChange={e=>{const next=e.target.value;setDraft(next);const ok=CSS.supports('color',next);setValid(ok);if(ok)setHsv(hsvFromColor(next,context?.()||trigger.current));}}/></label>{!valid&&<p role="alert">Enter a valid color, such as #23864f, rgba(35,134,79,0.5), or var(--primary).</p>}
 <div className="vb-color-presets">{['#ffffff','#000000','#23864f','#0b3565','#b45309','#dc2626','#7c3aed','transparent'].map(color=><button key={color} type="button" aria-label={`Choose ${color}`} style={{background:color}} onClick={()=>{setDraft(color);setHsv(hsvFromColor(color));setValid(true);}}/>)}</div>
 <div className="vb-color-sample" style={{background:valid?cssColor(hsv):undefined}} aria-label="Selected color preview"/>
 <div className="vb-color-actions"><Dialog.Close asChild><button type="button">Cancel</button></Dialog.Close><button type="button" className="vb-color-apply" disabled={!valid} onClick={apply}>Apply color</button></div>
 </Dialog.Content></Dialog.Portal></Dialog.Root></div>;
}
