import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '@/lib/db';
import {authorizeBuilder,builderFailure,BuilderError} from '@/lib/visual-builder/server';
import {revisionFields,settingsOf} from '@/lib/visual-builder/revisions';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{
 const {id}=await params;await authorizeBuilder(req,id);
 const versionId=req.nextUrl.searchParams.get('version');
 if(versionId){const version=await prisma.visualWebsiteRevision.findFirst({where:{id:versionId,websiteId:id},select:{...revisionFields,document:true}});if(!version)throw new BuilderError('Version not found.',404);return NextResponse.json({version},{headers:{'Cache-Control':'no-store'}});}
 const cursor=req.nextUrl.searchParams.get('cursor');let boundary;
 if(cursor){boundary=await prisma.visualWebsiteRevision.findFirst({where:{id:cursor,websiteId:id},select:{id:true,createdAt:true}});if(!boundary)throw new BuilderError('History cursor is no longer available. Reload history.',400);}
 const [site,rows]=await Promise.all([prisma.visualWebsite.findUnique({where:{id}}),prisma.visualWebsiteRevision.findMany({where:{websiteId:id,...(boundary?{OR:[{createdAt:{lt:boundary.createdAt}},{createdAt:boundary.createdAt,id:{lt:boundary.id}}]}:{})},orderBy:[{createdAt:'desc'},{id:'desc'}],take:31,select:revisionFields})]);
 return NextResponse.json({versions:rows.slice(0,30),nextCursor:rows.length>30?rows[29].id:null,publishedVersionId:site?.publishedVersionId,revision:site?.revision||0,settings:site?settingsOf(site):{minutes:5,structure:true,ai:true}},{headers:{'Cache-Control':'no-store'}});
}catch(e){return builderFailure(e);}}
