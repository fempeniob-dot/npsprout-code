// Real contact handler and published HTML, memory-only lead storage; no outbound email.
import Module from 'node:module';
import {createServer} from 'node:http';
const leads:any[]=[];let emails=0;
const originalFetch=globalThis.fetch;
globalThis.fetch=async(...args:Parameters<typeof fetch>)=>{if(String(args[0]).includes('/sendNotificationEmail')){emails++;return Response.json({success:true});}return originalFetch(...args);};
const loader=Module as any,load=loader._load;
loader._load=function(id:string,...args:any[]){
 if(id==='@/lib/db')return {prisma:{websiteSettings:{findUnique:async({where}:any)=>where.slug==='isolated-fixture'?{userId:'fixture-owner',user:{email:'fixture@example.test',name:'Fixture'}}:null},lead:{create:async({data}:any)=>{leads.push(data);return {id:'lead-'+leads.length,...data};}}}};
 if(id==='@/lib/request-throttle')return {clientIp:()=> '127.0.0.1',isThrottled:async()=>false};
 return load.call(this,id,...args);
};
const route=require('../../nextjs_space/app/api/website-contact/route');loader._load=load;
createServer(async(req,res)=>{try{
 if(req.url==='/state'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({leads,emails}));return;}
 if(req.url?.split('?')[0]==='/published'){const r=await originalFetch('http://127.0.0.1:3042/public');res.writeHead(r.status,{'Content-Type':'text/html'});res.end(await r.text());return;}
 if(req.url==='/api/website-contact'&&req.method==='POST'){let body='';for await(const chunk of req)body+=chunk;const r=await route.POST(new Request('http://localhost:3047/api/website-contact',{method:'POST',body,headers:{'Content-Type':'application/json'}}));res.writeHead(r.status,{'Content-Type':'application/json'});res.end(await r.text());return;}
 res.writeHead(404);res.end();
 }catch(e){console.error(e);res.writeHead(500);res.end('Fixture failed');}
}).listen(3047,'127.0.0.1',()=>console.log('Memory-only contact acceptance ready'));
