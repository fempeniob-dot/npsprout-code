import {redirect} from 'next/navigation';
import {prisma} from '@/lib/db';
/** A visual publication is shared across website entry points, not bound to its editing host. */
export async function redirectVisualPublication(websiteId:string,slug:string,page=''){
 const publication=await prisma.visualWebsite.findUnique({where:{id:websiteId},select:{publishedAt:true,published:true}});
 if(publication?.publishedAt||publication?.published)redirect(`/site/visual/${encodeURIComponent(slug)}${page?'/'+encodeURIComponent(page):''}`);
}
