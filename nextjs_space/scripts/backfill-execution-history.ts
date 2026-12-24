import { prisma } from '../lib/db';
// Idempotent additive migration. Never rewrites conversations, actions or member records.
async function main() {
  const [{ missing }] = await prisma.$queryRaw<{ missing: number }[]>`
    SELECT count(*)::int AS missing FROM "CopilotMessage" m JOIN "CopilotConversation" c ON c.id=m."conversationId"
    WHERE c."agentId" IN ('team-sage','team-webster','team-maildred','team-revi') AND m.role IN ('user','assistant')
    AND NOT EXISTS (SELECT 1 FROM "CopilotActionLog" l WHERE l.id='evt:message:' || m.id)`;
  console.log(JSON.stringify({ missing, apply: process.argv.includes('--apply') }));
  if (!process.argv.includes('--apply')) return;
  let total = 0;
  for (;;) {
    const count = await prisma.$executeRaw`
      INSERT INTO "CopilotActionLog" (id,"userId","conversationId","agentId",tool,params,outcome,"createdAt")
      SELECT 'evt:message:' || m.id,c."userId",c.id,c."agentId",'conversation_message',
      jsonb_build_object('messageKind',COALESCE(m.meta->>'kind',m.role),'ledger',jsonb_build_object(
        'version',0,'messageId',m.id,'actor',CASE WHEN m.role='user' THEN 'user' ELSE 'agent' END,
        'status','recorded','provenance','legacy_message','visibility','owner',
        'summary',CASE WHEN m.role='user' THEN 'You sent a message' ELSE 'Replied in conversation' END)),
      'recorded',m."createdAt"
      FROM "CopilotMessage" m JOIN "CopilotConversation" c ON c.id=m."conversationId"
      WHERE c."agentId" IN ('team-sage','team-webster','team-maildred','team-revi') AND m.role IN ('user','assistant')
      AND NOT EXISTS (SELECT 1 FROM "CopilotActionLog" l WHERE l.id='evt:message:' || m.id)
      LIMIT 500 ON CONFLICT (id) DO NOTHING`;
    total += count;
    if (!count) break;
  }
  console.log(JSON.stringify({ insertedHistoryReferences: total }));
}
main().catch(error => { console.error(error instanceof Error ? error.name : 'Migration failed'); process.exitCode = 1; }).finally(() => prisma.$disconnect());
