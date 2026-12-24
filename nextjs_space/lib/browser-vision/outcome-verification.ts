/** Evidence stays in this execution's memory. Only counts and safe failure reasons leave it. */
export type OutcomeCheck = { selector: string; expect: 'visible' | 'text' | 'value' | 'expanded'; value?: string };
export type CheckResult = { ok: boolean; reason: string; invalid?: boolean };
export type OutcomeStatus = 'completed' | 'partial' | 'blocked' | 'failed' | 'stopped';
export type VerificationReport = { checked: number; matched: number; unmatched: number; lastIssue: string };
type Evidence = { check: OutcomeCheck; page: string; ok: boolean; revision: number; explicit: boolean };
export class OutcomeVerification {
  private revision = 0;
  private evidence = new Map<string, Evidence>();
  private verifiedRevision = -1;
  private issue = 'No outcome check has been recorded.';
  attempts = 0;
  static readonly MAX_COMPLETION_ATTEMPTS = 3;
  changed() { this.revision++; this.verifiedRevision = -1; }
  record(check: OutcomeCheck, page: string, result: CheckResult, explicit = true) {
    this.issue = result.ok ? '' : result.reason;
    if (result.invalid) { this.verifiedRevision = -1; return; }
    const key = `${page}|${check.selector}|${check.expect}`;
    // Bound task-local evidence, never silently drop an earlier unresolved check.
    if (!this.evidence.has(key) && this.evidence.size >= 24) { this.issue = 'Outcome-check limit reached. Narrow the task before continuing.'; this.verifiedRevision = -1; return; }
    this.evidence.set(key, { check, page, ok: result.ok, revision: this.revision, explicit });
    if (explicit && result.ok) this.verifiedRevision = this.revision;
    if (!result.ok) this.verifiedRevision = -1;
  }
  async recheck(page: string, observe: (check: OutcomeCheck) => Promise<CheckResult>) {
    const entries = [...this.evidence.values()].filter(e => e.page === page);
    for (const e of entries) {
      const r = await observe(e.check);
      e.ok = r.ok;
      if (!r.ok) { this.issue = r.reason; this.verifiedRevision = -1; }
    }
    const unresolved = [...this.evidence.values()].some(e => !e.ok);
    const ready = entries.some(e => e.explicit && e.ok) && this.verifiedRevision === this.revision && !unresolved;
    if (ready) this.issue = '';
    else if (!this.issue) this.issue = 'A fresh outcome check is required after the last action or page change.';
    return ready;
  }
  get report(): VerificationReport {
    const all = [...this.evidence.values()];
    const matched = all.filter(e => e.ok).length;
    return { checked: all.length, matched, unmatched: all.length - matched, lastIssue: this.issue };
  }
  feedback() {
    return `Completion is not confirmed: ${this.issue || 'Verify the requested outcome.'} Inspect the current page and use verify_action for each requested outcome, including saved status when saving. Wait for pending updates. Correct selectors with verify_task if necessary. Do not repeat a send, payment, submission or other consequential action. If blocked, use done with success false and describe the blocker. Verification-only recovery is bounded.`;
  }
  /** Replace mistaken selectors as an explicit, whole-task verification plan, not a mutation. */
  replaceChecks() { this.evidence.clear(); this.verifiedRevision = -1; this.issue = 'The revised outcome checks have not run yet.'; }
}

export function observeOutcome(check: OutcomeCheck, doc: Document, protectedSelector: string): CheckResult {
  let el: Element | null;
  try { el = doc.querySelector(check.selector); }
  catch { return {ok:false,invalid:true,reason:'The outcome selector is invalid. Use standard CSS, not text= or :has-text().'}; }
  if (!el) return {ok:false,reason:'The expected result control is not present on this page.'};
  if (el.closest(protectedSelector)) return {ok:false,invalid:true,reason:'The result is protected and requires your review.'};
  const style = doc.defaultView!.getComputedStyle(el);
  const visible = el.getClientRects().length > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  const ok = check.expect === 'visible' ? visible : check.expect === 'expanded' ? visible && el.getAttribute('aria-expanded') === 'true' : check.expect === 'value' ? visible && 'value' in el && String((el as HTMLInputElement).value) === check.value : visible && !!check.value && !!el.textContent?.includes(check.value);
  return {ok,reason:ok ? '' : check.expect === 'value' ? 'The field does not contain the requested value.' : check.expect === 'text' ? 'The expected result text has not appeared.' : 'The expected visible state is not present.'};
}

/** Poll observations only, never retry a business action. Guard runs on every read. */
export async function waitForOutcome(check: OutcomeCheck, observe: (check: OutcomeCheck) => CheckResult, guard: () => void, timeoutMs = 4000): Promise<CheckResult> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    guard();
    const result = observe(check);
    if (result.ok || result.invalid || Date.now() >= deadline) return result;
    await new Promise(resolve => setTimeout(resolve, 200));
  }
}

/** Intercept the terminal macro BEFORE PageAgent's done handling, which cannot be vetoed by a tool return string. */
export async function guardCompletionResponse(payload: any, decide: (input: {success?: boolean; text?: string}) => Promise<{name:'done'|'check_task_result'; input: any}>): Promise<boolean> {
  const message = payload?.choices?.[0]?.message;
  if (!message) return false;
  const call = message.tool_calls?.[0]?.function;
  let source: any;
  const parsed = (() => { try {
    const raw = call?.arguments ?? message.content;
    if (typeof raw !== 'string') return false;
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
    source = JSON.parse(cleaned);
    if (source?.name === 'AgentOutput') source = typeof source.arguments === 'string' ? JSON.parse(source.arguments) : source.arguments;
    if (source?.type === 'function') source = typeof source.function?.arguments === 'string' ? JSON.parse(source.function.arguments) : source.function?.arguments;
    if (typeof source?.action === 'string') source.action = JSON.parse(source.action);
    const action = source?.action || source;
    if (!action || !('done' in action)) return false;
    const input = typeof action.done === 'string' ? {text:action.done,success:true} : action.done;
    return { source, input };
  } catch { return null; }
  })();
  if (!parsed) return false;
  const { source: parsedSource, input } = parsed;
  const next = await decide(input || {});
  source = parsedSource;
    const normalized = { ...(source.action ? source : {}), action: { [next.name]: next.input } };
    // Normalize supported response variations to the client's native macro protocol.
    message.content = null;
    message.tool_calls = [{id:message.tool_calls?.[0]?.id || 'completion-feedback',type:'function',function:{name:'AgentOutput',arguments:JSON.stringify(normalized)}}];
    return true;
}

