// Thin re-exports so the test script can use the real implementations without
// pulling Next-only module resolution quirks.
export { verifyMailgunSignature } from '../lib/mailgun/inbound';
export { sanitizeEmailHtml as sanitizeFromInbox } from '../lib/outreach/inbox';
