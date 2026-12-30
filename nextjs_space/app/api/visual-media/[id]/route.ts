import {NextRequest,NextResponse} from 'next/server';
import {auth} from '@/auth';
import {prisma} from '@/lib/db';
import {getFileUrl} from '@/lib/s3';
export const dynamic='force-dynamic';
const PRIVATE={'Cache-Control':'private, no-store'};
/** Only files saved in the public folder have an address without a signature. New photos are not in there. */
const inPublicFolder=(path:string)=>/(^|\/)public\/uploads\//.test(path);
/** A photo of a live website is for everyone. Any other photo is for its signed-in owner only, and everyone else gets the same answer as for a photo that does not exist. */
export async function GET(_req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params,a=await prisma.visualBuilderAsset.findUnique({where:{id}});
 if(a?.complete&&a.isPublic)return NextResponse.redirect(await getFileUrl(a.cloud_storage_path,a.contentType,inPublicFolder(a.cloud_storage_path)));
 const owner=(await auth())?.user?.id;
 if(!a?.complete||!owner||a.userId!==owner)return new NextResponse('Not found',{status:404,headers:PRIVATE});
 return NextResponse.redirect(await getFileUrl(a.cloud_storage_path,a.contentType,false),{headers:PRIVATE});
}
