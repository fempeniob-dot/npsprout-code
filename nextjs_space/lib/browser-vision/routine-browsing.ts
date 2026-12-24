// Conservative read-only browsing: unknown controls still need exact-action approval.
const CONSEQUENCE = /(?:send|submit|publish|post|delete|remove|erase|purchase|buy|pay|checkout|order|subscribe|unsubscribe|logout|log.out|sign.out|sign.up|register|confirm|accept|consent|authorize|connect|download|upload|password|credential|token|secret|patient|diagnos)/i;
export function routineNavigation(raw: string) {
  try { const u = new URL(raw); return u.protocol === 'https:' && !u.username && !u.password && !CONSEQUENCE.test(decodeURIComponent(u.pathname + u.search)); } catch { return false; }
}
export type RoutineTarget = { tag: string; type: string; label: string; href: string; search: boolean; method: string; blocked: boolean };
export function routineTarget(action: {tool:string;value?:string}, target: RoutineTarget | null) {
  if (!target || target.blocked || CONSEQUENCE.test(target.label)) return false;
  if (action.tool === 'type_text') return target.search && ['INPUT','TEXTAREA'].includes(target.tag) && !/[\r\n]/.test(action.value || '');
  if (action.tool === 'press_key') return target.search && target.method === 'get' && ['Enter','Tab','Escape','ArrowDown','ArrowUp','Backspace'].includes(action.value || '');
  if (['click','click_element','middle_click'].includes(action.tool)) {
    if (target.tag === 'A' && target.href) return routineNavigation(target.href);
    if (target.search && target.method === 'get') return ['INPUT','TEXTAREA','BUTTON'].includes(target.tag);
  }
  return false;
}
