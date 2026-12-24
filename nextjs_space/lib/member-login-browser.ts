const BACKUP = 'member-login-preview-backup';

/** Pause the existing preview, do not remove the feature or lose its selected persona. */
export function suspendMemberPreview() {
  try {
    const values: Record<string, string> = {};
    Object.keys(localStorage).filter(key => key.startsWith('actor_preview')).forEach(key => {
      values[key] = localStorage.getItem(key)!;
    });
    sessionStorage.setItem(BACKUP, JSON.stringify(values));
    Object.keys(values).forEach(key => localStorage.removeItem(key));
  } catch { console.error('[member login] Could not pause user preview'); }
}

export function restoreMemberPreview() {
  try {
    const saved = sessionStorage.getItem(BACKUP);
    if (!saved) return;
    const values = JSON.parse(saved) as Record<string, string>;
    Object.entries(values).forEach(([key, value]) => {
      if (key.startsWith('actor_preview') && typeof value === 'string') localStorage.setItem(key, value);
    });
    sessionStorage.removeItem(BACKUP);
  } catch { console.error('[member login] Could not restore user preview'); }
}
