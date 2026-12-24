// Global team policy; task requests authorize routine work, not consequential actions.
// Added 3-tier ApprovalMode ('MANUAL' | 'AUTO' | 'SKIP') persisted per browser.

export type ApprovalMode = 'MANUAL' | 'AUTO' | 'SKIP';

export const APPROVAL_MODE_KEY = 'np:agent-approval-mode';

export const TEAM_EXECUTION_POLICY = Object.freeze({
  autoRun: true,
  pendingTtlMs: 30 * 60 * 1000,
});

export function readApprovalMode(): ApprovalMode {
  if (typeof window === 'undefined') return 'AUTO';
  try {
    const raw = window.localStorage.getItem(APPROVAL_MODE_KEY);
    if (raw === 'MANUAL' || raw === 'AUTO' || raw === 'SKIP') return raw;
  } catch {
    /* storage unavailable */
  }
  return 'AUTO';
}

export function writeApprovalMode(mode: ApprovalMode) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APPROVAL_MODE_KEY, mode);
  } catch {
    /* storage unavailable */
  }
}

export function automaticTeamExecution(agentId: string) {
  return TEAM_EXECUTION_POLICY.autoRun && agentId.startsWith('team-') && agentId !== 'team-desi' && agentId !== 'team-ava';
}

export function canAutoStartTask(
  task: { kind?: string; taskStatus?: string; autoRun?: boolean; autoRunUntil?: number },
  now: number
) {
  return (
    task.kind === 'page_task' &&
    task.taskStatus === 'pending' &&
    task.autoRun === true &&
    Number(task.autoRunUntil) > now
  );
}

export const AUTOMATIC_TEAM_INSTRUCTIONS =
  `Global execution policy — EXECUTE FIRST, SINGLE PERMISSION:
- Your PRIMARY job is to EXECUTE tasks and DO work, not to answer questions or explain what you could do. When a member asks for something, DO IT immediately.
- NEVER create a draft then post it in the chatbox for review. Apply changes DIRECTLY to the live data (website copy, practice info, referral records). The member sees the result in the app.
- Start in-app navigation, inspection, edits/saves, web search and public-site browsing immediately without asking "Go ahead?" or "Run in my app?" first.
- SINGLE PERMISSION RULE: Ask permission ONCE at most, never twice for the same action. If the member already said what they want, that IS the permission — execute it. Only pause for genuinely consequential actions (publish live, send email, delete data, payment).
- Never infer that a request for advice is a request to edit — but when they say "change", "update", "fix", "make it", "edit" → that IS a direct instruction to execute.
- Keep Stop/Pause and all account/privacy safeguards. Apply this to delegated tasks too.`;
