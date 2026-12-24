// Isolated persistence for real knowledge service/API acceptance; no member DB imports.
export function memoryKnowledge() {
 let serial=0;const sources:any[]=[],chunks:any[]=[],events:any[]=[];const files=new Map<string,Buffer>();
 const matches=(row:any,w:any):boolean=>Object.entries(w||{}).every(([k,v]:any)=>{
  if(k==='OR')return v.some((x:any)=>matches(row,x));
  if(k==='source')return matches(sources.find(s=>s.id===row.sourceId)||{},v);
  if(v&&typeof v==='object'&&!(v instanceof Date)){
   if('lt'in v)return row[k]<v.lt;if('gte'in v)return row[k]>=v.gte;if('hasSome'in v)return v.hasSome.some((x:string)=>row[k].includes(x));
  }return row[k]===v;
 });
 const select=(r:any,s:any):any=>{if(!r)return null;if(!s)return {...r};return Object.fromEntries(Object.entries(s).map(([k,v]:any)=>[k,k==='source'?select(sources.find(x=>x.id===r.sourceId),v.select):r[k]]));};
 const table=(rows:any[])=>({
  findMany:async(a:any={})=>rows.filter(r=>matches(r,a.where)).sort((a1,b)=>a.orderBy?.createdAt==='desc'?+b.createdAt-+a1.createdAt:0).slice(0,a.take||rows.length).map(r=>select(r,a.select)),
  findFirst:async(a:any)=>select(rows.find(r=>matches(r,a.where)),a.select),
  count:async(a:any)=>rows.filter(r=>matches(r,a.where)).length,
  create:async(a:any)=>{const defaults:any={status:'queued',revision:1,attempts:0,warnings:[],chunkCount:0,tools:[]};const r={id:'memory-'+ ++serial,createdAt:new Date(),updatedAt:new Date(),...defaults,...a.data};rows.push(r);return select(r,a.select);},
  updateMany:async(a:any)=>{const found=rows.filter(r=>matches(r,a.where));for(const r of found){for(const[k,v]of Object.entries(a.data) as any)r[k]=v&&typeof v==='object'&&'increment'in v?r[k]+v.increment:v;r.updatedAt=new Date();}return{count:found.length};},
  deleteMany:async(a:any)=>{let count=0;for(let i=rows.length-1;i>=0;i--)if(matches(rows[i],a.where)){rows.splice(i,1);count++;}return{count};},
  createMany:async(a:any)=>{for(const r of a.data)rows.push({id:'memory-'+ ++serial,...r});return{count:a.data.length};},
 });
 const connections:any[]=[], assignments:any[]=[];
 const connTable=table(connections);
 // Add findUnique/update/delete for connections
 const connProxy={...connTable,
  findUnique:async(a:any)=>{const w=a.where;if(w.userId_kind_name)return select(connections.find(r=>r.userId===w.userId_kind_name.userId&&r.kind===w.userId_kind_name.kind&&r.name===w.userId_kind_name.name),a.select);return select(connections.find(r=>r.id===w.id),a.select);},
  update:async(a:any)=>{const r=connections.find((x:any)=>x.id===(a.where?.id));if(!r)return null;Object.assign(r,a.data,{updatedAt:new Date()});return select(r,a.select);},
  delete:async(a:any)=>{const idx=connections.findIndex(r=>r.id===a.where?.id);if(idx>=0){const removed=connections.splice(idx,1)[0];assignments.splice(0,assignments.length,...assignments.filter(x=>x.connectionId!==removed.id));return removed;}return null;},
 };
 const assignTable=table(assignments);
 const assignProxy={...assignTable,
  findUnique:async(a:any)=>{const w=a.where;if(w.userId_agentId_connectionId_toolName)return assignments.find(r=>r.userId===w.userId_agentId_connectionId_toolName.userId&&r.agentId===w.userId_agentId_connectionId_toolName.agentId&&r.connectionId===w.userId_agentId_connectionId_toolName.connectionId&&r.toolName===w.userId_agentId_connectionId_toolName.toolName)||null;return assignments.find(r=>r.id===w.id)||null;},
  update:async(a:any)=>{const r=assignments.find((x:any)=>x.id===a.where?.id);if(!r)return null;Object.assign(r,a.data,{updatedAt:new Date()});return r;},
  delete:async(a:any)=>{const idx=assignments.findIndex(r=>r.id===a.where?.id);if(idx>=0)return assignments.splice(idx,1)[0];return null;},
  findMany:async(a:any={})=>{
   const rows=assignments.filter(r=>matches(r,a.where));
   return rows.slice(0,a.take||rows.length).map(r=>{
    if(a.select?.connection){const conn=connections.find(c=>c.id===r.connectionId);return {...select(r,{...a.select,connection:undefined}),connection:select(conn,a.select.connection.select)};}
    return select(r,a.select);
   });
  },
 };
 const db:any={agentKnowledgeSource:table(sources),agentKnowledgeChunk:table(chunks),agentKnowledgeEvent:table(events),agentToolConnection:connProxy,agentToolAssignment:assignProxy};
 db.$transaction=async(fn:any)=>{if(Array.isArray(fn)){const results=[];for(const p of fn)results.push(await p);return results;}return fn(db);};
 return {db,sources,chunks,events,files,storage:{put:async(p:string,b:Buffer)=>{files.set(p,b);},read:async(p:string)=>{if(!files.has(p))throw Error('Missing fixture');return files.get(p)!;},remove:async(p:string)=>{files.delete(p);}}};
}
