/**
 * Lead grade (0-95): how much of a referral lead is backed by public sources.
 * About 95 when everything agrees (NPI Registry identity, the practice's own
 * website, a named business email that accepts mail, phone and address
 * confirmed); about 75-80 when the email is only a practice inbox. Pure, so the
 * check script can exercise it without a database.
 */
import type { EmailType, RoleKind } from './email-classify';

export interface GradeEmail {
  type: EmailType;
  roleKind: RoleKind;
  namesContact: boolean;
  namesProvider?: boolean;
  onSiteDomain: boolean;
  mxValid: boolean | null;
}

export interface GradeInput {
  identity: 'high' | 'medium' | null;
  website: 'own' | 'verified' | null;
  emails: GradeEmail[];
  /** The contact has an email no source confirmed (typed by the member). */
  hasUnconfirmedEmail: boolean;
  phone: 'confirmed' | 'present' | null;
  address: 'confirmed' | 'present' | null;
}

export function emailPoints(e: GradeEmail): number {
  if (e.mxValid === false) return 0;
  let p: number;
  if (e.type === 'business_named') p = 30;
  else if (e.type === 'personal' && (e.namesContact || e.namesProvider)) p = 26;
  else if (e.roleKind === 'referral') p = 18;
  else if (e.roleKind === 'general' && e.onSiteDomain) p = 14;
  else if (e.roleKind === 'low') p = 4;
  else p = 10;
  return e.mxValid === null ? Math.max(0, p - 4) : p;
}

export interface GradeResult { grade: number; notes: string[] }

export function computeLeadGrade(i: GradeInput): GradeResult {
  const notes: string[] = [];
  let g = 0;
  if (i.identity === 'high') { g += 25; notes.push('NPI Registry match'); }
  else if (i.identity === 'medium') { g += 15; notes.push('Likely NPI Registry match'); }
  else notes.push('No NPI Registry match');

  if (i.website === 'own') { g += 20; notes.push('Practice website confirmed'); }
  else if (i.website === 'verified') { g += 12; notes.push('Listed on a confirmed website'); }
  else notes.push('No confirmed website');

  const best = i.emails.reduce((m, e) => Math.max(m, emailPoints(e)), 0);
  const email = Math.max(best, i.hasUnconfirmedEmail ? 10 : 0);
  g += email;
  if (best >= 26) notes.push('Email names the provider');
  else if (best >= 14) notes.push('Practice inbox email only');
  else if (email > 0) notes.push('Email not confirmed by a source');
  else notes.push('No email found yet');

  if (i.phone === 'confirmed') { g += 12; notes.push('Phone confirmed'); }
  else if (i.phone === 'present') g += 6;
  if (i.address === 'confirmed') { g += 8; notes.push('Address confirmed'); }
  else if (i.address === 'present') g += 4;

  return { grade: Math.max(0, Math.min(95, Math.round(g))), notes };
}

export type GradeTone = 'verified' | 'try' | 'thin';

export function gradeLabel(grade: number): { label: string; tone: GradeTone } {
  if (grade >= 85) return { label: 'Verified', tone: 'verified' };
  if (grade >= 60) return { label: 'Worth a try', tone: 'try' };
  return { label: 'Needs more info', tone: 'thin' };
}
