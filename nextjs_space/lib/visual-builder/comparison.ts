import type {WebsiteDocument,Node} from './types';
/** Stable ordering makes content detection independent of JSON object-key order. */
export function stable(value:unknown):string {
 if(value===undefined)return 'null';
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return `[${value.map(stable).join(',')}]`;
 return `{${Object.entries(value as Record<string,unknown>).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${JSON.stringify(k)}:${stable(v)}`).join(',')}}`;
}
export function structure(document:WebsiteDocument){
 const node=(n:Node):unknown=>[n.attributes?.id||'',n.type||'',n.tagName||'',n.vbSection||'',Array.isArray(n.components)?n.components.map(node):[]];
 return stable(document.project.pages.map(p=>[p.id,node(p.frames[0].component)]));
}
export type VersionChange={category:string;location:string;detail:string};
export function compareDocuments(before:WebsiteDocument,after:WebsiteDocument):VersionChange[]{
 const changes:VersionChange[]=[];
 const add=(category:string,location:string,detail:string)=>changes.push({category,location,detail});
 const text=(n:Node):unknown=>[n.content||'',typeof n.components==='string'?n.components:'',n.attributes,Array.isArray(n.components)?n.components.map(text):[]];
 const styles=(n:Node):unknown=>[n.style,n.classes,Array.isArray(n.components)?n.components.map(styles):[]];
 const layout=(n:Node):unknown=>[n.tagName,n.type,Object.fromEntries(Object.entries(n.style||{}).filter(([k])=>/display|grid|flex|gap|width|height|position|margin|padding|align|justify|order/.test(k))),Array.isArray(n.components)?n.components.map(layout):[]];
 for(const p of before.project.pages)if(!after.project.pages.some(x=>x.id===p.id))add('Pages',p.name,'Page removed');
 for(const p of after.project.pages){
  const old=before.project.pages.find(x=>x.id===p.id);
  if(!old){add('Pages',p.name,'Page added');continue;}
  for(const key of ['name','slug','seoTitle','description','ogImage','visible'] as const)if(stable(old[key])!==stable(p[key]))add('Pages',p.name,`${key} changed`);
  if(stable(old.ownCss||'')!==stable(p.ownCss||''))add('Styling',p.name,'Page CSS changed');
  const sections=(n:Node)=>{const out:Node[]=[];const scan=(v:Node)=>{if(v.vbSection||['section','header','footer'].includes(v.tagName||''))out.push(v);if(Array.isArray(v.components))v.components.forEach(scan);};scan(n);return out;};
  const a=sections(old.frames[0].component),b=sections(p.frames[0].component);
  const key=(n:Node,i:number)=>String(n.attributes?.id||`${n.name||n.vbSection||n.tagName}-${i}`);
  const aKeys=a.map(key),bKeys=b.map(key);
  a.forEach((n,i)=>{if(!bKeys.includes(aKeys[i]))add('Removed sections',p.name,String(n.name||n.vbSection||n.tagName));});
  b.forEach((n,i)=>{if(!aKeys.includes(bKeys[i]))add('Added sections',p.name,String(n.name||n.vbSection||n.tagName));});
  if(stable(text(old.frames[0].component))!==stable(text(p.frames[0].component)))add('Content',p.name,'Text, links, media or element attributes changed');
  if(stable(styles(old.frames[0].component))!==stable(styles(p.frames[0].component)))add('Styling',p.name,'Element colors, typography, classes or styling changed');
  if(stable(layout(old.frames[0].component))!==stable(layout(p.frames[0].component))||stable(aKeys)!==stable(bKeys))add('Layout',p.name,'Element layout, structure or section order changed');
 }
 if(stable(before.project.pages.map(p=>p.id))!==stable(after.project.pages.map(p=>p.id)))add('Pages','Website','Page order or membership changed');
 if(before.homePage!==after.homePage)add('Pages','Website','Homepage changed');
 if(stable(before.sourceDesign)!==stable(after.sourceDesign))add('Styling','Imported design','Original website stylesheet or fonts changed');
 if(stable(before.ownCss||'')!==stable(after.ownCss||''))add('Styling','Website','Shared CSS changed');
 if(stable(before.tokens)!==stable(after.tokens))add('Styling','Global design','Design tokens changed');
 const responsive=(d:WebsiteDocument)=>d.project.styles.filter(s=>s.mediaText);
 if(stable(responsive(before))!==stable(responsive(after)))add('Responsive','Website','Tablet/mobile media-query styles changed');
 if(stable(before.project.styles.filter(s=>!s.mediaText))!==stable(after.project.styles.filter(s=>!s.mediaText)))add('Styling','Website','Shared CSS rules changed');
 if(before.name!==after.name)add('Content','Website','Website name changed');
 if(Boolean(before.websiteChat)!==Boolean(after.websiteChat))add('Settings','Website',after.websiteChat?'Website chat turned on':'Website chat turned off');
 if(stable(before.context)!==stable(after.context))add('Content','Website','AI context changed');
 if(stable(before.reusable)!==stable(after.reusable))add('Content','Library','Reusable sections changed');
 if(!changes.length&&stable(before)!==stable(after))add('Other','Website','Document settings changed');
 return changes;
}
