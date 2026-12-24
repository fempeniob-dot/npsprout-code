import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '@/lib/db';
import {getFileUrl} from '@/lib/s3';
export const dynamic='force-dynamic';
export async function GET(_req:NextRequest,{params}:{params:Promise<{id:string}>}){const {id}=await params;const a=await prisma.visualBuilderAsset.findUnique({where:{id}});if(!a?.complete||!a.isPublic)return new NextResponse('Not found',{status:404});return NextResponse.redirect(await getFileUrl(a.cloud_storage_path,a.contentType,true));}
