import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '@/lib/db';
import {authorizeBuilder,builderFailure,readBody} from '@/lib/visual-builder/server';
import {newDocument} from '@/lib/visual-builder/catalog';
import {contentSnapshot} from '@/lib/website-experience';
import {renderDocument} from '@/lib/visual-builder/render';
import {checkedDocument,runMutation,ensureHistory,lockWebsite,settingsOf} from '@/lib/visual-builder/revisions';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function GET(req:NextRequest,{params}:Context){try{
 const {id}=await params;const {user,website}=await authorizeBuilder(req,id);
 let saved=await prisma.visualWebsite.findUnique({where:{id}});
 if(saved)saved=await prisma.$transaction(async tx=>ensureHistory(tx,await lockWebsite(tx,id,user.id),user));
 const doc=saved?.draft||newDocument(website.user.practiceProfile?.practiceName||'My website',website);
 const servicePages=await prisma.servicePage.findMany({where:{websiteSettingsId:id},orderBy:{sortOrder:'asc'},select:{title:true,slug:true,published:true}});
 const sourceSettings={...contentSnapshot(website),slug:website.slug,servicePages,user:{name:user.name,practiceProfile:website.user.practiceProfile}};
 return NextResponse.json({sourceSettings,document:doc,revision:saved?.revision||0,publishedRevision:saved?.publishedRevision,publishedVersionId:saved?.publishedVersionId,publishedAt:saved?.publishedAt,settings:saved?settingsOf(saved):{minutes:5,structure:true,ai:true},slug:website.slug,legacyHtml:!saved?website.builderHtml:null},{headers:{'Cache-Control':'no-store'}});
}catch(e){return builderFailure(e);}}
export async function POST(req:NextRequest,{params}:Context){try{
 const {id}=await params;const {user,website}=await authorizeBuilder(req,id);const b=await readBody(req,8_100_000);
 if(b.action==='render-saved'){
  const saved=await prisma.visualWebsite.findFirst({where:{id,userId:user.id}});
  if(!saved)return NextResponse.json({error:'Save a visual-builder draft first.'},{status:404});
  if(b.revision!==saved.revision)return NextResponse.json({error:'The shared draft changed. Reload it before previewing.'},{status:409});
  const doc=checkedDocument(saved.draft);
  return NextResponse.json({html:renderDocument(doc,b.pageId||doc.homePage,website.slug,true),revision:saved.revision},{headers:{'Cache-Control':'no-store'}});
 }
 if(b.action==='prepare-import'){return NextResponse.json({document:checkedDocument(b.document)});}
 if(b.action==='render'){const doc=checkedDocument(b.document);return NextResponse.json({html:renderDocument(doc,b.pageId||doc.homePage,website.slug,true)});}
 const result=await runMutation(id,user,b);return NextResponse.json({...result,url:`/site/visual/${website.slug}`});
}catch(e){return builderFailure(e);}}
