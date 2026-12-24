import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

/** Server-only correlation, not a queue or a second execution runtime. */
export type ExecutionContext = { userId: string; runId: string; taskId: string; parentTaskId?: string };
const storage = new AsyncLocalStorage<ExecutionContext>();
export function currentExecution(userId: string) {
  const context = storage.getStore();
  return context?.userId === userId ? context : undefined;
}
export function executionRefs(meta: unknown): { runId?: string; taskId?: string; parentTaskId?: string } {
  const source = (meta && typeof meta === 'object' ? meta : {}) as Record<string, unknown>;
  return Object.fromEntries(['runId', 'taskId', 'parentTaskId'].flatMap(key => {
    const value = source[key];
    return typeof value === 'string' && value.length <= 200 ? [[key, value]] : [];
  }));
}
export function withExecution<T>(context: ExecutionContext, work: () => T): T {
  return storage.run(context, work);
}
export function withTeamTurn<T>(userId: string, work: () => T): T {
  const parent = currentExecution(userId);
  return withExecution({ userId, runId: parent?.runId || randomUUID(), taskId: randomUUID(), ...(parent ? { parentTaskId: parent.taskId } : {}) }, work);
}
