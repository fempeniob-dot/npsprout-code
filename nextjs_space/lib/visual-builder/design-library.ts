import type {Node} from './types';
import {art,type ArtSlot} from './design-art';
import {escapeHtml} from './item-text';
import {styleOf} from './design-styles';
/** 25 designed sections. A section takes named words and photos and returns normal builder items, so every part stays editable.
 *  Words that are missing say "goes here", which check_site reports. */
/** `href` adds a link under the words, with `link` as its label. */
export type Item={title:string;text?:string;href?:string;link?:string};
export type Content={headline?:string;text?:string;note?:string;items?:Item[];photo?:{url:string;alt:string};person?:{name:string;role?:string};buttons?:{label:string;href:string}[]};
export type Site={practice?:string;provider?:string;book?:{label?:string;href:string};phone?:string;portal?:string};
export type Ground='page'|'soft'|'tint'|'deep';
type Kit={tokens:Record<string,string>;site:Site;nav:{label:string;href:string}[];seed:number;ground:Ground};
export type Design={id:string;name:string;group:'Header'|'Opening'|'Facts'|'Services'|'About'|'Steps'|'Trust'|'Questions'|'Closing'|'Footer';use:string;layout:string;anchor:string;nav?:string;grounds:Ground[];words?:number;items?:[number,number];needs:string;make:(c:Content,k:Kit)=>Node[]};

const el=(tagName:string,cls:string,components:Node[],extra:Node={}):Node=>({tagName,...(cls?{classes:cls.split(' ')}:{}),components,...extra});
const t=(tagName:string,content:string,cls='',name=''):Node=>({type:'text',tagName,content:escapeHtml(content),...(cls?{classes:cls.split(' ')}:{}),...(name?{name}:{})});
const a=(cls:string,label:string,href:string,name='Button'):Node=>({type:'link',tagName:'a',name,classes:cls.split(' '),content:escapeHtml(label),attributes:{href,...(/^https:/i.test(href)?{target:'_blank',rel:'noopener noreferrer'}:{})}});
const inside=(...kids:Node[])=>el('div','vbd-in',kids);
const words=(...kids:(Node|Node[]|null)[])=>el('div','vbd-words',kids.flat().filter(Boolean) as Node[]);
const head=(c:Content,tag='h2',empty='Your heading goes here')=>t(tag,c.headline||empty,'','Heading');
/** An empty line starts a new paragraph. */
const paras=(text:string|undefined,lead=false,empty='')=>(text||empty).split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean).map((x,i)=>t('p',x,lead&&!i?'vbd-lead':'','Text'));
const note=(c:Content)=>c.note?[t('p',c.note,'vbd-note','Small text')]:[];
export const digits=(phone:string)=>{const d=phone.replace(/[^\d+]/g,'');return 'tel:'+(/^\d{10}$/.test(d)?'+1'+d:d);};
const book=(k:Kit)=>({label:k.site.book?.label||'Book a visit',href:k.site.book?.href||'#contact'});
/** The same main button everywhere, then the phone number. */
const acts=(c:Content,k:Kit,phone=true)=>{const list=c.buttons?.length?c.buttons:[book(k),...(phone&&k.site.phone?[{label:'Call '+k.site.phone,href:digits(k.site.phone)}]:[])];return el('div','vbd-acts',list.slice(0,3).map((b,i)=>a(i?'vbd-btn2':'vbd-btn',b.label,b.href)),{name:'Buttons'});};
const draw=(k:Kit,slot:ArtSlot)=>art(styleOf(k.tokens).id,slot,k.seed);
/** A photo place. Until it has a photo it shows the style's artwork. */
const pic=(c:Content,k:Kit,slot:ArtSlot='panel')=>el('div','vbd-pic',[draw(k,slot),{type:'image',tagName:'img',name:'Photo',attributes:{...(c.photo?{src:c.photo.url,alt:c.photo.alt}:{alt:''})},...(c.photo?{src:c.photo.url}:{})}],{name:'Photo place'});
const list=(c:Content,n:number,row:(i:Item,n:number)=>Node[],o:{tag?:string;title?:string;text?:string;cls?:(i:number)=>string}={})=>el(o.tag||'ul','',(c.items?.length?c.items:Array.from({length:n},(_,i)=>({title:`${o.title||'Point'} ${i+1} goes here`,text:o.text??'One or two short sentences go here.'}))).map((x,i)=>el('li',o.cls?.(i)||'',row(x,i))));
const pair=(x:Item):Node[]=>[t('h3',x.title,'','Heading'),...(x.text?[t('p',x.text,'','Text')]:[]),...(x.href?[a('vbd-link',x.link||'Read more',x.href,'Link')]:[])];

export const DESIGNS:Design[]=[
 {id:'header-bar',name:'Header Bar',group:'Header',use:'name, menu and booking button; added for you',layout:'header',anchor:'site-header',grounds:['page'],needs:'nothing',make:(c,k)=>[el('div','vbd-in vbd-bar',[a('vbd-brand vbd-type',k.site.practice||'Practice name goes here','/','Practice name'),
   {type:'text',tagName:'button',name:'Menu button',classes:['vbd-menu'],content:'Menu',attributes:{type:'button','aria-expanded':'false','aria-controls':'site-menu','data-vb-toggle':'site-menu','data-vb-open-class':'is-open'}},
   el('nav','vbd-nav',[...k.nav.slice(0,5).map(x=>a('vbd-item',x.label,x.href,'Menu link')),a('vbd-btn',book(k).label,book(k).href)],{name:'Menu',attributes:{id:'site-menu','aria-label':'Main'}})])]},

 {id:'hero-split',name:'Hero Split Bleed',group:'Opening',use:'a strong portrait: words left, photo runs off the right edge',layout:'photo beside',anchor:'top',grounds:['tint','soft'],words:9,needs:'headline, text, photo',make:(c,k)=>[el('div','vbd-grid',[words(head(c,'h1','Your main promise goes here'),paras(c.text,true,'Who you help, how and where goes here, in one sentence.'),acts(c,k)),pic(c,k)]),draw(k,'edge')]},
 {id:'hero-words',name:'Hero Big Words',group:'Opening',use:'no good photo yet: a very short, very large headline over artwork',layout:'big words',anchor:'top',grounds:['tint'],words:6,needs:'headline of 2 to 6 words, text',make:(c,k)=>[inside(head(c,'h1','A short promise goes here'),el('div','vbd-row',[el('div','',paras(c.text,true,'Who you help, how and where goes here, in one sentence.')),acts(c,k)])),draw(k,'edge')]},
 {id:'hero-arch',name:'Hero Night Arch',group:'Opening',use:'evening mood: dark ground with a tall arch window',layout:'photo beside',anchor:'top',grounds:['deep'],words:9,needs:'headline, text, photo optional',make:(c,k)=>[inside(words(head(c,'h1','Your main promise goes here'),paras(c.text,true,'Who you help, how and where goes here, in one sentence.'),acts(c,k)),pic(c,k))]},
 {id:'hero-poster',name:'Hero Poster',group:'Opening',use:'one wide photo or artwork with a card of words on top',layout:'overlap',anchor:'top',grounds:['tint'],words:9,needs:'headline, text, wide photo optional',make:(c,k)=>[pic(c,k,'wide'),inside(el('div','vbd-card',[head(c,'h1','Your main promise goes here'),...paras(c.text,true,'Who you help, how and where goes here, in one sentence.'),acts(c,k)],{name:'Card'}))]},
 {id:'hero-letter',name:'Hero Letter',group:'Opening',use:'one-person practice: opens like a short letter, signed',layout:'letter',anchor:'top',grounds:['page','soft'],words:10,needs:'headline, text (1 to 3 short paragraphs), person, photo',make:(c,k)=>[inside(pic(c,k),words(head(c,'h1','Your greeting goes here'),paras(c.text,false,'Two or three warm, plain sentences to the visitor go here.'),t('p',c.person?.name||k.site.provider||'Your name goes here','vbd-type vbd-sign','Name'),c.person?.role?t('p',c.person.role,'vbd-note','Role'):null,acts(c,k)))]},

 {id:'facts-bar',name:'Facts Bar',group:'Facts',use:'3 to 4 quick facts right after the opening',layout:'strip',anchor:'facts',grounds:['page','soft','deep'],items:[3,4],needs:'items (short fact, small detail)',make:c=>[inside(list(c,4,x=>[t('p',x.title,'vbd-type','Fact'),...(x.text?[t('p',x.text,'','Detail')]:[])],{title:'Fact',text:'A small detail goes here.'}))]},

 {id:'signs-list',name:'Signs List',group:'Services',use:'what the visitor may be noticing, in their own words',layout:'large lines',anchor:'signs',nav:'What I help with',grounds:['page','soft'],items:[4,7],needs:'headline, text, items, note',make:c=>[inside(words(head(c),paras(c.text,true),note(c)),list(c,5,pair,{title:'Something a visitor notices',text:''}))]},
 {id:'service-mosaic',name:'Service Mosaic',group:'Services',use:'3 to 6 services as tiles of different sizes; the first is the biggest',layout:'tiles',anchor:'services',nav:'Services',grounds:['page','soft'],items:[3,6],needs:'headline, items, photo optional',make:(c,k)=>[inside(head(c),...paras(c.text,true),list(c,5,(x,i)=>i?pair(x):[pic(c,k,'wide'),words(pair(x))].map((n,j)=>j?n:{...n,style:{flex:'1 1 auto','border-radius':'0'}}),{title:'Service'}),...note(c))]},
 {id:'service-index',name:'Service Index',group:'Services',use:'4 to 8 services as big rows on a dark ground',layout:'rows',anchor:'services',nav:'Services',grounds:['deep','soft','page'],items:[4,8],needs:'headline, items',make:c=>[inside(head(c),...paras(c.text,true),list(c,5,pair,{title:'Service'}),...note(c))]},
 {id:'service-layers',name:'Service Layers',group:'Services',use:'3 to 5 parts of care that build on each other, as stacked bands',layout:'bands',anchor:'approach',nav:'Approach',grounds:['page','soft'],items:[3,5],needs:'headline, text, items in order',make:c=>{const n=c.items?.length||4,step=(i:number)=>'vbd-l'+(n===3?[1,2,5]:n===4?[1,2,4,5]:[1,2,3,4,5])[Math.min(i,4)];return [inside(head(c),...paras(c.text,true)),list(c,4,x=>[inside(...pair(x))],{title:'Part',cls:step})];}},

 {id:'about-portrait',name:'About Portrait',group:'About',use:'provider with a tall portrait and training facts',layout:'photo beside',anchor:'about',nav:'About',grounds:['page','soft','tint'],items:[0,4],needs:'headline, text, photo, items (label, fact)',make:(c,k)=>[inside(pic(c,k),words(head(c),paras(c.text,true,'Your own story goes here, in first person.'),c.items?.length?el('ul','',c.items.map(x=>el('li','',[t('p',x.title,'vbd-strong','Label'),...(x.text?[t('p',x.text,'','Fact')]:[])]))):null,note(c)))]},
 {id:'about-overlap',name:'About Overlap',group:'About',use:'wide photo with a card of words over its corner',layout:'overlap',anchor:'about',nav:'About',grounds:['tint','soft','deep'],needs:'headline, text, wide photo',make:(c,k)=>[inside(pic(c,k,'wide'),el('div','vbd-card',[head(c),...paras(c.text,true,'Your own story goes here, in first person.'),...note(c),...(c.buttons?.length?[acts(c,k)]:[])],{name:'Card'}))]},
 {id:'about-story',name:'About Story',group:'About',use:'a personal story told large; needs no big photo',layout:'one column',anchor:'about',nav:'About',grounds:['page','soft','tint'],needs:'headline, text (2 to 4 paragraphs), person, small photo',make:(c,k)=>[inside(head(c),el('div','vbd-who',[pic(c,k),t('p',c.person?.name||k.site.provider||'Your name goes here','vbd-type','Name'),...(c.person?.role?[t('p',c.person.role,'vbd-note','Role')]:[])]),words(paras(c.text,false,'The first line of your story goes here.\n\nThe rest of your story goes here, in first person.')))]},

 {id:'steps-row',name:'Steps Row',group:'Steps',use:'3 to 4 real steps side by side',layout:'step row',anchor:'first-visit',nav:'First visit',grounds:['soft','page','tint'],items:[3,4],needs:'headline, items in order',make:(c,k)=>[inside(head(c),...paras(c.text,true),list(c,4,pair,{tag:'ol',title:'Step'}),...(c.buttons?.length?[acts(c,k)]:[]),...note(c))]},
 {id:'steps-path',name:'Steps Path',group:'Steps',use:'3 to 5 steps on one winding line',layout:'path',anchor:'first-visit',nav:'First visit',grounds:['page','soft','deep'],items:[3,5],needs:'headline, items in order',make:(c,k)=>[inside(head(c),...paras(c.text,true),list(c,4,pair,{tag:'ol',title:'Step'}),...(c.buttons?.length?[acts(c,k)]:[]),...note(c))]},
 {id:'steps-board',name:'Steps Board',group:'Steps',use:'before, during and after a visit, as a clear board',layout:'board',anchor:'first-visit',nav:'First visit',grounds:['soft','tint','page'],items:[3,5],needs:'headline, items (when, what happens)',make:(c,k)=>[inside(head(c),...paras(c.text,true),list(c,3,pair,{tag:'ol',title:'When'}),...(c.buttons?.length?[acts(c,k)]:[]),...note(c))]},

 {id:'quote-band',name:'Quote Band',group:'Trust',use:'one real review with permission, or one sentence from the provider',layout:'big words',anchor:'words',grounds:['tint','deep','soft'],needs:'headline (the quote), person',make:(c,k)=>[inside(t('blockquote',c.headline||'A real quote goes here','vbd-type','Quote'),t('p',c.person?[c.person.name,c.person.role].filter(Boolean).join(', '):k.site.provider||'Who said it goes here','','Who said it'))]},
 {id:'proof-split',name:'Proof Split',group:'Trust',use:'facts a visitor can check: license, training, plans',layout:'two halves',anchor:'credentials',grounds:['soft','page'],items:[3,5],needs:'headline, text, items',make:(c,k)=>[el('div','vbd-grid',[el('div','vbd-side',[head(c),...paras(c.text),...note(c),...(c.buttons?.length?[acts(c,k)]:[])],{name:'Left half'}),list(c,4,pair,{title:'Fact to check'})])]},

 {id:'questions-split',name:'Questions Split',group:'Questions',use:'5 to 10 questions that open and close',layout:'open and close',anchor:'questions',nav:'Questions',grounds:['page','soft'],items:[4,10],needs:'headline, text, items (question, answer)',make:(c,k)=>[inside(words(head(c),paras(c.text),k.site.phone?a('vbd-link vbd-lead','Call '+k.site.phone,digits(k.site.phone),'Phone link'):null),el('div','',(c.items?.length?c.items:Array.from({length:5},(_,i)=>({title:`Question ${i+1} goes here?`,text:'A short, direct answer goes here.'}))).map(x=>el('details','',[t('summary',x.title,'','Question'),t('p',x.text||'','','Answer')],{name:'Question'}))))]},
 {id:'questions-open',name:'Questions Open',group:'Questions',use:'3 to 7 questions with every answer showing; good for search',layout:'two columns',anchor:'questions',nav:'Questions',grounds:['soft','page'],items:[3,7],needs:'headline, items (question, answer)',make:c=>[inside(head(c),...paras(c.text,true),list(c,5,pair,{title:'Question'}),...note(c))]},

 {id:'closing-band',name:'Closing Band',group:'Closing',use:'last call to book: big words over artwork',layout:'big words',anchor:'book',grounds:['deep','tint'],words:9,needs:'headline, text',make:(c,k)=>[inside(el('div','',[head(c),...paras(c.text,true)]),acts(c,k)),draw(k,'edge')]},
 {id:'closing-poster',name:'Closing Poster',group:'Closing',use:'last call to book: artwork or photo half, very large phone number',layout:'photo beside',anchor:'book',grounds:['tint','soft'],words:9,needs:'headline, text, photo optional',make:(c,k)=>[el('div','vbd-grid',[pic(c,k),words(head(c),paras(c.text,true),k.site.phone?a('vbd-tel vbd-type',k.site.phone,digits(k.site.phone),'Phone number'):null,acts(c,k,false))])]},
 {id:'closing-details',name:'Closing Details',group:'Closing',use:'last call to book with hours, area, insurance and crisis help',layout:'details',anchor:'book',grounds:['soft','page','tint'],items:[2,6],needs:'headline, text, items (label, detail)',make:(c,k)=>[inside(words(head(c),paras(c.text,true),acts(c,k)),list(c,4,pair,{title:'Detail'}))]},

 {id:'footer-full',name:'Footer Full',group:'Footer',use:'name, links, crisis help, legal line; added for you',layout:'footer',anchor:'site-footer',grounds:['deep'],needs:'nothing',make:(c,k)=>[inside(t('p',k.site.practice||'Practice name goes here','vbd-type vbd-name','Practice name'),el('div','vbd-cols',[
   el('div','vbd-links',[...(k.site.provider?[t('p',k.site.provider,'','Provider')]:[]),...(k.site.phone?[a('vbd-link',k.site.phone,digits(k.site.phone),'Phone link')]:[]),a('vbd-link',book(k).label,book(k).href,'Booking link'),...(k.site.portal?[a('vbd-link','Patient portal',k.site.portal,'Portal link')]:[])]),
   el('div','vbd-links',k.nav.map(x=>a('vbd-link',x.label,x.href,'Footer link'))),
   el('div','',[t('p','In a crisis, call or text 988. If someone is in danger, call 911. This practice is not an emergency service.','','Crisis help')])]),
   t('p',c.note||`© ${new Date().getFullYear()} ${k.site.practice||'Practice name goes here'}. This website is for information and is not medical advice.`,'vbd-legal','Legal line'))]},
];
const CLASS:Record<string,string>={'header-bar':'vbd-header','hero-split':'vbd-h-split','hero-words':'vbd-h-words','hero-arch':'vbd-h-arch','hero-poster':'vbd-h-poster','hero-letter':'vbd-h-letter','facts-bar':'vbd-facts','signs-list':'vbd-signs','service-mosaic':'vbd-mosaic','service-index':'vbd-index','service-layers':'vbd-layers','about-portrait':'vbd-portrait','about-overlap':'vbd-overlap','about-story':'vbd-story','steps-row':'vbd-steps vbd-row3','steps-path':'vbd-steps vbd-path','steps-board':'vbd-steps vbd-board','quote-band':'vbd-quote','proof-split':'vbd-proof','questions-split':'vbd-qs','questions-open':'vbd-qo','closing-band':'vbd-band','closing-poster':'vbd-poster','closing-details':'vbd-details','footer-full':'vbd-foot'};
export const findDesign=(name:string)=>{const key=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');return DESIGNS.find(d=>d.id===key||d.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')===key);};
export const designOf=(category:unknown)=>typeof category==='string'?DESIGNS.find(d=>d.name===category):undefined;

/** One section as builder items. */
export function designSection(id:string,content:Content={},kit:Partial<Kit>={}):Node{
 const d=findDesign(id);if(!d)throw new Error(`There is no design "${id}". Choose one of: ${DESIGNS.map(x=>x.id).join(', ')}.`);
 const k:Kit={tokens:{},site:{},nav:[],seed:1,ground:d.grounds[0],...kit};
 const cls=`vbd vbd-${k.ground} ${['Opening','Closing'].includes(d.group)?'vbd-wash ':''}${k.tokens.finish&&k.tokens.finish!=='flat'?`vbd-fin-${k.tokens.finish} `:''}${CLASS[d.id]}${d.id==='quote-band'&&(content.headline||'').length>60?' vbd-long':''}${d.id==='hero-words'&&(content.headline||'').split(/\s+/).some(w=>w.length>9)?' vbd-longword':''}`;
 return {tagName:d.group==='Header'?'header':d.group==='Footer'?'footer':'section',name:d.name,vbSection:true,vbCategory:d.name,classes:cls.split(' '),attributes:{id:d.anchor,'data-vb-section':d.name},components:d.make(content,k)};
}

export type PlannedSection={design:string}&Content;
const count=(s?:string)=>(s||'').trim().split(/\s+/).filter(Boolean).length;
/** Checks a whole-page plan against the design rules before anything is built. Returns what to change, or an empty list. */
export function planProblems(plan:PlannedSection[]):string[]{
 const out:string[]=[],body=plan.map(p=>({p,d:findDesign(p.design)}));
 for(const {p,d} of body){if(!d){out.push(`There is no design "${p.design}".`);continue;}
  if(d.words&&count(p.headline)>d.words)out.push(`${d.id}: the headline has ${count(p.headline)} words. Use ${d.words} or fewer.`);
  if(d.items){const n=p.items?.length||0;if(n<d.items[0]||n>d.items[1])out.push(`${d.id}: give ${d.items[0]} to ${d.items[1]} items (you gave ${n}).`);}
  if(!['Header','Footer'].includes(d.group)&&d.id!=='facts-bar'&&!p.headline?.trim())out.push(`${d.id}: the headline is missing.`);}
 const mid=body.filter(x=>x.d&&!['Header','Footer'].includes(x.d.group)) as {p:PlannedSection;d:Design}[];if(mid.length<5||out.length)return out;
 if(mid[0].d.group!=='Opening')out.push('Start with one of the hero designs.');if(mid.filter(x=>x.d.group==='Opening').length>1)out.push('Use only one hero design.');
 if(mid[mid.length-1].d.group!=='Closing')out.push('End with one of the closing designs.');
 for(let i=1;i<mid.length;i++)if(mid[i].d.layout===mid[i-1].d.layout)out.push(`${mid[i-1].d.id} and ${mid[i].d.id} are neighbors with the same layout (${mid[i].d.layout}). Change one or put another section between them.`);
 const seen=new Set<string>();for(const {d} of mid){if(seen.has(d.id))out.push(`${d.id} is used twice. Use a different design the second time.`);seen.add(d.id);}
 if(mid.slice(1,-1).filter(x=>x.d.layout==='photo beside').length>2)out.push('Too many sections with a photo beside words. Use two at most after the opening.');
 return out;
}
/** Whole page: adds the header and footer, links the menu, and alternates the backgrounds. */
export function designPage(plan:PlannedSection[],site:Site,tokens:Record<string,string>):Node[]{
 const list=[...plan];if(!list.some(p=>findDesign(p.design)?.group==='Header'))list.unshift({design:'header-bar'});if(!list.some(p=>findDesign(p.design)?.group==='Footer'))list.push({design:'footer-full'});
 const taken=new Set<string>(),anchors=list.map(p=>{const d=findDesign(p.design)!;let id=d.anchor,i=2;while(taken.has(id))id=`${d.anchor}-${i++}`;taken.add(id);return id;});
 const nav=list.flatMap((p,i)=>{const d=findDesign(p.design)!;return d.nav&&!list.slice(0,i).some(q=>findDesign(q.design)!.nav===d.nav)?[{label:d.nav,href:'#'+anchors[i]}]:[];});
 let before:Ground|''='';return list.map((p,i)=>{const d=findDesign(p.design)!,ground:Ground=d.grounds.find(g=>g!==before)||d.grounds[0];before=d.id==='service-layers'?'deep':d.group==='Header'?'':ground;const node=designSection(p.design,p,{tokens,site,nav,seed:i+1,ground});return {...node,attributes:{...node.attributes,id:anchors[i]}};});
}
