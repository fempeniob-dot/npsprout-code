export const dynamic='force-dynamic';
import {NextResponse} from 'next/server';
import {auth} from '@/auth';
import {prisma} from '@/lib/db';
import {GetObjectCommand} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import {createS3Client,getBucketConfig} from '@/lib/aws-config';
import {ownedFile} from '@/lib/ai-team/files';
import {deleteFile} from '@/lib/s3';
import {freeUserPreviewActive} from '@/lib/preview-actor';
type Context={params:Promise<{id:string}>};
export async function GET(req:Request,{params}:Context){const s=await auth();if(!s?.user?.id)return NextResponse.json({error:'Please sign in'},{status:401});try{
 const f=await ownedFile(s.user.id,(await params).id);const inline=new URL(req.url).searchParams.get('view')==='1'&&f.contentType.startsWith('image/');
 const url=await getSignedUrl(createS3Client(),new GetObjectCommand({Bucket:getBucketConfig().bucketName,Key:f.cloud_storage_path,ResponseContentType:f.contentType,ResponseContentDisposition:inline?'inline':`attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`}),{expiresIn:120});
 return NextResponse.redirect(url,{headers:{'Cache-Control':'private, no-store'}});
 }catch{return NextResponse.json({error:'Attachment not found.'},{status:404});}}
export async function DELETE(req:Request,{params}:Context){const s=await auth();if(!s?.user?.id)return NextResponse.json({error:'Please sign in'},{status:401});if(freeUserPreviewActive(s))return NextResponse.json({error:'Deletion unavailable in preview.'},{status:403});const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==(req.headers.get('x-forwarded-host')||req.headers.get('host')))return NextResponse.json({error:'Invalid origin'},{status:403});try{const f=await ownedFile(s.user.id,(await params).id,false);await deleteFile(f.cloud_storage_path);await prisma.agentChatFile.delete({where:{id:f.id}});return NextResponse.json({ok:true});}catch{return NextResponse.json({error:'Could not remove attachment.'},{status:400});}}
