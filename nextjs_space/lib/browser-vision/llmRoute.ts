import { z } from 'zod';
import { principal, assertRequestPage, execution, readJson, throttle, consume, fail, errorResponse } from './server';
import { textModel, provider } from './provider';
import { redact } from './policy';
const message=z.object({role:z.enum(['system','user','assistant','tool']),content:z.string().max(150000).nullable().optional(),tool_call_id:z.string().max(100).optional(),tool_calls:z.array(z.unknown()).max(4).optional()}).strict();
const schema=z.object({model:z.string().max(120).optional(),messages:z.array(message).min(1).max(100),tools:z.array(z.unknown()).max(30).optional(),tool_choice:z.unknown().optional(),parallel_tool_calls:z.boolean().optional(),temperature:z.number().min(0).max(1).optional(),max_tokens:z.number().int().min(100).max(4000).optional(),response_format:z.unknown().optional(),stream:z.literal(false).optional()}).strict();
export async function POST(req:Request) {
  try {
    const p=await principal(req);throttle(p,'llm',40);
    assertRequestPage(req,req.headers.get('x-browser-page'));
    const e=await execution(p,req.headers.get('x-browser-execution'),req.headers.get('x-browser-page'));
    const parsed=schema.safeParse(await readJson(req,700000));if(!parsed.success)return fail(400,'Invalid text request; screenshots must use the vision endpoint');
    await consume(e,'calls',35);
    const b=parsed.data; const model=await textModel(b.model);
    const data=await provider({...b,model,stream:false,max_tokens:b.max_tokens||2200,messages:b.messages.map(m=>({...m,content:typeof m.content==='string'?redact(m.content):m.content}))},req.signal);
    return Response.json(data,{headers:{'Cache-Control':'no-store'}});
  }catch(e){return errorResponse(e);}
}
