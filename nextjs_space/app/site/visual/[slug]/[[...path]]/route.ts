import { randomBytes } from 'node:crypto';
import { NextRequest,NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getInboxFlags } from '@/lib/messaging/flags';
import { calendarHosts,renderDocument,validateDocument } from '@/lib/visual-builder/render';
import { mayCount,withCounter,withVisitMarks } from '@/lib/website-workspace/visits';
export const dynamic='force-dynamic';
/** The page with the counter, or null when this visit is not counted: a robot, a visitor who asks not to be tracked, or the owner. On a member's own domain nobody is signed in to NP Sprout, so there the owner cannot be known. */
async function countedPage(req:NextRequest,site:{id:string;userId:string},doc:ReturnType<typeof validateDocument>,pageId:string,slug:string,nonce:string):Promise<string|null>{
 try{if(!mayCount(req.headers)||(await auth())?.user?.id===site.userId)return null;return withCounter(renderDocument(withVisitMarks(doc),pageId,slug,false,nonce),site.id,nonce);}
 catch(e){console.error('[website-visits]',e instanceof Error?e.name:'failed');return null;}
}
/** The page with the website chat, only when the member put it live and the chat is on. A problem with the chat never takes the page down. */
async function withChat(html:string,userId:string,doc:ReturnType<typeof validateDocument>,nonce:string):Promise<string>{
 if(doc.websiteChat!==true||!getInboxFlags().webChat)return html;
 try{const chat=await prisma.brandVoiceChannel.findFirst({where:{userId,kind:'website',status:'active',widgetKey:{not:null}},orderBy:{createdAt:'asc'},select:{widgetKey:true}}),end=html.lastIndexOf('</body>');
 if(!chat?.widgetKey||end<0)return html;const key=chat.widgetKey.replace(/[^A-Za-z0-9_-]/g,'');
 return `${html.slice(0,end)}<script nonce="${nonce}" src="/brand-voice-widget-v1.js" data-key="${key}" async></script>${html.slice(end)}`;}
 catch(e){console.error('[website-chat]',e instanceof Error?e.name:'failed');return html;}
}
export async function GET(req:NextRequest,{params}:{params:Promise<{slug:string;path?:string[]}>}){const {slug,path}=await params;const site=await prisma.websiteSettings.findUnique({where:{slug},select:{id:true,userId:true}});const visual=site?await prisma.visualWebsite.findUnique({where:{id:site.id}}):null;if(!site||!visual?.publishedAt||!visual.published)return new NextResponse('This website is not published.',{status:404});const doc=validateDocument(visual.published);const page=doc.project.pages.find(p=>!path?.length?p.id===doc.homePage:p.slug===path.join('/'));if(!page||page.visible===false)return new NextResponse('Page not found',{status:404});const nonce=randomBytes(16).toString('base64');const html=await withChat(await countedPage(req,site,doc,page.id,slug,nonce)??renderDocument(doc,page.id,slug,false,nonce),site.userId,doc,nonce);const calendars=calendarHosts(html).map(host=>` https://${host}`).join('');return new NextResponse(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':`default-src 'self'; img-src 'self' https: data:; media-src 'self' https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'nonce-${nonce}'; frame-src https://www.openstreetmap.org https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com${calendars}; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'`}});}
