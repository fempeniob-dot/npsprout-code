'use client';
import { useState } from 'react';
import { ArrowUp, ArrowDown, Plus, Eye, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { ArchitectureSchema, buildWebsiteArchitecture, parseArchitecture, slugifyPage, type ArchitecturePage, type WebsiteArchitecture } from '@/lib/website-architecture';

export function WebsitePagesPanel({ value, settings, onChange, onPreview }: { value: WebsiteArchitecture | null; settings: any; onChange: (value: WebsiteArchitecture) => void; onPreview: (slug: string) => void }) {
 const [selected, setSelected] = useState<string | null>(null);
 const [newTitle, setNewTitle] = useState('');
 const architecture = parseArchitecture(value);
 const commit = (next: WebsiteArchitecture) => { const result = ArchitectureSchema.safeParse(next); if (!result.success) { toast.error(result.error.issues[0]?.message || 'Review the page map.'); return false; } onChange(result.data); return true; };
 const create = () => {
   if (!architecture || !newTitle.trim()) return;
   const base = slugifyPage(newTitle) || 'page'; let id = base, n = 2;
   while (architecture.pages.some(p => p.id === id || p.slug === id)) id = `${base}-${n++}`;
   const page: ArchitecturePage = { id, slug:id, title:newTitle.trim().slice(0,90), kind:'custom', parentId:null, enabled:false, headline:newTitle.trim().slice(0,180), description:'', blocks:[{heading:'',body:''}], seoTitle:newTitle.trim().slice(0,100), seoDescription:'' };
   if (commit({...architecture,pages:[...architecture.pages,page]})) { setSelected(id); setNewTitle(''); }
 };
 if (!architecture) return <section className="rounded-xl border p-4 space-y-3"><h3 className="font-semibold">Website pages & navigation</h3><p className="text-sm text-muted-foreground">Add a complete page structure to this draft: About Us, Services, New Patients, Insurance, Resources and Contact, plus pages for your listed specialties. Your homepage and published website stay unchanged until you publish.</p><Button type="button" onClick={() => { const map = buildWebsiteArchitecture(settings, settings.user?.practiceProfile); onChange(map); setSelected('about'); }}>Add website architecture</Button></section>;
 const chosen = architecture.pages.find(p => p.id === selected);
 const move = (id: string, direction: number) => { const pages=[...architecture.pages], page=pages.find(p=>p.id===id); if(!page)return; const siblings=pages.filter(p=>p.parentId===page.parentId&&p.kind!=='home'); const next=siblings[siblings.findIndex(p=>p.id===id)+direction]; if(!next)return; const i=pages.findIndex(p=>p.id===id),j=pages.findIndex(p=>p.id===next.id); [pages[i],pages[j]]=[pages[j],pages[i]]; commit({...architecture,pages}); };
 const ordered = architecture.pages.filter(p=>!p.parentId).flatMap(p=>[p,...architecture.pages.filter(c=>c.parentId===p.id)]);
 return <section className="space-y-4" data-testid="website-pages-panel">
   <div><h3 className="font-semibold text-base">Website pages & navigation</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Every page has its own address. Changes save as a draft; the Publish button updates the website together.</p></div>
   <div className="rounded-xl border overflow-hidden">{ordered.map(p=><div key={p.id} className={`flex items-center gap-1 border-b last:border-0 px-2 py-1 ${p.parentId?'pl-6':''} ${selected===p.id?'bg-primary/5':''}`}><button type="button" className="flex-1 text-left px-2 py-2 min-w-0" onClick={()=>setSelected(p.id)}><span className="block text-sm font-medium truncate">{p.parentId?'↳ ':''}{p.title}</span><span className="block text-[11px] text-muted-foreground truncate">/{p.slug} · {p.enabled?'Included':'Hidden'}</span></button><button type="button" className="p-2 text-muted-foreground" title={`Preview ${p.title}`} aria-label={`Preview ${p.title}`} onClick={()=>onPreview(p.slug)}><Eye size={15}/></button>{p.kind!=='home'&&<><button type="button" className="p-1" onClick={()=>move(p.id,-1)} aria-label={`Move ${p.title} up`}><ArrowUp size={13}/></button><button type="button" className="p-1" onClick={()=>move(p.id,1)} aria-label={`Move ${p.title} down`}><ArrowDown size={13}/></button></>}</div>)}</div>
   <div className="flex gap-2"><Input aria-label="New page title" placeholder="e.g. Programs or Our Team" value={newTitle} onChange={e=>setNewTitle(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();create();}}}/><Button type="button" onClick={create} disabled={!newTitle.trim()||architecture.pages.length>=60}><Plus size={15}/> Add page</Button></div>
   <p className="text-[11px] text-muted-foreground">Add Programs, Locations or treatment pages only when your practice offers them. New pages start hidden.</p>
   {chosen && (chosen.kind==='home' ? <div className="rounded-xl bg-muted/40 p-4 text-sm">Edit the homepage in the Build tab. Its content and sections remain intact.</div> : <PageEditor key={`${chosen.id}-${JSON.stringify(chosen)}`} page={chosen} architecture={architecture} onSave={page=>{if(commit({...architecture,pages:architecture.pages.map(p=>p.id===page.id?page:p)}))toast.success('Page updated in your draft');}} />)}
 </section>;
}
function PageEditor({page,architecture,onSave}:{page:ArchitecturePage;architecture:WebsiteArchitecture;onSave:(p:ArchitecturePage)=>void}) {
 const [draft,setDraft]=useState(page);
 const update=(key:keyof ArchitecturePage,value:any)=>setDraft(p=>({...p,[key]:value}));
 return <div className="rounded-xl border bg-background p-4 space-y-3"><h4 className="font-semibold flex gap-2"><FileText size={16}/> Edit {page.title}</h4>
  <label className="block text-xs space-y-1"><span>Menu label</span><Input maxLength={90} value={draft.title} onChange={e=>update('title',e.target.value)}/></label>
  <label className="block text-xs space-y-1"><span>Page address · changing this changes its link</span><Input value={draft.slug} onChange={e=>update('slug',e.target.value)} /></label>
  <label className="block text-xs space-y-1"><span>Menu group</span><select className="w-full rounded-md border bg-background p-2 text-sm" value={draft.parentId||''} onChange={e=>update('parentId',e.target.value||null)}><option value="">Top-level page</option>{architecture.pages.filter(p=>!p.parentId&&p.kind!=='home'&&p.id!==draft.id).map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
  <label className="block text-xs space-y-1"><span>Headline</span><Input maxLength={180} value={draft.headline} onChange={e=>update('headline',e.target.value)}/></label>
  <label className="block text-xs space-y-1"><span>Introduction</span><Textarea maxLength={700} rows={3} value={draft.description} onChange={e=>update('description',e.target.value)}/></label>
  <h5 className="text-xs font-semibold pt-2">Page sections</h5>{draft.blocks.map((b,i)=><div key={i} className="rounded-lg border p-3 space-y-2"><Input aria-label={`Section ${i+1} heading`} placeholder="Section heading" value={b.heading} onChange={e=>update('blocks',draft.blocks.map((x,n)=>n===i?{...x,heading:e.target.value}:x))}/><Textarea aria-label={`Section ${i+1} text`} rows={5} value={b.body} onChange={e=>update('blocks',draft.blocks.map((x,n)=>n===i?{...x,body:e.target.value}:x))}/><div className="flex gap-3"><button type="button" disabled={!i} className="text-xs disabled:opacity-30" onClick={()=>{const blocks=[...draft.blocks];[blocks[i-1],blocks[i]]=[blocks[i],blocks[i-1]];update('blocks',blocks);}}>Move up</button><button type="button" className="text-xs text-destructive" onClick={()=>update('blocks',draft.blocks.filter((_,n)=>n!==i))}>Remove section</button></div></div>)}
  <Button type="button" variant="outline" size="sm" disabled={draft.blocks.length>=16} onClick={()=>update('blocks',[...draft.blocks,{heading:'',body:''}])}>Add section</Button>
  <details className="border-t pt-3"><summary className="text-sm cursor-pointer">Search appearance</summary><label className="block text-xs mt-3">Search title<Input maxLength={100} value={draft.seoTitle} onChange={e=>update('seoTitle',e.target.value)}/></label><label className="block text-xs mt-3">Search description<Textarea maxLength={300} value={draft.seoDescription} onChange={e=>update('seoDescription',e.target.value)}/></label></details>
  <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={draft.enabled} onChange={e=>update('enabled',e.target.checked)}/> Include this page when the website is published</label>
  <Button type="button" className="w-full" onClick={()=>onSave(draft)}>Save page to draft</Button>
 </div>;
}
