export const dynamic='force-dynamic';
import {NextRequest,NextResponse} from 'next/server';
import {randomUUID} from 'crypto';
import {prisma} from '@/lib/db';
import {getBucketConfig} from '@/lib/aws-config';
import {putObject} from '@/lib/s3';
import {authorizeBuilder,builderFailure,BuilderError} from '@/lib/visual-builder/server';
import {ownedFile,fileBytes,validateBytes} from '@/lib/ai-team/files';
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{
 const b=await req.json();if(b.confirmPublic!==true)throw new BuilderError('Confirm that this image is suitable for public website use.');
 const {user}=await authorizeBuilder(req,String(b.websiteId||''));const f=await ownedFile(user.id,(await params).id);
 if(!f.contentType.startsWith('image/'))throw new BuilderError('Only image attachments can be added to website media.');
 const buffer=await fileBytes(f);validateBytes(f.contentType,buffer);
 // Stable per-file destination prevents duplicate media on a retried response.
 const cloud_storage_path=`${getBucketConfig().folderPrefix}public/uploads/visual-builder/${user.id}/chat-${f.id}-${f.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
 const existing=await prisma.visualBuilderAsset.findUnique({where:{cloud_storage_path}});
 if(existing?.complete&&existing.userId===user.id&&existing.websiteId===b.websiteId)return NextResponse.json({asset:{id:existing.id,name:existing.name,url:`/api/visual-media/${existing.id}`},path:`/website-builder/${b.websiteId}/stage`});
 await putObject(buffer,cloud_storage_path,f.contentType);
 const asset=await prisma.visualBuilderAsset.upsert({where:{cloud_storage_path},create:{id:randomUUID(),userId:user.id,websiteId:b.websiteId,name:f.name,contentType:f.contentType,cloud_storage_path,isPublic:true,complete:true},update:{complete:true}});
 return NextResponse.json({asset:{id:asset.id,name:asset.name,url:`/api/visual-media/${asset.id}`},path:`/website-builder/${b.websiteId}/stage`});
 }catch(e){return builderFailure(e);}}
