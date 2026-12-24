import { PrismaClient } from '@prisma/client';
import assert from 'node:assert/strict';
const db=new PrismaClient();
const ids=['cmxwildtz000evqqgwehxgycd','cmxwimkj1000qvqqg2ntccndq','cmxwiopv60018vqqgfvjh9s24','cmxwir84s001pvqqgdk76x8vd'];
async function main(){
 const conversations=await db.copilotConversation.findMany({where:{id:{in:ids}}});
 assert.equal(conversations.length,4);assert.equal(new Set(conversations.map(c=>c.userId)).size,1);
 assert(conversations.every(c=>c.title==='Approved browser task'||c.title?.startsWith('Go ahead. I approve this specific temporary browser test')));
 const logs=await db.copilotActionLog.findMany({where:{conversationId:{in:ids}}});
 assert(logs.every(l=>l.userId===conversations[0].userId));assert(logs.every(l=>conversations.find(c=>c.id===l.conversationId)?.agentId===l.agentId));
 const serialized=JSON.stringify(logs);assert(!serialized.includes('base64'));assert(!serialized.includes('EXCLUDED-CANARY-762'));assert(!serialized.includes('browser-check'));
 const executions=await db.copilotMessage.findMany({where:{conversationId:{in:ids},role:'system'}});
 console.log(JSON.stringify({conversations:conversations.length,logs:logs.length,correctUserAndAgent:true,noScreenshotOrFormContents:true,executions:executions.map(e=>({id:e.id,status:(e.meta as any)?.status,screenshots:(e.meta as any)?.screenshots}))}));
 const removedLogs=await db.copilotActionLog.deleteMany({where:{conversationId:{in:ids},userId:conversations[0].userId}});
 const removed=await db.copilotConversation.deleteMany({where:{id:{in:ids},userId:conversations[0].userId}});
 console.log(JSON.stringify({removedTestLogs:removedLogs.count,removedTestConversations:removed.count,remaining:await db.copilotConversation.count({where:{id:{in:ids}}})}));
}
main().finally(()=>db.$disconnect());
