import {COLOR_SETTINGS,isColor} from './colors';
/** Nine complete looks. Each one sets colors, fonts, round shapes and artwork together, so a page never mixes styles. */
/** wash and deep: the style's own soft gradients, light to a little darker, made of neighbor colors. Styles without them are flat on purpose. */
export type DesignStyle={id:string;name:string;fits:string;look:string;wash?:string[];deep?:string[];tokens:Record<string,string>};
const base={'body-size':'18px','content-width':'1180px','section-spacing':'120px','heading-tracking':'-0.022em','heading-weight':'650','button-padding':'15px 26px'};
export const DESIGN_STYLES:DesignStyle[]=[
 {id:'living-green',name:'Living Green',fits:'families, holistic and integrative care',look:'forest greens, overlapping leaves, berry buttons',wash:['#F5F8E8','#E4EDCF','#CDDFB2'],deep:['#0A2F2B','#10413C','#28594F'],tokens:{...base,primary:'#7A1F3D','on-primary':'#FFFFFF',secondary:'#10413C',accent:'#4F7F70',background:'#FCFDF8',surface:'#EFF4E4',tint:'#DCE8C4',text:'#17332E',muted:'#4A625C',border:'#CBD8BF','on-dark':'#F4F7E9','soft-dark':'#C4D8B4','art-a':'#10413C','art-b':'#35695F','art-c':'#6F9A80','art-d':'#B7CE9F','art-e':'#8A2A48','heading-font':'Bricolage Grotesque, sans-serif','body-font':'Hanken Grotesk, sans-serif','heading-size':'56px',radius:'32px','button-radius':'18px','photo-radius':'40px 40px 40px min(190px, 38vw)','section-radius':'52px',shadow:'0 18px 40px rgba(16, 65, 60, 0.12)'}},
 {id:'open-water',name:'Open Water',fits:'adults, coastal or lake towns, anxiety care',look:'deep sea blue, long waves, buoy-yellow buttons',wash:['#F0F9F6','#CBE6E1','#A8D5D0'],deep:['#09283A','#0C3144','#12495B'],tokens:{...base,primary:'#F4C34A','on-primary':'#0C2B3B',secondary:'#0C3144',accent:'#1F7A7A',background:'#FFFFFF',surface:'#EAF3F3',tint:'#C4E2DE',text:'#0E2A38',muted:'#45606C',border:'#C3D8DA','on-dark':'#EAF5F5','soft-dark':'#AFD0D3','art-a':'#0C3144','art-b':'#14566B','art-c':'#2A8584','art-d':'#7CBDB5','art-e':'#F4C34A','heading-font':'Red Hat Display, sans-serif','body-font':'Red Hat Text, sans-serif','heading-weight':'800','heading-size':'54px',radius:'30px','button-radius':'999px','photo-radius':'min(170px, 34vw) 40px min(170px, 34vw) 40px','section-radius':'48px',shadow:'0 18px 40px rgba(12, 49, 68, 0.12)'}},
 {id:'cut-paper',name:'Cut Paper',fits:'children, teens and their parents',look:'bright paper shapes, round letters, tomato buttons',tokens:{...base,primary:'#C22F1D','on-primary':'#FFFFFF',secondary:'#123C69',accent:'#2A8C82',background:'#FFFFFF',surface:'#FFF4D9',tint:'#D3ECF7',text:'#1A2B45',muted:'#4A5A72',border:'#DCE3EA','on-dark':'#FFFFFF','soft-dark':'#C9DEF2','art-a':'#C22F1D','art-b':'#F2B134','art-c':'#2A8C82','art-d':'#8FCBEA','art-e':'#123C69','heading-font':'Gabarito, sans-serif','body-font':'Atkinson Hyperlegible Next, sans-serif','heading-weight':'700','heading-tracking':'-0.012em','heading-size':'58px',radius:'34px','button-radius':'20px','photo-radius':'44px','section-radius':'44px',shadow:'0 18px 40px rgba(18, 60, 105, 0.12)'}},
 {id:'first-light',name:'First Light',fits:'depression, sleep, new parents',look:'night blue to sunrise peach, wide arcs',wash:['#FFF3E8','#FFE0CE','#FBC7B8'],deep:['#111C38','#17264A','#34426F'],tokens:{...base,primary:'#FFB48C','on-primary':'#1B2347',secondary:'#17264A',accent:'#B5536A',background:'#FBFAFC',surface:'#EDF0F8',tint:'#FFDCC8',text:'#1A2340',muted:'#505A78',border:'#D2D7E6','on-dark':'#FBF3EC','soft-dark':'#BFC8E2','art-a':'#17264A','art-b':'#3C4B7C','art-c':'#B5536A','art-d':'#F08C6C','art-e':'#FFC9A6','heading-font':'Familjen Grotesk, sans-serif','body-font':'Hanken Grotesk, sans-serif','heading-weight':'600','heading-size':'56px',radius:'38px','button-radius':'999px','photo-radius':'999px 999px 40px 40px','section-radius':'64px',shadow:'0 18px 40px rgba(23, 38, 74, 0.12)'}},
 {id:'quiet-page',name:'Quiet Page',fits:'private pay, older adults, a calm one-person practice',look:'ink blue, fine map lines, book letters',tokens:{...base,primary:'#1F4E79','on-primary':'#FFFFFF',secondary:'#12263A',accent:'#2F6690',background:'#FFFFFF',surface:'#F2F5F7',tint:'#DAE5EB',text:'#15222E',muted:'#4A5966',border:'#C6D2DA','on-dark':'#F1F5F8','soft-dark':'#B4C7D4','art-a':'#12263A','art-b':'#2F6690','art-c':'#7FA3BC','art-d':'#DAE5EB','art-e':'#C4502F','heading-font':'Literata, serif','body-font':'Literata, serif','heading-weight':'500','heading-tracking':'-0.016em','heading-size':'52px',radius:'24px','button-radius':'16px','photo-radius':'28px','section-radius':'36px',shadow:'0 18px 40px rgba(18, 38, 58, 0.1)'}},
 {id:'city-grid',name:'City Grid',fits:'telehealth, busy adults, ADHD',look:'cobalt, orange and yellow tiles, strong letters',tokens:{...base,primary:'#1440D8','on-primary':'#FFFFFF',secondary:'#0B1F5C',accent:'#E4572E',background:'#FFFFFF',surface:'#EFF2FA',tint:'#FFDC5E',text:'#10183A',muted:'#4B5475',border:'#CAD2E8','on-dark':'#FFFFFF','soft-dark':'#C2CEF5','art-a':'#1440D8','art-b':'#E4572E','art-c':'#FFDC5E','art-d':'#8FD3C1','art-e':'#0B1F5C','heading-font':'Archivo, sans-serif','body-font':'Archivo, sans-serif','heading-weight':'750','heading-tracking':'-0.03em','heading-size':'58px',radius:'28px','button-radius':'16px','photo-radius':'36px 36px min(200px, 40vw) 36px','section-radius':'40px',shadow:'0 18px 40px rgba(11, 31, 92, 0.12)'}},
 {id:'soft-stone',name:'Soft Stone',fits:'skin, hormone and midlife care, calm spa-like practices',look:'charcoal, sage and blush, smooth river stones',wash:['#F8EFE9','#EAE5DB','#DAD9CD'],deep:['#232724','#2E332F','#454C45'],tokens:{...base,primary:'#2E332F','on-primary':'#FFFFFF',secondary:'#2E332F',accent:'#6B7560',background:'#FFFFFF',surface:'#F4F3EE',tint:'#E4E2D8',text:'#262A27',muted:'#5A605A',border:'#D8D6CB','on-dark':'#F8F7F2','soft-dark':'#CFCEC2','art-a':'#2E332F','art-b':'#7C8772','art-c':'#B5B4A5','art-d':'#F4F3EE','art-e':'#E0A08D','heading-font':'Wix Madefor Display, sans-serif','body-font':'Wix Madefor Text, sans-serif','heading-weight':'550','heading-tracking':'-0.035em','heading-size':'56px',radius:'40px','button-radius':'999px','photo-radius':'47% 53% 50% 50% / 42% 40% 60% 58%','section-radius':'60px',shadow:'0 18px 40px rgba(46, 51, 47, 0.1)'}},
 {id:'full-bloom',name:'Full Bloom',fits:'women’s health, pregnancy, the year after birth',look:'raspberry, coral and butter, big round petals',wash:['#FFF0D9','#FFDFD8','#FFC9D3'],deep:['#3B0B23','#4F1230','#741B43'],tokens:{...base,primary:'#B3285C','on-primary':'#FFFFFF',secondary:'#4F1230',accent:'#B3285C',background:'#FFFEFD',surface:'#FFF2F0',tint:'#FFD8DC',text:'#3A1226',muted:'#70455A',border:'#F0D2D6','on-dark':'#FFF5F3','soft-dark':'#F4C6D0','art-a':'#B3285C','art-b':'#FF8B6E','art-c':'#FFC94D','art-d':'#FFAFC0','art-e':'#2F7D5B','heading-font':'Parkinsans, sans-serif','body-font':'Parkinsans, sans-serif','heading-weight':'650','heading-tracking':'-0.028em','heading-size':'54px',radius:'44px','button-radius':'999px','photo-radius':'999px','section-radius':'68px',shadow:'0 18px 40px rgba(79, 18, 48, 0.12)'}},
 {id:'fresh-citrus',name:'Fresh Citrus',fits:'primary care, weight and wellness, energetic practices',look:'olive, lemon and orange, round fruit slices',wash:['#FCF7BE','#EAF0A6','#CFE389'],deep:['#1F290B','#2C3A12','#45571D'],tokens:{...base,primary:'#F28A1E','on-primary':'#26300F',secondary:'#2C3A12',accent:'#B4500B',background:'#FFFFFC',surface:'#F6F8E4',tint:'#E3EEA6',text:'#26300F',muted:'#525C36',border:'#D9E0B8','on-dark':'#FBFDEB','soft-dark':'#D5E0A6','art-a':'#2C3A12','art-b':'#F28A1E','art-c':'#8DB52B','art-d':'#F9CF3A','art-e':'#E2502B','heading-font':'Epilogue, sans-serif','body-font':'Epilogue, sans-serif','heading-weight':'700','heading-tracking':'-0.045em','heading-size':'54px',radius:'36px','button-radius':'999px','photo-radius':'min(210px, 42vw) min(210px, 42vw) 40px 40px','section-radius':'56px',shadow:'0 18px 40px rgba(44, 58, 18, 0.12)'}},
];
/** The finish is how cards, buttons and photos look and feel. One per website. It works with every style. */
export type Finish={id:string;name:string;use:string};
export const FINISHES:Finish[]=[
 {id:'flat',name:'Flat',use:'solid colors, no shadows; clear, works everywhere'},
 {id:'minimal',name:'Clean and minimal',use:'white space, thin lines, one color; private pay, calm brands'},
 {id:'lifted',name:'Lifted cards',use:'white cards with a soft shadow (material design); lists and details'},
 {id:'glass',name:'Frosted glass',use:'see-through blurred cards over color or photos (glassmorphism); modern, telehealth'},
 {id:'soft',name:'Soft raised',use:'shapes pressed out of the page (neumorphism); skin, spa, sleep'},
 {id:'clay',name:'Clay',use:'puffy, round and friendly (claymorphism); children, families'},
 {id:'bold',name:'Bold outline',use:'thick lines and hard shadows (neubrutalism); teens, ADHD, young adults'},
];
export const findFinish=(name:string)=>{const k=name.toLowerCase();return FINISHES.find(f=>f.id===k||f.name.toLowerCase()===k)||(/glass|frost/.test(k)?FINISHES[3]:/neum|soft/.test(k)?FINISHES[4]:/clay/.test(k)?FINISHES[5]:/brutal|bold|outline/.test(k)?FINISHES[6]:/minimal|clean/.test(k)?FINISHES[1]:/material|lift|shadow|elevat/.test(k)?FINISHES[2]:undefined);};
export const findStyle=(name:string)=>{const key=name.toLowerCase().replace(/[^a-z]+/g,'-').replace(/^-|-$/g,'');return DESIGN_STYLES.find(s=>s.id===key);};
/** The look a website uses now. Websites without a style direction borrow the first one's artwork in their own colors. */
export const styleOf=(tokens:Record<string,string>)=>DESIGN_STYLES.find(s=>s.id===tokens['design-style'])||DESIGN_STYLES[0];

const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
export const mix=(a:string,b:string,part:number)=>'#'+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*part).toString(16).padStart(2,'0')).join('').toUpperCase();
const light=(hex:string)=>{const [r,g,b]=rgb(hex).map(v=>{const x=v/255;return x<=0.03928?x/12.92:((x+0.055)/1.055)**2.4;});return 0.2126*r+0.7152*g+0.0722*b;};
export const contrast=(a:string,b:string)=>{const [x,y]=[light(a),light(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05);};
/** Moves a color toward black or white until it is readable on the other color. */
const until=(color:string,toward:string,other:string,goal:number)=>{let c=color;for(let i=1;i<=20&&contrast(c,other)<goal;i++)c=mix(color,toward,i/20);return c;};
/** Color by lightness, strength and place on the color wheel (OKLCH), so pairs look even to the eye. */
const wheel=(hex:string)=>{const [r,g,b]=rgb(hex).map(v=>{const x=v/255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4;});const l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b),m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b),s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b);const A=1.9779984951*l-2.428592205*m+0.4505937099*s,B=0.0259040371*l+0.7827717662*m-0.808675766*s;return {l:0.2104542553*l+0.793617785*m-0.0040720468*s,c:Math.hypot(A,B),h:(Math.atan2(B,A)*180/Math.PI+360)%360};};
const paint=(L:number,C:number,h:number):string=>{for(let c=C;;c-=0.01){const A=Math.max(c,0)*Math.cos(h*Math.PI/180),B=Math.max(c,0)*Math.sin(h*Math.PI/180);const l=(L+0.3963377774*A+0.2158037573*B)**3,m=(L-0.1055613458*A-0.0638541728*B)**3,s=(L-0.0894841775*A-1.291485548*B)**3;const v=[4.0767416621*l-3.3077115913*m+0.2309699292*s,-1.2684380046*l+2.6097574011*m-0.3413193965*s,-0.0041960863*l-0.7034186147*m+1.707614701*s];if(c<=0||v.every(x=>x>=-0.001&&x<=1.001))return '#'+v.map(x=>{const y=Math.max(0,Math.min(1,x)),z=y<=0.0031308?12.92*y:1.055*y**(1/2.4)-0.055;return Math.round(z*255).toString(16).padStart(2,'0');}).join('').toUpperCase();}};
/** oklch(…) or oklab(…) as a six-sign code. Undefined for anything else, and for a see-through color. */
export function hexOf(value:string):string|undefined{const m=/^okl(ch|ab)\(\s*([^()\/]+?)\s*(?:\/\s*(?:1(?:\.0+)?|100%)\s*)?\)$/i.exec(value.trim()),p=m?.[2].split(/\s+/);if(!m||p?.length!==3||p.some(x=>!/^(none|[-+]?\d*\.?\d+(%|deg|turn|rad)?)$/i.test(x)))return undefined;
 const n=(x:string,whole:number)=>/none/i.test(x)?0:x.endsWith('%')?parseFloat(x)/100*whole:parseFloat(x),L=Math.min(1,Math.max(0,n(p[0],1)));if(m[1].toLowerCase()==='ch')return paint(L,n(p[1],0.4),/turn$/i.test(p[2])?parseFloat(p[2])*360:/rad$/i.test(p[2])?parseFloat(p[2])*180/Math.PI:n(p[2],360));
 const a=n(p[1],0.4),b=n(p[2],0.4);return paint(L,Math.hypot(a,b),Math.atan2(b,a)*180/Math.PI);}
export type Pairing='opposite'|'neighbor'|'same';
/** A button color that goes with the main color. Opposite = strong, neighbor = gentle, same = calm. Purple is skipped unless the brand is purple. */
export function pairColor(main:string,kind:Pairing):string{const m=wheel(main);if(kind==='same')return paint(0.42,Math.max(m.c,0.04),m.h);let h=(m.h+(kind==='opposite'?180:45))%360;if(h>272&&h<345&&!(m.h>272&&m.h<345))h=h<308?258:8;/* Orange and yellow turn brown when they are dark, so they stay light and take dark words. */return h>38&&h<122?paint(0.77,0.155,h):paint(0.53,0.17,h);}
const run=(c:string[])=>`linear-gradient(168deg, ${c[0]} 0%, ${c[1]} 52%, ${c[2]} 100%)`;
export type Brand={main?:string;button?:string;gradient?:boolean;finish?:string};
/** A style direction, with the practice's own colors put in when it has them. Every text color stays readable. */
export function styleTokens(style:DesignStyle,brand:Brand={}):Record<string,string>{
 if(brand.main&&!/^#[0-9a-f]{6}$/i.test(brand.main))throw new Error(`"${brand.main}" is not a color code like #1F4E79.`);
 if(brand.button&&/^(opposite|neighbor|same)$/.test(brand.button))brand={...brand,button:pairColor(brand.main||style.tokens.secondary,brand.button as Pairing)};
 for(const c of [brand.button])if(c&&!/^#[0-9a-f]{6}$/i.test(c))throw new Error(`"${c}" is not a color code like #1F4E79.`);
 const t:Record<string,string>={...style.tokens,'design-style':style.id,finish:brand.finish||'flat'};
 if(brand.main){const m=brand.main,deep=until(m,'#000000','#FFFFFF',9.5);
  Object.assign(t,{secondary:deep,accent:until(m,'#000000','#FFFFFF',3.7),surface:mix(m,'#FFFFFF',0.92),tint:until(mix(m,'#FFFFFF',0.74),'#FFFFFF',deep,7),text:mix(deep,'#000000',0.35),muted:until(mix(deep,'#FFFFFF',0.28),'#000000','#FFFFFF',5.6),border:mix(m,'#FFFFFF',0.74),'on-dark':'#FFFFFF','soft-dark':until(mix(m,'#FFFFFF',0.7),'#FFFFFF',deep,6),
   'art-a':deep,'art-b':mix(deep,'#FFFFFF',0.22),'art-c':mix(m,'#FFFFFF',0.22),'art-d':mix(m,'#FFFFFF',0.6),'art-e':brand.button||style.tokens['art-e']});}
 if(brand.button){t.primary=brand.button;t['art-e']=brand.button;}
 return dress(t,style,brand);
}
/** Gradients and buttons, made from the colors that were set before. */
function dress(t:Record<string,string>,style:DesignStyle,brand:Brand):Record<string,string>{
 // Gradients are built from the page's own colors: light to a little darker, never through a muddy middle.
 const m=brand.main&&wheel(brand.main),own=brand.gradient??!!style.wash;const wash=!own?null:m?[paint(0.975,0.018,(m.h+28)%360),t.tint,mix(t.tint,m.c>0.03?paint(0.8,0.09,(m.h+345)%360):brand.main!,0.3)]:style.wash||[t.surface,t.tint,mix(t.tint,t.accent,0.16)];const deep=!own?null:!brand.main&&style.deep||[mix(t.secondary,'#000000',0.26),t.secondary,mix(t.secondary,'#FFFFFF',0.11)];
 if(wash){wash[2]=until(wash[2],'#FFFFFF',t.text,7.2);wash[1]=until(wash[1],'#FFFFFF',t.text,7.2);}if(deep)deep[2]=until(deep[2],t.secondary,t['soft-dark'],4.7);
 t.wash=wash?run(wash):t.tint;t['wash-deep']=deep?run(deep):t.secondary;
 return buttons(t);
}
/** The words on buttons, and buttons on dark areas. */
function buttons(t:Record<string,string>):Record<string,string>{
 t['on-primary']=contrast(t.primary,'#FFFFFF')>=4.5?'#FFFFFF':contrast(t.primary,t.secondary)>=4.5?t.secondary:contrast(t.primary,'#111111')>=4.5?'#111111':'#FFFFFF';
 if(contrast(t.primary,t['on-primary'])<4.5)t.primary=until(t.primary,'#000000','#FFFFFF',4.6);
 // A button needs to stand out from the dark sections too.
 const same=contrast(t.primary,t.secondary)<3;t['button-deep']=same?t['on-dark']:t.primary;t['on-button-deep']=same?t.secondary:t['on-primary'];
 return t;
}

const HEX=/^#[0-9a-f]{6}$/i,apart=(a:number,b:number)=>Math.min(Math.abs(a-b),360-Math.abs(a-b)),codes=(v='')=>v.match(/#[0-9a-f]{6}/gi)||[];
/** When many colors are given by name and no main color, the one they are about: the strongest that belongs with the new light areas. */
function leading(own:Record<string,string>):string|undefined{
 if(Object.keys(own).filter(isColor).length<3)return undefined;
 const has=(k:string)=>HEX.test(own[k]||''),soft=['tint','surface','background'].filter(has).map(k=>wheel(own[k])).find(c=>c.c>0.008);
 if(!soft&&!has('secondary'))return undefined;
 const strong=['secondary','accent','primary'].filter(k=>has(k)&&wheel(own[k]).c>0.03);
 if(!soft)return strong[0]?own[strong[0]]:undefined;
 const near=strong.map(k=>({k,far:apart(wheel(own[k]).h,soft.h)})).filter(x=>x.far<=50).sort((a,b)=>a.far-b.far)[0];
 return near?own[near.k]:paint(0.7,0.11,soft.h);
}
/** Words, and what they stand on. */
const PAIRS:[string,string][]=[['text','background'],['text','surface'],['text','tint'],['text','wash'],['muted','background'],['muted','surface'],['on-dark','secondary'],['on-dark','wash-deep'],['soft-dark','secondary'],['on-primary','primary'],['on-button-deep','button-deep']];
export type Recolored={tokens:Record<string,string>;whole:boolean;moved:{key:string;darker:boolean}[]};
/**
 * New colors for a website that has a look. A main color takes the large areas, gradients and artwork with it.
 * A color given alone changes alone and stays when the main color changes later, unless everything has to change.
 * Words stay readable: the nearest shade that works is used, and `moved` says for which asked colors.
 */
export function recolor(now:Record<string,string>,next:Record<string,string>,everything=false):Recolored{
 const {main,...own}=next,style=styleOf(now),lead=main||leading(own),kept=new Set(everything?[]:(now['own-colors']||'').split(' ').filter(Boolean)),flows=/gradient/.test(now.wash||'');
 let t:Record<string,string>={...now,...Object.fromEntries(Object.entries(own).filter(([k])=>!isColor(k)))};
 // What was asked for or chosen before wins. Everything else follows.
 const hold=()=>{for(const k of COLOR_SETTINGS)if(own[k])t[k]=own[k];else if(kept.has(k)&&now[k])t[k]=now[k];};
 if(lead){
  const button=own.primary||(everything?pairColor(lead,'same'):HEX.test(now.primary||'')?now.primary:undefined),fresh=styleTokens(style,{main:lead,button});
  for(const k of ['secondary','accent','surface','tint','text','muted','border','on-dark','soft-dark','art-a','art-b','art-c','art-d','art-e'])t[k]=fresh[k];
  if(main)t.background='#FFFFFF';
  hold();
  if(own.secondary){if(!own['art-a']&&!kept.has('art-a'))t['art-a']=own.secondary;if(!own['art-b']&&!kept.has('art-b'))t['art-b']=mix(own.secondary,'#FFFFFF',0.22);}
  t.primary=button||fresh.primary;
  t=dress(t,style,{main:lead,gradient:flows});
 }else{
  if(own.tint)t.wash=flows?run([mix(own.tint,'#FFFFFF',0.55),own.tint,mix(own.tint,HEX.test(now.accent||'')?now.accent:'#000000',0.1)]):own.tint;
  if(own.secondary)t['wash-deep']=/gradient/.test(now['wash-deep']||'')?run([mix(own.secondary,'#000000',0.26),own.secondary,mix(own.secondary,'#FFFFFF',0.11)]):own.secondary;
  if(own.primary)t['art-e']=own.primary;
  hold();
  if(own.primary||own.secondary)buttons(t);
 }
 hold();
 const moved=new Map<string,boolean>();
 for(const [front,back] of PAIRS){
  const words=t[front],grounds=codes(t[back]);if(!HEX.test(words||'')||!grounds.length||Math.min(...grounds.map(g=>contrast(words,g)))>=4.5)continue;
  // The color that was asked for gives way, and of two asked colors the words do.
  const give=own[front]||kept.has(back)&&!own[back]?front:back;
  if(give===front)for(const g of grounds)t[front]=until(t[front],contrast(g,'#000000')>contrast(g,'#FFFFFF')?'#000000':'#FFFFFF',g,4.5);
  else t[back]=t[back].replace(/#[0-9a-f]{6}/gi,g=>until(g,light(words)<0.18?'#FFFFFF':'#000000',words,4.5));
  const [is]=codes(t[give]),[asked]=codes(own[give]);if(is&&asked)moved.set(give,light(is)<light(asked));
 }
 if(everything)delete t['own-colors'];
 // A list of colors that is really about one main color is not a set of separate choices.
 const alone=main||!lead?Object.keys(own).filter(isColor):[],mine=[...new Set([...kept,...alone])];
 if(mine.length)t['own-colors']=mine.join(' ');
 return {tokens:t,whole:!!lead,moved:[...moved].map(([key,darker])=>({key,darker}))};
}

/** Google Fonts addresses for every family a website can use. Only the families in use are loaded. */
const FAMILIES:Record<string,string>={'DM Sans':'DM+Sans:wght@400;500;600;700','Inter':'Inter:wght@400;500;600;700;800','Lora':'Lora:wght@400;600;700','Outfit':'Outfit:wght@400;600;700','Playfair Display':'Playfair+Display:wght@400;600;700','Bricolage Grotesque':'Bricolage+Grotesque:opsz,wght@12..96,400..800','Hanken Grotesk':'Hanken+Grotesk:wght@400..800','Red Hat Display':'Red+Hat+Display:wght@400..900','Red Hat Text':'Red+Hat+Text:wght@400..700','Gabarito':'Gabarito:wght@400..900','Atkinson Hyperlegible Next':'Atkinson+Hyperlegible+Next:wght@400..800','Familjen Grotesk':'Familjen+Grotesk:wght@400..700','Literata':'Literata:opsz,wght@7..72,400..700','Archivo':'Archivo:wght@400..900','Wix Madefor Display':'Wix+Madefor+Display:wght@400..800','Wix Madefor Text':'Wix+Madefor+Text:wght@400..800','Parkinsans':'Parkinsans:wght@300..800','Epilogue':'Epilogue:wght@400..900'};
export const DESIGN_FONTS=['Bricolage Grotesque, sans-serif','Hanken Grotesk, sans-serif','Red Hat Display, sans-serif','Red Hat Text, sans-serif','Gabarito, sans-serif','Atkinson Hyperlegible Next, sans-serif','Familjen Grotesk, sans-serif','Literata, serif','Archivo, sans-serif','Wix Madefor Display, sans-serif','Wix Madefor Text, sans-serif','Parkinsans, sans-serif','Epilogue, sans-serif'];
export function fontUrl(used:string){const names=Object.keys(FAMILIES).filter(f=>used.includes(f));return names.length?`https://fonts.googleapis.com/css2?${names.map(f=>'family='+FAMILIES[f]).join('&')}&display=swap`:'';}
