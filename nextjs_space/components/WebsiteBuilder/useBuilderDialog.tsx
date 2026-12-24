'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';

export type BuilderDialogOptions={title:string;description:string;label?:string;defaultValue?:string;placeholder?:string;confirmLabel:string;cancelLabel?:string;destructive?:boolean};
export type RequestBuilderDialog=(options:BuilderDialogOptions)=>Promise<string|null>;

export function useBuilderDialog(){
 const [options,setOptions]=useState<BuilderDialogOptions|null>(null);
 const [value,setValue]=useState('');
 const pending=useRef<((value:string|null)=>void)|null>(null);
 const trigger=useRef<HTMLElement|null>(null);
 const request=useCallback<RequestBuilderDialog>((next)=>{
  pending.current?.(null);
  trigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  setValue(next.defaultValue||'');setOptions(next);
  return new Promise(resolve=>{pending.current=resolve;});
 },[]);
 const finish=useCallback((result:string|null)=>{const resolve=pending.current;pending.current=null;setOptions(null);resolve?.(result);},[]);
 useEffect(()=>()=>{pending.current?.(null);pending.current=null;},[]);
 const dialog=<Dialog.Root open={!!options} onOpenChange={open=>{if(!open)finish(null);}}>
  <Dialog.Portal>
   <Dialog.Overlay className="fixed inset-0 z-[200] bg-black/55 backdrop-blur-sm"/>
   <Dialog.Content className="fixed left-1/2 top-1/2 z-[201] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-background p-6 text-foreground shadow-2xl" onCloseAutoFocus={e=>{e.preventDefault();if(trigger.current?.isConnected)trigger.current.focus();}} onInteractOutside={e=>e.preventDefault()}>
    <Dialog.Title className="pr-8 text-xl font-semibold">{options?.title}</Dialog.Title>
    <Dialog.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">{options?.description}</Dialog.Description>
    <form onSubmit={e=>{e.preventDefault();if(options?.label&&!value.trim())return;finish(options?.label?value.trim():'confirmed');}}>
     {options?.label&&<label className="mt-5 flex flex-col gap-2 text-sm font-medium"><span>{options.label}</span><Input autoFocus required value={value} placeholder={options.placeholder} onChange={e=>setValue(e.target.value)}/></label>}
     <div className="mt-6 flex flex-wrap justify-end gap-2">
      <Button type="button" variant="outline" autoFocus={!options?.label} onClick={()=>finish(null)}>{options?.cancelLabel||'Cancel'}</Button>
      <Button type="submit" variant={options?.destructive?'destructive':'default'} disabled={!!options?.label&&!value.trim()}>{options?.confirmLabel}</Button>
     </div>
    </form>
    <Dialog.Close asChild><button type="button" aria-label="Close dialog" className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><X size={18}/></button></Dialog.Close>
   </Dialog.Content>
  </Dialog.Portal>
 </Dialog.Root>;
 return {request,dialog};
}
