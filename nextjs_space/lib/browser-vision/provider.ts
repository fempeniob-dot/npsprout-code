import { DEFAULT_MODEL, listModels } from '@/lib/copilot/models';
import { fail } from './server';
import { completionResponse, CompletionError } from '@/lib/copilot/completion-response';
export const VISION_MODEL = process.env.BROWSER_VISION_MODEL || DEFAULT_MODEL;
const GATEWAY = 'https://apps.abacus.ai/v1';
let visionCheck: {model:string;at:number} | null = null;
export async function imageModel() {
  if (visionCheck?.model === VISION_MODEL && Date.now()-visionCheck.at < 600000) return VISION_MODEL;
  const key = process.env.ABACUSAI_API_KEY; if (!key) return fail(503,'AI is not configured');
  const r = await fetch(`${GATEWAY}/models`,{headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(10000),cache:'no-store'});
  if (!r.ok) return fail(503,'Cannot verify vision model capabilities');
  const data = await r.json();
  const m = data.data?.find((x:any)=>x.id===VISION_MODEL);
  if (!m?.input_modalities?.includes('image')) return fail(503,'Configured vision model does not advertise image input');
  visionCheck={model:VISION_MODEL,at:Date.now()}; return VISION_MODEL;
}
export async function textModel(id?: string) {
  const models = await listModels();
  const m = models.find(m=>m.id===(id && id!=='default'?id:DEFAULT_MODEL));
  if (!m) return fail(400,'Model is not permitted');
  return m.id;
}
export async function provider(body: Record<string,unknown>, signal?: AbortSignal) {
  const key=process.env.ABACUSAI_API_KEY; if(!key) return fail(503,'AI is not configured');
  const timer=new AbortController(); const t=setTimeout(()=>timer.abort(),90000);
  const abort=()=>timer.abort(); signal?.addEventListener('abort',abort,{once:true});
  try {
    return await completionResponse(()=>fetch(`${GATEWAY}/chat/completions`,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:timer.signal,cache:'no-store'}));
  } catch(e) { if(timer.signal.aborted) return fail(504,'Model request timed out or was cancelled'); if(e instanceof CompletionError) return fail(e.status,e.message); throw e; }
  finally {clearTimeout(t);signal?.removeEventListener('abort',abort);}
}
