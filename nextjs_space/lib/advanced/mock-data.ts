// Sample practice used by every Advanced preview screen. Nothing here is read
// from or written to the database — it only makes the previews feel real.

export type VisitMode = 'telehealth' | 'office' | 'both' | 'unknown';

export interface PracticeFacts {
  clinicianName: string;
  lastName: string;
  credentials: string[]; // e.g. ['PMHNP-BC']
  practiceName: string;
  phone: string;
  street: string;
  city: string;
  state: string; // 2-letter
  zip: string;
  websiteUrl: string;
  bookingUrl: string;
  visitMode: VisitMode;
  hideAddress: boolean;
  licenseStates: string[]; // 2-letter
  insurances: string[];
  acceptingNewPatients: boolean | null;
  specialties: string[];
  insuranceNotSure?: boolean;
  officeHours?: string | null;
  feeModels?: string[];
  feeAmount?: string | null;
  firstVisitDetails?: string | null;
  provenance?: { source: string; updatedAt: string | null; verification: string };
}

export const SAMPLE_PRACTICE: PracticeFacts = {
  clinicianName: 'Jane Doe',
  lastName: 'Doe',
  credentials: ['PMHNP-BC'],
  practiceName: 'Calm Mind Psychiatry',
  phone: '(619) 555-0100',
  street: '3960 Park Blvd, Suite 210',
  city: 'San Diego',
  state: 'CA',
  zip: '92103',
  websiteUrl: 'npmarketinghub.com/practice/calm-mind-psychiatry',
  bookingUrl: 'calmmind.as.me/new-patient',
  visitMode: 'both',
  hideAddress: false,
  licenseStates: ['CA'],
  insurances: ['Aetna', 'Cigna', 'Optum'],
  acceptingNewPatients: true,
  specialties: ['Anxiety', 'Depression', 'Adult ADHD', 'Postpartum mood'],
};

export function reviewerLine(p: PracticeFacts): string {
  return `${p.clinicianName}, ${p.credentials.join(', ')}`;
}

export const US_STATES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
  CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho',
  IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
  ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada',
  NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina',
  ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas',
  UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia',
  WI: 'Wisconsin', WY: 'Wyoming',
};

// Days / dates helpers (client-only callers pass `now`, so nothing here reads the clock).
export function addDays(iso: string, days: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function addBusinessDays(iso: string, days: number): string {
  const d = new Date(iso);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6) left -= 1;
  }
  return d.toISOString();
}

export function daysBetween(aIso: string, bIso: string): number {
  return Math.round((new Date(bIso).getTime() - new Date(aIso).getTime()) / 86_400_000);
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function shortDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function weekdayShort(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short' });
}
