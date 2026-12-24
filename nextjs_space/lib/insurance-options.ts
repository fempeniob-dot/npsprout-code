// Keep accepted plans compatible with existing website/listing/referral readers.
// Uncertainty belongs ONLY in private answer metadata, never in the insurer list.
export const INSURANCE_OPTIONS = [
  'Aetna', 'Blue Cross Blue Shield', 'Cigna', 'United Healthcare', 'Humana',
  'Medicare', 'Medicaid', 'Tricare', 'Anthem', 'Optum', 'Magellan', 'Molina',
];
export const PAYMENT_OPTIONS = ['Self-pay / private pay', 'Self-pay only', 'Sliding scale available', 'Out-of-network / superbills'];
export const NOT_SURE_LABEL = 'Not sure yet';
export interface InsuranceAnswer { insurances: string[]; insuranceNotSure: boolean }
const key = (value: string) => value.trim().toLowerCase();

export function insuranceList(value: unknown): string[] {
  const values = typeof value === 'string' ? value.split(/[,;\n]+/) : Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  return values.filter((item): item is string => typeof item === 'string').map(item => item.trim()).filter(item => {
    if (!item || key(item) === key(NOT_SURE_LABEL) || seen.has(key(item))) return false;
    seen.add(key(item));
    return true;
  });
}
export function insuranceLabel(value: string): string {
  return value === 'United Healthcare' ? 'UnitedHealthcare' : value === 'Tricare' ? 'TRICARE' : value;
}
export function isPaymentOption(value: string): boolean {
  return PAYMENT_OPTIONS.some(option => key(option) === key(value)) || /^(self[- ]pay|private[- ]pay|sliding scale|out[- ]of[- ]network)/i.test(value);
}
export function insuranceNotSure(metadata: unknown): boolean {
  return !!metadata && typeof metadata === 'object' && !Array.isArray(metadata) && (metadata as Record<string, unknown>).insuranceNotSure === true;
}
export function insuranceAnswered(value: unknown, notSure = false): boolean {
  return notSure || insuranceList(value).length > 0;
}
export function insuranceSummary(value: unknown, notSure = false): string {
  return insuranceList(value).map(insuranceLabel).join(', ') || (notSure ? NOT_SURE_LABEL : 'No insurance or payment answer saved yet.');
}
export function toggleInsurance(answer: InsuranceAnswer, option: string): InsuranceAnswer {
  if (option === NOT_SURE_LABEL) return { insurances: [], insuranceNotSure: !answer.insuranceNotSure };
  const values = insuranceList(answer.insurances);
  if (values.some(item => key(item) === key(option))) return { insurances: values.filter(item => key(item) !== key(option)), insuranceNotSure: false };
  // A practice cannot be self-pay ONLY and also accept an insurance plan.
  const compatible = option === 'Self-pay only'
    ? values.filter(isPaymentOption).filter(item => key(item) !== key('Self-pay / private pay'))
    : !isPaymentOption(option) || option === 'Self-pay / private pay'
      ? values.filter(item => key(item) !== key('Self-pay only')) : values;
  return { insurances: [...compatible, option], insuranceNotSure: false };
}
export function insuranceMetadata(previous: unknown, notSure: boolean): Record<string, any> {
  return { ...(previous && typeof previous === 'object' && !Array.isArray(previous) ? previous : {}), insuranceNotSure: notSure };
}
