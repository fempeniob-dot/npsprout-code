import {NextRequest,NextResponse} from 'next/server';
import {randomUUID} from 'crypto';
import {CreateMultipartUploadCommand,UploadPartCommand,CompleteMultipartUploadCommand,HeadObjectCommand,PutObjectCommand,AbortMultipartUploadCommand} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import {prisma} from '@/lib/db';
import {createS3Client,getBucketConfig} from '@/lib/aws-config';
import {deleteFile} from '@/lib/s3';
import {isPhotoInArchives} from '@/lib/website-archive';
import {authorizeBuilder,builderFailure,readBody,BuilderError} from '@/lib/visual-builder/server';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
const view=(a:any)=>({id:a.id,name:a.name,contentType:a.contentType,url:`/api/visual-media/${a.id}`});
export async function GET(req:NextRequest,{params}:Context){try{const {id}=await params;const {user}=await authorizeBuilder(req,id);const assets=await prisma.visualBuilderAsset.findMany({where:{websiteId:id,userId:user.id,complete:true},orderBy:{createdAt:'desc'},take:500});return NextResponse.json({assets:assets.map(view)});}catch(e){return builderFailure(e);}}
export async function POST(req:NextRequest,{params}:Context){try{const {id}=await params;const {user}=await authorizeBuilder(req,id);const b=await readBody(req,50000);const client=createS3Client(),Bucket=getBucketConfig().bucketName;
if(b.action==='init'){
 if(!['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'].includes(b.contentType))throw new BuilderError('Choose JPEG, PNG, WebP, GIF, MP4 or WebM.');if(!Number.isFinite(b.size)||b.size<=0||b.size>500*1024*1024)throw new BuilderError('Uploads must be between 1 byte and 500 MB.');
 const name=String(b.name||'asset').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,120);const cloud_storage_path=`${getBucketConfig().folderPrefix}uploads/visual-builder/${user.id}/${randomUUID()}-${name}`;
 const asset=await prisma.visualBuilderAsset.create({data:{websiteId:id,userId:user.id,name,contentType:b.contentType,cloud_storage_path,isPublic:false}});
 if(b.size>100*1024*1024){const r=await client.send(new CreateMultipartUploadCommand({Bucket,Key:cloud_storage_path,ContentType:b.contentType}));return NextResponse.json({assetId:asset.id,uploadId:r.UploadId,multipart:true});}
 const uploadUrl=await getSignedUrl(client,new PutObjectCommand({Bucket,Key:cloud_storage_path,ContentType:b.contentType}),{expiresIn:3600});return NextResponse.json({assetId:asset.id,uploadUrl,multipart:false});
}
const a=await prisma.visualBuilderAsset.findFirst({where:{id:String(b.assetId),websiteId:id,userId:user.id}});if(!a)throw new BuilderError('Asset not found.',404);const Key=a.cloud_storage_path;
if(b.action==='part'){if(!Number.isInteger(b.partNumber)||b.partNumber<1||b.partNumber>100)throw new BuilderError('Invalid upload part.');const uploadUrl=await getSignedUrl(client,new UploadPartCommand({Bucket,Key,UploadId:b.uploadId,PartNumber:b.partNumber}),{expiresIn:3600});return NextResponse.json({uploadUrl});}
if(b.action==='abort'){if(b.uploadId)await client.send(new AbortMultipartUploadCommand({Bucket,Key,UploadId:b.uploadId}));return NextResponse.json({ok:true});}
if(b.action==='complete'){if(b.uploadId)await client.send(new CompleteMultipartUploadCommand({Bucket,Key,UploadId:b.uploadId,MultipartUpload:{Parts:b.parts}}));const head=await client.send(new HeadObjectCommand({Bucket,Key}));if(!head.ContentLength||head.ContentLength>500*1024*1024||head.ContentType!==a.contentType)throw new BuilderError('Uploaded file did not pass validation.');await prisma.visualBuilderAsset.update({where:{id:a.id},data:{complete:true}});return NextResponse.json({asset:view(a)});}
if(b.action==='delete'){const saved=await prisma.visualWebsite.findUnique({where:{id}});const historical=await prisma.visualWebsiteRevision.findFirst({where:{websiteId:id,assetIds:{has:a.id}},select:{id:true}});if(historical||JSON.stringify(saved?.draft||{}).includes(a.id)||JSON.stringify(saved?.published||{}).includes(a.id)||await isPhotoInArchives(prisma,user.id,{id:a.id,cloud_storage_path:Key}))throw new BuilderError('This asset is used by a draft, publication, saved version or safety copy and is protected so that version remains recoverable.',409);await deleteFile(Key);await prisma.visualBuilderAsset.delete({where:{id:a.id}});return NextResponse.json({ok:true});}
throw new BuilderError('Unknown media action.');}catch(e){return builderFailure(e);}}
