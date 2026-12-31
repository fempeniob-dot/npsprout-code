/**
 * Centralized feature switches for Unified Inbox channels and patient reply suggestions (D43, D45, D50).
 * Every new channel and patient AI suggestion stays OFF by default until accounts, legal review,
 * outside expert review of 911/988 lines (D49), and the AI BAA confirmation (item 69) are complete.
 */

export type InboxFlags = {
  webChat: boolean;
  sms: boolean;
  meta: boolean;
  whatsapp: boolean;
  patientSuggest: boolean;
};

const isTrue = (value: string | undefined) => String(value ?? '').trim().toLowerCase() === 'true';

export function getInboxFlags(env: Record<string, string | undefined> = process.env): InboxFlags {
  return {
    webChat: isTrue(env.INBOX_WEB_CHAT_ENABLED),
    sms: isTrue(env.INBOX_SMS_ENABLED),
    meta: isTrue(env.INBOX_META_ENABLED),
    whatsapp: isTrue(env.INBOX_WHATSAPP_ENABLED),
    patientSuggest: isTrue(env.INBOX_PATIENT_SUGGEST_ENABLED),
  };
}

/**
 * Local pretend providers (Twilio / Meta / WhatsApp) are ONLY allowed when explicitly requested
 * outside production, or in a throwaway simulation environment that also sets ALLOW_LOCAL_SIMULATION=true.
 */
export function fakeProvidersEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (!isTrue(env.INBOX_FAKE_PROVIDERS)) return false;
  if (env.NODE_ENV === 'production' && !isTrue(env.ALLOW_LOCAL_SIMULATION)) return false;
  return true;
}

export function isChannelEnabled(
  kind: 'website' | 'facebook' | 'instagram' | 'whatsapp' | 'sms' | 'email',
  env: Record<string, string | undefined> = process.env,
): boolean {
  const flags = getInboxFlags(env);
  if (kind === 'email') return true;
  if (kind === 'website') return flags.webChat;
  if (kind === 'sms') return flags.sms;
  if (kind === 'facebook' || kind === 'instagram') return flags.meta;
  return flags.whatsapp;
}
