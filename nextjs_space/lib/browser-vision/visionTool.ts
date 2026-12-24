'use client';
import { tool } from '@page-agent/core';
import { readApiResponse } from '@/lib/api-response';
import { z } from 'zod/v4';
import { allowedPage, SENSITIVE_SELECTOR, VISION_POLICY, redact } from './policy';
import { captureScale } from './screenshot-state';
/** Let in-flight scroll/layout settle before a viewport capture (two frames + a short pause). */
async function settle(signal:AbortSignal,ms=150) {
  await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
  await new Promise<void>(r=>setTimeout(r,ms));
  signal.throwIfAborted();
}
export type VisionInput={question:string;reason:string;scope:'viewport'|'full_page'|'element';selector?:string};
export type BrowserContext={executionId:string;page:string;maxScreenshots:number};
export async function postJson(url:string,body:unknown,signal?:AbortSignal) {
  const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  return readApiResponse(r);
}
export function assertCapturePage(page:string) {
  if(location.pathname!==page||!allowedPage(page))throw new Error('This page is protected or the task moved to a different page.');
  if(document.querySelector('[data-sensitive-page]'))throw new Error('This page contains protected information.');
}
export async function captureScreen(input:VisionInput,signal:AbortSignal,options: { maxDimension?: number; quality?: number; privateFeed?: boolean } = {}) {
  const excluded = options.privateFeed ? SENSITIVE_SELECTOR + ', input, textarea, select, [contenteditable], canvas, video, [data-live-feed]' : SENSITIVE_SELECTOR;
  const maxDimension = options.maxDimension ?? VISION_POLICY.maxDimension;
  const quality = options.quality ?? 0.76;
  assertCapturePage(location.pathname);signal.throwIfAborted();
  let target:HTMLElement=document.body;
  if(input.scope==='element') {
    if(!input.selector)throw new Error('Element scope needs a selector.');
    try{target=document.querySelector(input.selector) as HTMLElement;}catch{throw new Error('Invalid CSS selector.');}
    if(!target||!(target instanceof HTMLElement))throw new Error('No matching HTML element.');
    if(target.closest(excluded))throw new Error('Selected element is protected.');
    if(!target.getClientRects().length)throw new Error('Selected element is not visible.');
  }
  const fullW=input.scope==='element'?Math.max(target.scrollWidth,target.getBoundingClientRect().width):Math.max(document.documentElement.scrollWidth,innerWidth);
  const fullH=input.scope==='element'?Math.max(target.scrollHeight,target.getBoundingClientRect().height):Math.max(document.documentElement.scrollHeight,innerHeight);
  const viewportScope=input.scope==='viewport';
  // Full-page/element captures keep the hard pixel limit; a viewport capture of a long page lowers its
  // resolution instead of failing, and is scaled from the visible viewport so it never becomes a thumbnail.
  if(!viewportScope&&fullW*fullH>VISION_POLICY.maxCapturePixels)throw new Error('Page is too large. Inspect a smaller element.');
  if(viewportScope)await settle(signal);
  const sx=scrollX,sy=scrollY;const page=location.href;
  const scale=viewportScope?captureScale({width:innerWidth,height:innerHeight},{width:fullW,height:fullH},maxDimension,VISION_POLICY.maxCapturePixels):Math.min(1,maxDimension/Math.max(fullW,fullH));
  const {domToCanvas}=await import('modern-screenshot');
  let timer:ReturnType<typeof setTimeout>|undefined;
  const abortPromise=new Promise<never>((_,reject)=>{
    timer=setTimeout(()=>reject(new Error('Screenshot capture timed out.')),VISION_POLICY.captureTimeoutMs);
  });
  try {
    const canvas=await Promise.race([domToCanvas(target,{
      width:Math.ceil(fullW),height:Math.ceil(fullH),scale,quality,timeout:7000,maximumCanvasSize:viewportScope?Math.ceil(Math.max(fullW,fullH)*scale):maxDimension,
      backgroundColor:getComputedStyle(document.body).backgroundColor||'#ffffff',
      filter:(n)=>!(n instanceof Element&&n.closest(excluded)),
      onCloneEachNode:(n)=>{
        if(n.nodeType===Node.TEXT_NODE)n.textContent=redact(n.textContent||'');
        if(n instanceof HTMLInputElement||n instanceof HTMLTextAreaElement){n.value='';n.setAttribute('value','');if(n instanceof HTMLTextAreaElement)n.textContent='';}
        if(n instanceof Element){for(const a of Array.from(n.attributes))if(/value|token|secret|password|href|srcdoc/i.test(a.name))n.removeAttribute(a.name);}
      },
    }),abortPromise]);
    signal.throwIfAborted();assertCapturePage(new URL(page).pathname);
    if(location.href!==page)throw new Error('Page moved during capture; inspect again when it is stable.');
    // A scroll during a viewport capture is tolerated: the rendered document is cropped at the *current*
    // scroll position, so the frame matches what the member sees now instead of failing the step.
    if(!viewportScope&&(scrollX!==sx||scrollY!==sy))throw new Error('Page moved during capture; inspect again when it is stable.');
    let output=canvas;
    if(viewportScope) {
      output=document.createElement('canvas');output.width=Math.max(1,Math.round(innerWidth*scale));output.height=Math.max(1,Math.round(innerHeight*scale));
      const ctx=output.getContext('2d');if(!ctx)throw new Error('Screenshot canvas unavailable.');
      // JPEG has no alpha: unpainted viewport space must not turn black.
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,output.width,output.height);
      const cx=Math.min(Math.max(0,Math.round(scrollX*scale)),Math.max(0,canvas.width-output.width));
      const cy=Math.min(Math.max(0,Math.round(scrollY*scale)),Math.max(0,canvas.height-output.height));
      ctx.drawImage(canvas,cx,cy,output.width,output.height,0,0,output.width,output.height);
    }
    const image=output.toDataURL('image/jpeg',quality);
    if(image.length>1_200_000)throw new Error('Screenshot exceeds the size limit. Use a smaller element.');
    return {image,width:output.width,height:output.height};
  }finally{clearTimeout(timer);}
}
export function createVisionTool(context:BrowserContext) {
  let captured=0;
  return tool({
    description:'look_at_screen: inspect an image, chart, layout or visual state when DOM text is insufficient. Returns visual observations, not proof of action success. At most two per task; protected content is excluded.',
    inputSchema:z.object({question:z.string().min(1).max(1000),reason:z.string().min(1).max(500),scope:z.enum(['viewport','full_page','element']).default('viewport'),selector:z.string().max(300).optional()}),
    execute:async function(input,{signal}) {
      assertCapturePage(context.page);
      if(captured>=context.maxScreenshots)return 'Screenshot limit reached. Do not retry or bypass it; continue with safe DOM inspection.';
      try {
        // Server budget is authoritative; failed captures do not consume it.
        const {image}=await captureScreen(input,signal);captured++;
        const result=await postJson('/api/agent/vision',{...input,image,page:context.page,executionId:context.executionId},signal);
        return JSON.stringify({answer:result.answer,observations:result.observations,uncertain:result.uncertain,remaining:result.remaining});
      }catch(e){if(signal.aborted)throw e;console.error('[vision-capture] capture_failed');return 'Visual inspection failed: '+(e instanceof Error?e.message:'Capture unavailable')+'. Do not bypass privacy restrictions.';}
    },
  });
}
