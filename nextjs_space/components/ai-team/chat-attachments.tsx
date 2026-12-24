'use client';
import {useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import {Download,FileText,Loader2,Paperclip,Trash2,X} from 'lucide-react';
import {CHAT_FILE_ACCEPT,validateFile,attachmentLink,type ChatFileView} from '@/lib/ai-team/file-types';
const button='rounded-full border border-[#e7e1d6] bg-white px-3 py-1.5 text-xs font-medium text-[#14362a] hover:bg-[#f2f6f2] disabled:opacity-50';
async function response(r:Response){const d=await r.json();if(!r.ok)throw new Error(d.error||'Request failed.');return d;}

/** Validates and uploads files through NP Sprout's presigned S3 chat-file pipeline. */
export async function uploadChatFiles(files: File[], existingCount = 0): Promise<ChatFileView[]> {
  if (!files.length) return [];
  if (existingCount + files.length > 6) throw new Error('Attach up to six files per message.');
  const added: ChatFileView[] = [];
  for (const file of files) {
    validateFile(file.name, file.size);
    const init = await response(
      await fetch('/api/ai-team/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'init', name: file.name, size: file.size }),
      })
    );
    try {
      const put = await fetch(init.uploadUrl, { method: 'PUT', headers: { 'Content-Type': init.contentType }, body: file });
      if (!put.ok) throw new Error(`Upload failed for ${file.name}.`);
      const d = await response(
        await fetch('/api/ai-team/files', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'complete', fileId: init.fileId }),
        })
      );
      added.push(d.file);
    } catch (e) {
      await fetch(`/api/ai-team/files/${init.fileId}`, { method: 'DELETE' }).catch(() => {});
      throw e;
    }
  }
  return added;
}
export function AttachmentCard({file,onPlace,disabled=false}:{file:ChatFileView;onPlace?:(message:string)=>void;disabled?:boolean}){
 const [failed,setFailed]=useState(false),[confirm,setConfirm]=useState(false),[location,setLocation]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function useImage(){setBusy(true);setError('');try{
  const d=await response(await fetch('/api/ai-team/files',{cache:'no-store'}));if(!d.website?.id)throw new Error('Create your website first, then add this image.');
  const out=await response(await fetch(`/api/ai-team/files/${file.id}/website`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({websiteId:d.website.id,confirmPublic:true})}));
  setConfirm(false);onPlace?.(`I approved using my image "${out.asset.name}" in my website. It is now in my website Media library at ${out.asset.url}. Place this exact existing image in ${location.trim()} in the draft at ${out.path}. Do not generate a replacement. I approve the draft edit: complete the placement, save and verify. Do not publish.`);
 }catch(e){setError(e instanceof Error?e.message:'Unable to add image.');}finally{setBusy(false);}}
 return <div data-chat-file={file.id} className="mt-2 min-w-0 rounded-xl border border-[#e7e1d6] bg-white p-2 text-[#14362a]">
  {file.previewUrl&&!failed&&<div className="relative mb-2 aspect-video overflow-hidden rounded-lg bg-[#f6f7f5]"><Image src={file.previewUrl} alt={file.name} fill unoptimized sizes="280px" className="object-contain" onError={()=>setFailed(true)}/></div>}
  <div className="flex items-center gap-2"><FileText className="h-4 w-4 shrink-0"/><span className="min-w-0 flex-1 truncate text-xs" title={file.name}>{file.name}</span><a href={file.downloadUrl} download={file.name} aria-label={`Download ${file.name}`} className="p-1"><Download className="h-4 w-4"/></a></div>
  <p className="mt-1 text-[10px] text-[#526458]">{Math.ceil(file.size/1024)} KB · Private{file.source==='generated'?' · AI-generated':''}{file.source==='edited'?' · New version':''}</p>
  {file.previewUrl&&onPlace&&<button type="button" disabled={disabled||busy} className={`${button} mt-2`} onClick={()=>setConfirm(!confirm)}>Use in website</button>}
  {confirm&&<div className="mt-2 space-y-2 text-xs"><p>This copies the image to public website media. Do not use patient or confidential photos. The site itself is not published.</p><label className="block">Where should it go?<input value={location} onChange={e=>setLocation(e.target.value)} placeholder="e.g. homepage hero" className="mt-1 w-full rounded-lg border p-2 text-[#14362a]"/></label><button className={button} type="button" disabled={busy||disabled||!location.trim()} onClick={useImage}>{busy?'Adding…':'Confirm public image & place in draft'}</button></div>}
  {error&&<p role="alert" className="mt-2 text-xs text-[#a35a3b]">{error}</p>}
 </div>;
}
export type AttachmentPanel='files'|'link'|'tools'|null;
export function ChatAttachmentPanel({mode,onClose,selected,onSelect,onLink,onGenerate,onUploading}:{mode:AttachmentPanel;onClose:()=>void;selected:ChatFileView[];onSelect:(files:ChatFileView[])=>void;onLink:(text:string)=>void;onGenerate:()=>void;onUploading:(value:boolean)=>void}){
 const [library,setLibrary]=useState<ChatFileView[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[link,setLink]=useState('');const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(mode!=='files')return;setError('');let live=true;fetch('/api/ai-team/files',{cache:'no-store'}).then(response).then(d=>{if(live)setLibrary(d.files||[]);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[mode]);
  async function upload(files:File[]){if(loading||!files.length)return;setLoading(true);onUploading(true);setError('');let added:ChatFileView[]=[];
   try{added=await uploadChatFiles(files,selected.length);}
   catch(e){console.error('[chat-upload] failed');setError(e instanceof Error?e.message:'Upload failed.');}finally{if(added.length){onSelect([...selected,...added]);setLibrary(prev=>[...added,...prev]);}setLoading(false);onUploading(false);if(input.current)input.current.value='';}}
 async function remove(f:ChatFileView){if(!window.confirm(`Permanently delete ${f.name} from your chat files? Website copies are kept.`))return;try{await response(await fetch(`/api/ai-team/files/${f.id}`,{method:'DELETE'}));setLibrary(p=>p.filter(x=>x.id!==f.id));onSelect(selected.filter(x=>x.id!==f.id));}catch(e){setError(e instanceof Error?e.message:'Delete failed.');}}
 if(!mode)return null;
 return <section aria-label="Chat attachments and tools" className="mb-3 max-h-80 space-y-3 overflow-y-auto rounded-2xl border border-[#e7e1d6] bg-[#faf8f4] p-3 text-[#14362a]">
  <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{mode==='files'?'Files & photos':mode==='link'?'Link or embed':'Agent tools'}</h3><button type="button" disabled={loading} onClick={onClose} aria-label="Close attachment panel"><X className="h-4 w-4"/></button></div>
  {mode==='files'&&<><div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void upload(Array.from(e.dataTransfer.files));}} onPaste={e=>{const files=Array.from(e.clipboardData.files);if(files.length){e.preventDefault();void upload(files);}}} className="rounded-xl border border-dashed border-[#a6b9aa] bg-white p-3 text-center" tabIndex={0}>
   <input ref={input} type="file" multiple accept={CHAT_FILE_ACCEPT} className="sr-only" aria-label="Upload chat files" onChange={e=>void upload(Array.from(e.target.files||[]))}/>
   <button type="button" className={button} disabled={loading} onClick={()=>input.current?.click()}>{loading?<Loader2 className="mr-1 inline h-3 w-3 animate-spin"/>:<Paperclip className="mr-1 inline h-3 w-3"/>}{loading?'Uploading…':'Choose files or photos'}</button><p className="mt-2 text-[11px]">Drop or paste here · 25 MB each · up to 6 per message</p><p className="mt-1 text-[10px] text-[#526458]">PDF, DOCX, XLSX, CSV, TXT, MD, JSON and images. Private storage; attached files are shared with AI for your request. No patient records.</p></div>
   {library.length>0&&<div className="space-y-1"><p className="text-[11px] font-semibold">Your recent files</p>{library.map(f=><div key={f.id} className="flex items-center gap-1 rounded-lg bg-white px-2 py-1"><button type="button" disabled={loading||selected.some(x=>x.id===f.id)||selected.length>=6} onClick={()=>onSelect([...selected,f])} className="min-w-0 flex-1 truncate py-1 text-left text-xs disabled:opacity-50">{selected.some(x=>x.id===f.id)?'✓ ':''}{f.name}</button><a href={f.downloadUrl} download={f.name} aria-label={`Download ${f.name}`} className="p-1"><Download className="h-3 w-3"/></a><button type="button" aria-label={`Delete ${f.name}`} disabled={loading} onClick={()=>void remove(f)} className="p-1"><Trash2 className="h-3 w-3"/></button></div>)}</div>}</>}
  {mode==='link'&&<><p className="text-xs">Paste a website URL or iframe embed. Only its HTTPS source link is attached; scripts never run in chat.</p><textarea aria-label="Link or embed code" value={link} onChange={e=>setLink(e.target.value)} rows={3} className="w-full rounded-lg border p-2 text-xs"/><button type="button" className={button} onClick={()=>{try{const url=attachmentLink(link);onLink(`Source ${link.trim().startsWith('<')?'embed':'link'}: ${url}`);setLink('');onClose();}catch(e){setError((e as Error).message);}}}>Add to message</button></>}
  {mode==='tools'&&<div className="space-y-2 text-xs"><p><strong>Available:</strong> read attachments, create/edit TXT/MD/CSV/JSON, generate images, search the web, and approved in-app browser actions.</p><p>PDF, DOCX and XLSX can be read; their original formatting is not edited. Originals are kept when a new text version is created.</p><button type="button" className={button} onClick={()=>{onGenerate();onClose();}}>Generate an image…</button><p className="border-t border-[#e7e1d6] pt-2"><strong>MCP & plug-ins: not connected.</strong> External services need configuration and their own permissions; they are not automatically enabled.</p></div>}
  {error&&<p role="alert" className="text-xs text-[#a35a3b]">{error}</p>}
 </section>;
}
