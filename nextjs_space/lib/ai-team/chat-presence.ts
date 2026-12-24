'use client';
import { useSyncExternalStore } from 'react';

// Account + mounted-chat scoped; contains only activity flags, never message content.
const active = new Map<string, Set<object>>();
const listeners = new Set<() => void>();
let snapshot: ReadonlySet<string> = new Set();
const empty: ReadonlySet<string> = new Set();
const keyFor = (userId: string, agentId: string) => `${userId}:${agentId}`;
function notify() { snapshot = new Set(active.keys()); listeners.forEach(fn => fn()); }
export function markChatBusy(userId: string, agentId: string) {
  const key = keyFor(userId, agentId), token = {};
  const tokens = active.get(key) || new Set<object>();
  tokens.add(token); active.set(key, tokens); notify();
  return () => { tokens.delete(token); if (!tokens.size) active.delete(key); notify(); };
}
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function useChatPresence(userId: string) {
  const busy = useSyncExternalStore(subscribe, () => snapshot, () => empty);
  return (agentId: string) => busy.has(keyFor(userId, agentId));
}
