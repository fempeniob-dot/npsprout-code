/**
 * Label every found email so members know what they are writing to:
 *  business_named   — on a business domain and names this contact (jsmith@clinic.com)
 *  business_general — a practice inbox (referrals@, office@, info@) or another staff member
 *  personal         — a free-mail address (gmail, yahoo, outlook, icloud …)
 */
import { baseDomain } from './safe-fetch';

export type EmailType = 'business_named' | 'business_general' | 'personal';
export type RoleKind = 'referral' | 'general' | 'low' | null;

const FREEMAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'ymail.com', 'rocketmail.com', 'hotmail.com', 'outlook.com', 'live.com', 'msn.com', 'aol.com',
  'icloud.com', 'me.com', 'mac.com', 'protonmail.com', 'proton.me', 'comcast.net', 'att.net', 'sbcglobal.net', 'verizon.net', 'bellsouth.net',
  'cox.net', 'charter.net', 'earthlink.net', 'mail.com', 'gmx.com', 'zoho.com', 'yandex.com', 'fastmail.com', 'hey.com',
]);

const ROLE_REFERRAL = /^(referrals?|referral\.?coordinator|intake|new\.?patients?|newpatient(s)?|providerrelations|provider\.?relations|outreach)$/;
const ROLE_GENERAL = /^(info|office|contact|contactus|admin|frontdesk|front\.?desk|reception|hello|hi|appointments?|appts?|scheduling|schedule|care|team|mail|practice|clinic|help|inquiries|inquiry|general|enquiries|patients?|support|staff|manager|officemanager|office\.?manager)$/;
const ROLE_LOW = /^(billing|records|medicalrecords|medical\.?records|hr|jobs|careers|marketing|media|press|privacy|compliance|webmaster|accounts?|accounting|payments?|fax)$/;

export function isFreemail(domain: string): boolean {
  return FREEMAIL.has(domain.toLowerCase());
}

export interface EmailClass {
  type: EmailType;
  roleKind: RoleKind;
  freemail: boolean;
  /** Local part names the contact person (first.last, jsmith, drsmith …). */
  namesContact: boolean;
  /** Same registrable domain as the verified site. */
  onSiteDomain: boolean;
}

export function emailNamesPerson(local: string, first: string | null, last: string | null): boolean {
  if (!last || last.length < 3) return false;
  const l = local.toLowerCase().replace(/[^a-z]/g, '');
  const f = (first || '').toLowerCase().replace(/[^a-z]/g, '');
  const ln = last.toLowerCase().replace(/[^a-z]/g, '');
  if (!l || !ln) return false;
  if (l.includes(ln)) return true;
  if (f && f.length >= 3 && (l === f || l === `dr${f}`)) return true;
  return Boolean(f && l === `${f}${ln[0]}`);
}

export function classifyEmail(email: string, ctx: { siteHost?: string | null; first: string | null; last: string | null }): EmailClass {
  const [localRaw, domainRaw] = email.toLowerCase().split('@');
  const local = localRaw.replace(/\+.*$/, '');
  const domain = domainRaw || '';
  const freemail = isFreemail(domain);
  const onSiteDomain = Boolean(ctx.siteHost && baseDomain(domain) === baseDomain(ctx.siteHost));
  const roleKind: RoleKind = ROLE_REFERRAL.test(local) ? 'referral' : ROLE_GENERAL.test(local) ? 'general' : ROLE_LOW.test(local) ? 'low' : null;
  const namesContact = !roleKind && emailNamesPerson(local, ctx.first, ctx.last);
  const type: EmailType = freemail ? 'personal' : namesContact ? 'business_named' : 'business_general';
  return { type, roleKind, freemail, namesContact, onSiteDomain };
}

/** Lower is better when choosing which email to fill in automatically. */
export function emailPreference(c: EmailClass): number {
  if (c.type === 'business_named') return 0;
  if (c.roleKind === 'referral') return 1;
  if (c.type === 'business_general' && c.roleKind === 'general') return 2;
  if (c.type === 'personal' && c.namesContact) return 3;
  if (c.type === 'business_general' && !c.roleKind) return 4;
  if (c.type === 'personal') return 5;
  return 6;
}

export const EMAIL_TYPE_LABEL: Record<EmailType, string> = {
  business_named: 'business email',
  business_general: 'practice inbox',
  personal: 'personal email',
};
