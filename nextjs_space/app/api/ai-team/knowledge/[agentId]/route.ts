export const dynamic='force-dynamic';
export const maxDuration=120;
import { after, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { knowledgeService, KnowledgeError } from '@/lib/ai-team/knowledge-service';
import { knowledgeAgent, KB_MAX_BYTES } from '@/lib/ai-team/knowledge-policy';
import { z } from 'zod/v4';
const command=z.object({action:z.enum(['approve','disable','retry','cancel','process']),id:z.string().min(1).max(100),revision:z.number().int().min(1)});
const source=z.object({title:z.string().min(1).max(160),kind:z.enum(['text','url']),text:z.string().max(120000).optional(),url:z.string().max(2000).optional()});
async function principal(params:Promise<{agentId:string}>){const session=await auth();if(!session?.user?.id)throw new KnowledgeError('Please sign in.',401);const {agentId}=await params;return {userId:session.user.id,agentId:knowledgeAgent(agentId).id};}
function failure(error:unknown){console.error('[agent-knowledge/API]',error instanceof Error?error.name:'Error');return NextResponse.json({error:error instanceof KnowledgeError?error.message:error instanceof z.ZodError?'Check the source details and try again.':'The knowledge request could not finish. Please retry.'},{status:error instanceof KnowledgeError?error.status:error instanceof z.ZodError?400:500});}
async function boundedBody(req:Request){const reader=req.body?.getReader();if(!reader)throw new KnowledgeError('No source provided.');const chunks:Uint8Array[]=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>KB_MAX_BYTES+65536){await reader.cancel();throw new KnowledgeError('Upload exceeds the 8 MB limit.',413);}chunks.push(value);}}finally{reader.releaseLock();}return new Request(req.url,{method:'POST',headers:req.headers,body:Buffer.concat(chunks)});}
export async function GET(req:Request,{params}:{params:Promise<{agentId:string}>}){try{const own=await principal(params);const url=new URL(req.url),id=url.searchParams.get('id'),query=url.searchParams.get('q');return NextResponse.json(id?await knowledgeService.detail(own,id):query!==null?{results:await knowledgeService.search(own,query.slice(0,300))}:await knowledgeService.list(own),{headers:{'Cache-Control':'no-store'}});}catch(e){return failure(e);}}
export async function POST(req:Request,{params}:{params:Promise<{agentId:string}>}){try{
 const own=await principal(params);const origin=req.headers.get('origin');if(!origin||new URL(origin).host!==(req.headers.get('x-forwarded-host')||req.headers.get('host')||new URL(req.url).host))throw new KnowledgeError('Request origin is not allowed.',403);
 const body=await boundedBody(req);let row:{id:string};
 if(body.headers.get('content-type')?.includes('multipart/form-data')){const form=await body.formData();const file=form.get('file');if(!(file instanceof File))throw new KnowledgeError('Choose a file.');if(file.size>KB_MAX_BYTES)throw new KnowledgeError('Upload exceeds 8 MB.',413);row=await knowledgeService.create(own,{kind:'file',title:String(form.get('title')||file.name),name:file.name,bytes:Buffer.from(await file.arrayBuffer()),mime:file.type});}
 else {const json=await body.json();if(json.action){const c=command.parse(json);if(c.action==='process'){await knowledgeService.detail(own,c.id);}else await knowledgeService.transition(own,c.id,c.revision,c.action);if(c.action==='retry'||c.action==='process')after(()=>knowledgeService.process(own,c.id));return NextResponse.json({ok:true});}row=await knowledgeService.create(own,source.parse(json));}
 after(()=>knowledgeService.process(own,row.id));return NextResponse.json(row,{status:202});
 }catch(e){return failure(e);}}
