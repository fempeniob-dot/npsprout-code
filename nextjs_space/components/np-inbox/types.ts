export type NpMailbox = { id: string; address: string | null; status: string; live: boolean };

export type NpMessage = {
  id: string;
  fromName: string | null;
  fromEmail: string;
  toAddress: string;
  subject: string;
  snippet: string;
  body: string;
  html: string | null;
  receivedAt: string;
  readAt: string | null;
  archivedAt: string | null;
  repliedAt: string | null;
  attachmentCount: number;
};

export type InquiryStage = 'new' | 'contacted' | 'scheduled' | 'closed' | 'archived';

export type Inquiry = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  stage: InquiryStage;
  source: string | null;
  sourceDetail: string | null;
  notes: string | null;
  lastContactedAt: string | null;
  createdAt: string;
};

export const STAGES: InquiryStage[] = ['new', 'contacted', 'scheduled', 'closed', 'archived'];
export const STAGE_LABEL: Record<InquiryStage, string> = {
  new: 'New',
  contacted: 'Contacted',
  scheduled: 'Scheduled',
  closed: 'Closed',
  archived: 'Archived',
};
export const STAGE_COLOR: Record<InquiryStage, string> = {
  new: '#23864f',
  contacted: '#0ea5a4',
  scheduled: '#7c3aed',
  closed: '#047857',
  archived: '#64748b',
};

export const ACCENT = '#23864f';
export const ACCENT_HOVER = '#1c6d41';
export const INK = '#14362a';

export function fmt(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

export function initials(name: string | null, email: string) {
  const base = (name || email || '?').trim();
  const parts = base.split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || base[0]?.toUpperCase() || '?';
}
