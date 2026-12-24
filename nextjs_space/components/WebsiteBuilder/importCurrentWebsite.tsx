'use client';
import {createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {PublicSiteView} from '@/components/public-site-view';
import {parseArchitecture} from '@/lib/website-architecture';
import {getFontPairing} from '@/lib/website-theme-presets';
import {DEFAULT_TOKENS, type Node, type WebsiteDocument} from '@/lib/visual-builder/types';
import navStyles from '@/components/website-architecture.module.css';

/** Read the real renderer, not a parallel approximation of its templates. No saved data is changed here. */
export async function importCurrentWebsite(settings:any):Promise<WebsiteDocument> {
  const frame=document.createElement('iframe');
  frame.title='Preparing current website design';
  frame.setAttribute('aria-hidden','true');
  Object.assign(frame.style,{position:'fixed',left:'-20000px',top:'0',width:'1440px',height:'900px',border:'0',visibility:'hidden'});
  document.body.append(frame);
  const target=frame.contentDocument!;
  const sourceStyles=new Set<string>();
  const copyStyles=()=>{
    for(const sheet of Array.from(document.styleSheets)){
      try{sourceStyles.add(Array.from(sheet.cssRules).map(r=>r.cssText).join('\n'));}
      catch{if(!sheet.href?.startsWith('https://fonts.googleapis.com/'))throw new Error('A website stylesheet could not be read. The existing draft has not been replaced.');}
    }
    target.head.innerHTML='';
    const style=target.createElement('style');style.textContent=[...sourceStyles].join('\n');target.head.append(style);
  };
  const mount=target.createElement('div');target.body.append(mount);
  const root=createRoot(mount);
  try {
    copyStyles();
    const architecture=parseArchitecture(settings.siteArchitecture);
    const pages=architecture?.pages||[{id:'home',slug:'',title:'Home',kind:'home',enabled:true,seoTitle:settings.seoTitle,seoDescription:settings.seoDescription}];
    if(pages.length>50)throw new Error('This website has more than 50 pages. Nothing has been replaced.');
    const result:WebsiteDocument={version:1,name:settings.user?.practiceProfile?.practiceName||settings.user?.name||'My website',homePage:'home',context:{business:settings.user?.practiceProfile?.practiceName||'',audience:'',tone:settings.tone||'',purpose:''},tokens:{...DEFAULT_TOKENS,primary:settings.primaryColor||DEFAULT_TOKENS.primary},reusable:[],project:{pages:[],styles:[]},sourceDesign:{version:1,css:'',fonts:[],importedAt:new Date().toISOString()}};
    let serial=0;
    const encode=(node:ChildNode):Node|null=>{
      if(node.nodeType===3)return {type:'textnode',content:(node.textContent||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')};
      if(node.nodeType!==1)return null;
      const el=node as HTMLElement,tag=el.tagName.toLowerCase();
      if(['script','style','link','noscript'].includes(tag))return null;
      const attrs:Record<string,string>={};
      for(const a of Array.from(el.attributes))if(!/^on/i.test(a.name)&&!['class','style','srcset','sizes','data-nimg'].includes(a.name))attrs[a.name]=a.value;
      if(!attrs.id)attrs.id=`source-${++serial}`;
      if(attrs.href?.startsWith('#website-preview')){
        const slug=attrs.href.slice('#website-preview'.length).replace(/^\//,'');
        const page=pages.find(p=>p.slug===slug);if(page)attrs.href=`page:${page.id}`;
      }
      if(attrs.href==='#contact'&&architecture){const contact=pages.find(p=>p.kind==='contact');if(contact)attrs.href=`page:${contact.id}`;}
      const style:Record<string,string>={};for(const key of Array.from(el.style||[]))style[key]=el.style.getPropertyValue(key);
      const children=Array.from(el.childNodes).map(encode).filter((n):n is Node=>!!n);
      return {tagName:tag,type:tag==='svg'?'svg':el.namespaceURI==='http://www.w3.org/2000/svg'?'svg-in':tag==='img'?'image':tag==='a'?'link':undefined,attributes:attrs,classes:Array.from(el.classList),style,components:children,...(['section','header','footer'].includes(tag)?{vbSection:true,name:el.querySelector('h1,h2')?.textContent||tag}:{})};
    };
    for(const page of pages){
      // React and react-dom resolve separate ReactNode declarations in the hosted types.
      // Bridge only this renderer boundary; the element and its props remain type-checked.
      const element=createElement(PublicSiteView,{key:page.id,settings,preview:true,ownerPreview:true,pageSlug:page.slug});
      flushSync(()=>root.render(element as unknown as Parameters<typeof root.render>[0]));
      const site=mount.querySelector<HTMLElement>('.pmh-site');if(!site)throw new Error('The current website did not render. Your previous draft is retained.');
      site.querySelectorAll('style').forEach(s=>sourceStyles.add(s.textContent||''));
      const copy=site.cloneNode(true) as HTMLElement;
      // React menu state becomes explicit, portable structured markup and a small shared runtime.
      const nav=copy.querySelector<HTMLElement>('nav[aria-label="Website pages"]');
      const menu=copy.querySelector<HTMLElement>('button[aria-label="Open page menu"]');
      if(nav&&menu){nav.id=`source-nav-${page.id}`;menu.setAttribute('data-vb-toggle',nav.id);menu.setAttribute('data-vb-open-class',navStyles.open);}
      if(architecture)for(const group of architecture.pages.filter(p=>!p.parentId)){
        const button=Array.from(copy.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===`Show ${group.title} pages`);
        if(!button)continue;
        const dropdown=target.createElement('div');dropdown.className=navStyles.dropdown;dropdown.id=`source-menu-${page.id}-${group.id}`;dropdown.hidden=true;
        for(const child of architecture.pages.filter(p=>p.parentId===group.id&&p.enabled)){
          const link=target.createElement('a');link.href=`page:${child.id}`;link.textContent=child.title;dropdown.append(link);
        }
        button.parentElement?.parentElement?.append(dropdown);button.setAttribute('data-vb-toggle',dropdown.id);
      }
      // Remove loading hints so off-screen images display immediately on the editable canvas.
      copy.querySelectorAll('img').forEach(img=>img.setAttribute('loading','eager'));
      const component=encode(copy)!;
      result.project.pages.push({id:page.id,name:page.title,slug:page.slug,visible:page.enabled,seoTitle:page.seoTitle||'',description:page.seoDescription||'',frames:[{component:{type:'wrapper',components:[component]}}]});
      if(page.kind==='home')result.homePage=page.id;
    }
    // Includes component styles loaded by the renderer, responsive/container rules and pseudo-elements.
    copyStyles();
    result.sourceDesign!.css=[...sourceStyles].join('\n');
    const font=getFontPairing(settings.fontPairing).googleHref;
    result.sourceDesign!.fonts=font?[font]:[];
    return result;
  } finally {root.unmount();frame.remove();}
}
