import { randomUUID } from 'node:crypto';
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { prisma } from '@/lib/db';
import { createS3Client, getBucketConfig } from '@/lib/aws-config';
import { putObject, deleteFile } from '@/lib/s3';
import { CHAT_FILE_LIMIT, fileType, validateFile, type ChatFileView } from './file-types';
import type { AgentChatFile } from '@prisma/client';

export function fileView(f: AgentChatFile): ChatFileView {
  return { id:f.id, name:f.name, contentType:f.contentType, size:f.size, source:f.source,
    ...(f.contentType.startsWith('image/') ? { previewUrl:`/api/ai-team/files/${f.id}?view=1` } : {}),
    downloadUrl:`/api/ai-team/files/${f.id}` };
}
export async function ownedFile(userId:string,id:string, complete=true) {
  const f=await prisma.agentChatFile.findFirst({where:{id,userId,...(complete?{complete:true}:{})}});
  if(!f) throw new Error('Attachment not found or no longer available.');
  return f;
}
function storagePath(userId:string,name:string) {
  const safe=name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,120);
  return `${getBucketConfig().folderPrefix}uploads/agent-chat/${userId}/${randomUUID()}-${safe}`;
}
export async function beginFile(userId:string,name:string,size:number) {
  validateFile(name,size);
  const cloud_storage_path=storagePath(userId,name),contentType=fileType(name);
  const f=await prisma.agentChatFile.create({data:{userId,name:name.slice(0,150),size,contentType,cloud_storage_path,isPublic:false}});
  const uploadUrl=await getSignedUrl(createS3Client(),new PutObjectCommand({Bucket:getBucketConfig().bucketName,Key:cloud_storage_path,ContentType:contentType}),{expiresIn:300});
  return {fileId:f.id,uploadUrl,contentType};
}
export async function fileBytes(f:AgentChatFile) {
  const response=await createS3Client().send(new GetObjectCommand({Bucket:getBucketConfig().bucketName,Key:f.cloud_storage_path}));
  if(!response.Body || (response.ContentLength||0)>CHAT_FILE_LIMIT) throw new Error('Attachment exceeds the reading limit.');
  const chunks:Buffer[]=[]; let total=0;
  for await(const chunk of response.Body as AsyncIterable<Uint8Array>) {total+=chunk.length;if(total>CHAT_FILE_LIMIT)throw new Error('Attachment exceeds the reading limit.');chunks.push(Buffer.from(chunk));}
  const buffer=Buffer.concat(chunks);
  if(buffer.length!==f.size)throw new Error('Attachment changed after upload. Please upload it again.');
  return buffer;
}
export function validateBytes(contentType:string,b:Buffer) {
  const text=b.subarray(0,12).toString('ascii');
  const valid=contentType==='application/pdf'?text.startsWith('%PDF-'):
    contentType==='image/png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
    contentType==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:
    contentType==='image/gif'?/^GIF8[79]a/.test(text):
    contentType==='image/webp'?text.startsWith('RIFF')&&text.slice(8)==='WEBP':
    contentType.includes('openxmlformats')?text.startsWith('PK'):!b.includes(0);
  if(!valid)throw new Error('The file contents do not match the selected file type.');
}
export async function completeFile(userId:string,id:string) {
  const f=await ownedFile(userId,id,false);
  const head=await createS3Client().send(new HeadObjectCommand({Bucket:getBucketConfig().bucketName,Key:f.cloud_storage_path}));
  if(head.ContentLength!==f.size||head.ContentType!==f.contentType)throw new Error('Upload is incomplete or its type changed. Please upload it again.');
  validateBytes(f.contentType,await fileBytes(f));
  return fileView(await prisma.agentChatFile.update({where:{id:f.id},data:{complete:true}}));
}
export async function saveGeneratedFile(userId:string,name:string,buffer:Buffer,source:string,parentId?:string) {
  validateFile(name,buffer.length);const contentType=fileType(name);validateBytes(contentType,buffer);
  const cloud_storage_path=storagePath(userId,name);await putObject(buffer,cloud_storage_path,contentType);
  try {return fileView(await prisma.agentChatFile.create({data:{userId,name,size:buffer.length,contentType,cloud_storage_path,isPublic:false,complete:true,source,parentId}}));}
  catch(e){await deleteFile(cloud_storage_path).catch(()=>{});throw e;}
}
export async function attachmentManifest(userId:string,ids:unknown) {
  if(!Array.isArray(ids)||ids.length>6||ids.some(x=>typeof x!=='string'))throw new Error('Attach up to six files per message.');
  const unique=[...new Set(ids)] as string[];
  const files=unique.length?await prisma.agentChatFile.findMany({where:{userId,id:{in:unique},complete:true}}):[];
  if(files.length!==unique.length)throw new Error('One or more attachments are unavailable. Remove them and try again.');
  return files.map(fileView);
}
