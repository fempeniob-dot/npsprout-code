import assert from 'node:assert/strict';
import { prisma } from '../lib/db';
import { appendExecutionEvent, saveTeamMessage, safeEventText } from '../lib/ai-team/execution-ledger';
import { executionHistory } from '../lib/ai-team/history';
import { withExecution } from '../lib/ai-team/execution-context';
async function main() {
  const owner = await prisma.copilotConversation.findFirst({ where: { agentId: 'team-sage' }, select: { id: true, userId: true } });
  assert(owner, 'Existing team conversation required; never creates a test account');
  const rollback = new Error('ROLLBACK_ACCEPTANCE_FIXTURE');
  let fixtureId = '', messageId = '';
  try {
    await prisma.$transaction(async tx => {
      const input = { userId: owner.userId, agentId: 'team-sage', conversationId: owner.id, eventKey: `acceptance:${crypto.randomUUID()}`, runId: 'acceptance-rollback', tool: 'acceptance_check', outcome: 'recorded', summary: 'Acceptance fixture, rolled back' };
      const first = await appendExecutionEvent(input, tx); fixtureId = first.id;
      const duplicate = await appendExecutionEvent(input, tx);
      assert.equal(first.id, duplicate.id);
      const second = await appendExecutionEvent({ ...input, eventKey: input.eventKey + ':second', agentId: 'team-webster' }, tx);
      const a = (first.params as any).ledger, b = (second.params as any).ledger;
      assert.equal(b.runSequence, a.runSequence + 1);
      assert(a.agentSequence > 0 && b.agentSequence > 0);
      await assert.rejects(() => appendExecutionEvent({ ...input, userId: 'another-owner' }, tx), /ownership/);
      const message = await withExecution({ userId: owner.userId, runId: input.runId, taskId: 'rollback-task' }, () => saveTeamMessage({ data: { conversationId: owner.id, role: 'system', content: 'Rolled-back execution record', meta: { kind: 'browser_execution' } } }, tx));
      messageId = message.id;
      const reference = await tx.copilotActionLog.findUniqueOrThrow({ where: { id: `evt:message:${message.id}` } });
      assert.equal((reference.params as any).ledger.runId, input.runId);
      assert.equal((reference.params as any).ledger.taskId, 'rollback-task');
      assert.equal((reference.params as any).ledger.sessionId, message.id);
      assert.equal((reference.params as any).ledger.actor, 'system');
      assert.equal((message.meta as any).runId, input.runId);
      throw rollback;
    }, { timeout: 10000 });
  } catch (error) { if (error !== rollback) throw error; }
  assert.equal(await prisma.copilotActionLog.count({ where: { id: { in: [fixtureId, `evt:message:${messageId}`] } } }), 0);
  assert.equal(await prisma.copilotMessage.count({ where: { id: messageId } }), 0);
  const team = await executionHistory(owner.userId, { limit: 5 });
  assert(team.items.length > 0);
  const example = team.items[0];
  const individual = await executionHistory(owner.userId, { agent: example.browserAgentId, limit: 100 });
  assert(individual.items.some(row => row.id === example.id));
  const next = await executionHistory(owner.userId, { before: example.id, limit: 5 });
  assert(!next.items.some(row => row.id === example.id));
  const unauthorized = await executionHistory('nonexistent-acceptance-owner', { before: example.id });
  assert.equal(unauthorized.items.length, 0);
  assert(!safeEventText('https://example.test/path?token=sensitive password=private').includes('sensitive'));
  assert(!safeEventText('password=private').includes('private'));
  console.log('PASS: actual ledger SQL, atomic message/event correlation, system actor attribution, idempotency, run sequences, ownership rejection, team/agent projections, cursor isolation, redaction; transaction rolled back, no fixtures retained.');
}
main().catch(error => { console.error(error instanceof Error ? error.message : 'Acceptance failed'); process.exitCode = 1; }).finally(() => prisma.$disconnect());
