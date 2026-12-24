/** Single client-safe catalog for handwritten introduction credits. USD, integer cents. */
export const MAIL_API_COST_CENTS = 124;
export const MAIL_MARKUP_PERCENT = 200;
export const MAIL_CREDIT_PRICE_CENTS = MAIL_API_COST_CENTS * (100 + MAIL_MARKUP_PERCENT) / 100;
export const MAIL_CREDIT_PACKAGES = [5, 10, 25, 50, 100].map(credits => ({
  id: `mail_${credits}`, name: `${credits} handwritten mail credits`, credits,
  priceCents: credits * MAIL_CREDIT_PRICE_CENTS, price: credits * MAIL_CREDIT_PRICE_CENTS / 100,
  perCard: MAIL_CREDIT_PRICE_CENTS / 100, tier: 'premium',
}));
export const MAIL_PER_DIEM_NOTE = '* Per diem means optional prepaid, pay-as-you-go mail packages for Free and Pro—not a daily subscription or daily-expiring allowance. Purchased credits never expire. Included credits are used first.';
export const MAIL_CREDIT_DESCRIPTION = '1 credit covers 1 standard handwritten introduction card and standard US mailing. Previewing or drafting never uses credits.';
export const mailPackage = (id: unknown) => MAIL_CREDIT_PACKAGES.find(p => p.id === id);
export const mailMoney = (cents: number) => `$${(cents / 100).toFixed(2)}`;
