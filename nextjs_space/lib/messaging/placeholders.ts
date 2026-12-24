/** IN-05: saved-reply placeholders. Pure, safe to import from the client. */
/** Fills {{first_name}} {{practice_name}} {{booking_link}} {{staff_name}}; unknown values are left blank. */
export function fillPlaceholders(body: string, v: { firstName?: string | null; practiceName?: string | null; bookingLink?: string | null; staffName?: string | null }) {
  const map: Record<string, string> = {
    first_name: v.firstName?.trim() || '',
    practice_name: v.practiceName?.trim() || '',
    booking_link: v.bookingLink?.trim() || '',
    staff_name: v.staffName?.trim() || '',
  };
  return body
    .replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, k) => map[k] ?? '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ ,/g, ',')
    .trim();
}
