export type SharedDraft = { id: number; text: string };
/** Copy only an explicitly chosen message, never attachments or hidden context. */
export function quotedMessage(source: string, text: string) { return `Text shared from my conversation with ${source}:\n\n${text}\n\n`; }
export function appendSharedDraft(existing: string, shared: string) { return existing ? `${existing}\n\n${shared}` : shared; }
