import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { sproutBuilderStageEnabled } from '@/lib/sprout-builder-stage';
import { NextRequest, NextResponse } from 'next/server';
/** The signed-in member, never someone looking at a preview of an account, asking from this app. */
export async function authorizeMember(req:NextRequest){
 if(!sproutBuilderStageEnabled(req.headers))throw new BuilderError('Not found',404);
 const session=await auth();if(!session?.user?.email)throw new BuilderError('Sign in to continue.',401);
 if(freeUserPreviewActive(session))throw new BuilderError('Editing is unavailable during account preview.',403);
 const origin=req.headers.get('origin'); if(origin&&new URL(origin).host!==(req.headers.get('x-forwarded-host')||req.headers.get('host')))throw new BuilderError('Invalid request origin.',403);
 const user=await prisma.user.findUnique({where:{email:session.user.email},select:{id:true,name:true}});if(!user)throw new BuilderError('Not found',404);
 return user;
}
/** The same, and the website is theirs. */
export async function authorizeBuilder(req:NextRequest,id:string){
 const user=await authorizeMember(req);
 const website=await prisma.websiteSettings.findUnique({where:{id,userId:user.id},include:{user:{select:{practiceProfile:true}}}});if(!website)throw new BuilderError('Not found',404);
 return {user,website};
}
export class BuilderError extends Error{constructor(message:string,public status=400){super(message);}}
export async function readBody(req:NextRequest,limit=4_000_000){const raw=await req.text();if(Buffer.byteLength(raw)>limit)throw new BuilderError('Website document is too large.',413);try{return JSON.parse(raw);}catch{throw new BuilderError('Invalid JSON.');}}
export function builderFailure(e:unknown){if(e instanceof BuilderError)return NextResponse.json({error:e.message},{status:e.status});console.error('[VisualBuilder]',e);return NextResponse.json({error:e instanceof Error?e.message:'Unable to complete the request.'},{status:500});}
