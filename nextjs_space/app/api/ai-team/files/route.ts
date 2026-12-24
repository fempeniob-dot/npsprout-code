export const dynamic='force-dynamic';
import {NextResponse} from 'next/server';
import {auth} from '@/auth';
import {prisma} from '@/lib/db';
import {allowMessage} from '@/lib/support/shared';
import {beginFile,completeFile,fileView} from '@/lib/ai-team/files';
import {freeUserPreviewActive} from '@/lib/preview-actor';
export async function GET(){const s=await auth();if(!s?.user?.id)return NextResponse.json({error:'Please sign in'},{status:401});const files=await prisma.agentChatFile.findMany({where:{userId:s.user.id,complete:true},orderBy:{createdAt:'desc'},take:40});const website=await prisma.websiteSettings.findUnique({where:{userId:s.user.id},select:{id:true,slug:true}});return NextResponse.json({files:files.map(fileView),website},{headers:{'Cache-Control':'no-store'}});}
export async function POST(req:Request){
 const s=await auth();if(!s?.user?.id)return NextResponse.json({error:'Please sign in'},{status:401});
 if(freeUserPreviewActive(s))return NextResponse.json({error:'Uploads are unavailable during account preview.'},{status:403});
 const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==(req.headers.get('x-forwarded-host')||req.headers.get('host')))return NextResponse.json({error:'Invalid origin'},{status:403});
 if(!allowMessage(`chat-files:${s.user.id}`))return NextResponse.json({error:'Please wait before uploading more files.'},{status:429});
 try{const raw=await req.text();if(raw.length>4000)throw new Error('Upload request is too large.');const b=JSON.parse(raw);
 if(b.action==='init')return NextResponse.json(await beginFile(s.user.id,String(b.name||''),Number(b.size)));
 if(b.action==='complete')return NextResponse.json({file:await completeFile(s.user.id,String(b.fileId||''))});
 throw new Error('Unknown attachment action.');
 }catch(e){console.error('[chat-files] upload failed');return NextResponse.json({error:e instanceof Error?e.message:'Upload failed.'},{status:400});}
}
