/**
 * Email Outreach renderer (§7.3/§7.4 of the plan).
 * One function produces subject + HTML + text for every format so the composer
 * preview, the test send, the real send and the sequence runner never drift.
 *
 * Formats: 'plain' (text-first, minimal HTML, signature only)
 *          'branded' → layout 'letter' (light, small logo + headshot signature)
 *                    → layout 'card'   (bold brand header — existing builder)
 */
import {
  buildBrandedOutreachEmail,
  clampHex,
  shade,
  esc,
  normalizeUrl,
  displayUrl,
} from '@/lib/referral-email-template';
import type { OutreachIdentity } from '@/lib/outreach/brand';
import type { EmailFormat, EmailLayout } from '@/lib/outreach/rules';
import { SKIP_LABELS, SUBJECT_MAX, BODY_MAX_CHARS } from '@/lib/outreach/rules';
import { cardSalutation } from '@/lib/mail/salutation';
import { validateLetter } from '@/lib/compliance/hipaa';

// ---------------------------------------------------------------------------
// Merge fields
// ---------------------------------------------------------------------------

export const MERGE_FIELDS = [
  'first_name', 'last_name', 'name', 'salutation', 'credential', 'practice', 'specialty', 'city',
  'phone', 'website', 'address',
  'my_name', 'my_first_name', 'my_credential', 'my_practice', 'my_specialty', 'my_phone', 'my_website', 'booking_link',
  'local_demand_stat', 'county_name',
] as const;
export type MergeField = (typeof MERGE_FIELDS)[number];
export type MergeContext = Record<MergeField, string>;

/** Legacy sequence-template names still accepted. */
const ALIASES: Record<string, MergeField> = {
  contactName: 'name',
  contactFirstName: 'first_name',
  senderName: 'my_name',
  practiceName: 'my_practice',
  specialties: 'my_specialty',
  bookingLink: 'booking_link',
};

export interface ContactLike {
  name: string;
  practiceName?: string | null;
  specialty?: string | null;
  practiceType?: string | null;
  city?: string | null;
  email?: string | null;
  /** Contact details (filled by the contact-detail finder once confirmed). */
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  state?: string | null;
}

/** One-line practice address: street, city, state (empty parts skipped). */
export function formatContactAddress(c: Pick<ContactLike, 'address' | 'city' | 'state'> | null | undefined): string {
  if (!c) return '';
  const street = (c.address || '').trim();
  const cityState = [c.city, c.state].map((s) => (s || '').trim()).filter(Boolean).join(', ');
  if (!street) return '';
  return cityState && !street.toLowerCase().includes(cityState.toLowerCase()) ? `${street}, ${cityState}` : street;
}

export function splitContactName(raw: string): { first: string; last: string; credential: string } {
  const [namePart = '', ...creds] = raw.split(',').map((s) => s.trim()).filter(Boolean);
  const words = namePart.replace(/^dr\.?\s+/i, '').split(/\s+/).filter(Boolean);
  return {
    first: words[0] || '',
    last: words.length > 1 ? words[words.length - 1] : '',
    credential: creds.join(', '),
  };
}

/** Local-market merge values computed asynchronously upstream (referral-pool). */
export interface LocalMarketMerge {
  local_demand_stat?: string | null;
  county_name?: string | null;
}

/** Used when no sourced prevalence figure is available — never invents a number. */
export const LOCAL_DEMAND_FALLBACK =
  'Demand for psychiatric care in our area keeps outpacing the number of prescribers.';
/** Used when the county/catchment name is not known. */
export const LOCAL_AREA_FALLBACK = 'your area';

export function buildMergeContext(
  contact: ContactLike | null | undefined,
  identity: OutreachIdentity,
  local?: LocalMarketMerge,
): MergeContext {
  const parts = contact ? splitContactName(contact.name) : { first: '', last: '', credential: '' };
  return {
    first_name: parts.first,
    last_name: parts.last,
    name: contact?.name || '',
    salutation: contact ? cardSalutation(contact.name) : '',
    credential: parts.credential,
    practice: contact?.practiceName || '',
    specialty: contact?.specialty || contact?.practiceType || '',
    city: contact?.city || '',
    phone: contact?.phone || '',
    website: contact?.website ? displayUrl(contact.website) : '',
    address: formatContactAddress(contact),
    my_name: identity.senderName,
    my_first_name: identity.senderFirstName,
    my_credential: identity.credentials || '',
    my_practice: identity.practiceName || '',
    my_specialty: identity.specialty || '',
    my_phone: identity.phone || '',
    my_website: identity.website ? displayUrl(identity.website) : '',
    booking_link: identity.bookingLink || '',
    // Local-market values are computed upstream and can be empty (no ZIP,
    // data unavailable, county catchment not built yet). Always resolve to a
    // safe generic phrase so a send is never blocked by them (§7.4).
    local_demand_stat: local?.local_demand_stat?.trim() || LOCAL_DEMAND_FALLBACK,
    county_name: local?.county_name?.trim() || contact?.city?.trim() || LOCAL_AREA_FALLBACK,
  };
}

const MERGE_RE = /\{\{\s*([a-zA-Z_][\w]*)\s*(?:\|\s*([^}]*?))?\s*\}\}/g;

/**
 * Resolves `{{field}}` and `{{field|fallback}}`. A field with no value and no
 * fallback is reported in `unresolved` (the caller blocks the send, §7.4).
 */
export function resolveMergeFields(text: string, ctx: MergeContext): { text: string; unresolved: string[] } {
  const unresolved = new Set<string>();
  const out = text.replace(MERGE_RE, (whole, rawKey: string, fallback?: string) => {
    const key = (ALIASES[rawKey] ?? rawKey) as MergeField;
    const value = (MERGE_FIELDS as readonly string[]).includes(key) ? ctx[key] : undefined;
    if (value === undefined) { unresolved.add(rawKey); return whole; }
    if (value && value.trim()) return value.trim();
    if (fallback !== undefined && fallback.trim()) return fallback.trim();
    unresolved.add(rawKey);
    return whole;
  });
  return { text: out, unresolved: Array.from(unresolved) };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderInput {
  identity: OutreachIdentity;
  contact?: ContactLike | null;
  subject: string;
  body: string;
  format: EmailFormat;
  layout?: EmailLayout;
  /** Absolute app origin, e.g. https://npc-marketing-preview.abacusai.app */
  baseUrl: string;
  /** OutreachEmail.trackingToken — enables pixel, click wrapping and the opt-out link. */
  trackingToken?: string | null;
  includeTracking?: boolean;
  /** Test sends get a banner and no tracking. */
  isTest?: boolean;
  testTarget?: string | null;
  sandboxTarget?: string | null;
  /** Local-market merge values ({{local_demand_stat}}, {{county_name}}). */
  local?: LocalMarketMerge;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
  /** Original destination URLs in body order (index = `l` param of the click redirect). */
  links: string[];
  unresolved: string[];
  format: EmailFormat;
  layout: EmailLayout;
}

const URL_RE = /\bhttps?:\/\/[^\s<>"')\]]+|\bwww\.[^\s<>"')\]]+/gi;
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function extractLinks(body: string): string[] {
  const seen: string[] = [];
  for (const m of body.match(URL_RE) || []) {
    const clean = m.replace(/[.,;:!?]+$/, '');
    if (!seen.includes(clean)) seen.push(clean);
  }
  return seen;
}

function hrefFor(url: string, i: number, input: RenderInput): string {
  const abs = normalizeUrl(url) || url;
  if (input.includeTracking && input.trackingToken && !input.isTest) {
    return `${input.baseUrl}/api/t/c/${input.trackingToken}?l=${i}`;
  }
  return abs;
}

/** Escapes the body and turns paragraphs/URLs into safe HTML. */
function bodyToHtml(body: string, links: string[], input: RenderInput, linkColor: string): string {
  const paragraphs = body.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  return paragraphs
    .map((p) => {
      let html = esc(p).replace(/\n/g, '<br/>');
      links.forEach((url, i) => {
        const escaped = esc(url).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        html = html.replace(new RegExp(escaped, 'g'), `<a href="${esc(hrefFor(url, i, input))}" target="_blank" style="color:${linkColor};text-decoration:underline;">${esc(displayUrl(url))}</a>`);
      });
      return `<p style="margin:0 0 14px;">${html}</p>`;
    })
    .join('');
}

function signatureText(id: OutreachIdentity): string {
  const lines: string[] = [];
  lines.push([id.senderName, id.credentials].filter(Boolean).join(', '));
  if (id.practiceName) lines.push(id.practiceName);
  const contact = [id.phone, id.website ? displayUrl(id.website) : ''].filter(Boolean).join(' · ');
  if (contact) lines.push(contact);
  if (id.bookingLink) lines.push(`Book a quick chat: ${normalizeUrl(id.bookingLink)}`);
  return lines.join('\n');
}

function complianceText(input: RenderInput): string {
  const id = input.identity;
  const lines: string[] = [];
  lines.push(id.practiceName || id.senderName);
  if (id.postalAddress) lines.push(id.postalAddress);
  if (input.trackingToken && !input.isTest) lines.push(`Prefer not to receive introductions from this practice? Opt out: ${input.baseUrl}/u/${input.trackingToken}`);
  return lines.join('\n');
}

/** The signature and footer under every email, without the personal opt-out address. Shown for approval and compared before each send. */
export function emailClosing(identity: OutreachIdentity): { signature: string; footer: string } {
  const footer = complianceText({ identity, subject: '', body: '', format: 'plain', baseUrl: '', trackingToken: 'preview' });
  return { signature: `\n\n${signatureText(identity)}`, footer: footer.replace(/ Opt out: \S+$/, ' Opt out') };
}

function complianceHtml(input: RenderInput, color = '#94a3b8'): string {
  const id = input.identity;
  const parts: string[] = [];
  parts.push(esc(id.practiceName || id.senderName));
  if (id.postalAddress) parts.push(esc(id.postalAddress));
  if (input.trackingToken && !input.isTest) {
    parts.push(`Prefer not to receive introductions from this practice? <a href="${esc(`${input.baseUrl}/u/${input.trackingToken}`)}" style="color:${color};text-decoration:underline;">Opt out</a>.`);
  }
  return `<div style="color:${color};font-family:${FONT};font-size:11px;line-height:1.6;">${parts.join('<br/>')}</div>`;
}

function pixelHtml(input: RenderInput): string {
  if (!input.includeTracking || !input.trackingToken || input.isTest) return '';
  return `<img src="${esc(`${input.baseUrl}/api/t/o/${input.trackingToken}.gif`)}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;" />`;
}

function bannerHtml(input: RenderInput): string {
  if (input.isTest) {
    return `<div style="background:#fef3c7;color:#92400e;font-family:${FONT};font-size:12px;padding:10px 14px;border-radius:8px;margin:0 0 14px;">Test email — sent only to you${input.testTarget ? ` (${esc(input.testTarget)})` : ''}. Tracking and the opt-out link are disabled in tests.</div>`;
  }
  if (input.sandboxTarget) {
    return `<div style="background:#e0f2fe;color:#075985;font-family:${FONT};font-size:12px;padding:10px 14px;border-radius:8px;margin:0 0 14px;">Sandbox mode — this would have gone to ${esc(input.sandboxTarget)}.</div>`;
  }
  return '';
}

/** 'plain': looks like a personal email a clinician typed — no header, no buttons. */
function renderPlain(body: string, links: string[], input: RenderInput): string {
  const id = input.identity;
  const sig = signatureText(id).split('\n').map((l, i) => (i === 0 ? `<strong>${esc(l)}</strong>` : esc(l))).join('<br/>');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="max-width:600px;margin:0 auto;padding:20px 16px;font-family:${FONT};color:#1f2937;font-size:15px;line-height:1.7;">
${bannerHtml(input)}
${bodyToHtml(body, links, input, '#1d4ed8')}
<div style="margin-top:18px;color:#374151;font-size:14px;line-height:1.6;">${sig}</div>
<div style="margin-top:28px;padding-top:12px;border-top:1px solid #e5e7eb;">${complianceHtml(input)}</div>
${pixelHtml(input)}
</div></body></html>`;
}

/** 'branded' / 'letter': light letterhead, small logo, generous whitespace, headshot signature card. */
function renderLetter(body: string, links: string[], input: RenderInput): string {
  const id = input.identity;
  const brand = clampHex(id.brandColor);
  const brandDark = shade(brand, -0.28);
  const brandLight = shade(brand, 0.55);
  const brandSoft = shade(brand, 0.9);
  const brandUltraSoft = shade(brand, 0.95);
  const logo = normalizeUrl(id.logoUrl);
  const photo = normalizeUrl(id.photoUrl);
  const website = normalizeUrl(id.website);
  const booking = normalizeUrl(id.bookingLink);
  const nameLine = esc([id.senderName, id.credentials].filter(Boolean).join(', '));

  // CSS animations — progressive enhancement for supporting email clients
  const letterAnimStyles = `
  <style>
    @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes shimmerLine { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
    .letter-card { animation: fadeIn 0.5s ease-out; }
    .letter-body p { animation: fadeIn 0.4s ease-out both; }
    .letter-body p:nth-child(2) { animation-delay: 0.08s; }
    .letter-body p:nth-child(3) { animation-delay: 0.16s; }
    .letter-accent { animation: shimmerLine 3s ease-in-out infinite; background: linear-gradient(90deg, ${brand}, ${brandLight}, ${brand}); background-size: 200% 100%; }
    .letter-cta { transition: transform 0.2s ease, box-shadow 0.2s ease; }
    .letter-cta:hover { transform: translateY(-1px); box-shadow: 0 4px 14px rgba(0,0,0,0.15) !important; }
    .letter-photo { transition: transform 0.3s ease; }
    .letter-photo:hover { transform: scale(1.05); }
  </style>`;

  const letterhead = `
    <tr><td style="padding:28px 36px 0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td valign="middle">
          ${logo
            ? `<img src="${esc(logo)}" alt="${esc(id.practiceName || id.senderName)}" style="display:block;max-height:42px;max-width:180px;width:auto;height:auto;" />`
            : `<div style="font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:700;color:${brandDark};letter-spacing:0.2px;">${esc(id.practiceName || id.senderName)}</div>`}
        </td>
        <td valign="middle" align="right" style="font-family:${FONT};font-size:12px;color:#64748b;letter-spacing:0.3px;">${esc(id.specialty || '')}</td>
      </tr></table>
      <div class="letter-accent" style="height:3px;background:linear-gradient(90deg, ${brand}, ${brandLight}, ${brand});background-size:200% 100%;border-radius:3px;margin-top:16px;"></div>
    </td></tr>`;

  const contactBits: string[] = [];
  if (id.phone) contactBits.push(esc(id.phone));
  if (website) contactBits.push(`<a href="${esc(website)}" target="_blank" style="color:${brandDark};text-decoration:none;font-weight:600;">${esc(displayUrl(id.website))}</a>`);
  if (booking) contactBits.push(`<a class="letter-cta" href="${esc(booking)}" target="_blank" style="color:${brandDark};text-decoration:none;font-weight:700;">Book a quick chat &rarr;</a>`);

  const signature = `
    <tr><td style="padding:10px 36px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(135deg, ${brandUltraSoft} 0%, ${brandSoft} 100%);border-radius:14px;border:1px solid ${shade(brand, 0.85)};"><tr>
        ${photo ? `<td valign="middle" style="padding:16px 0 16px 18px;"><img class="letter-photo" src="${esc(photo)}" width="58" height="58" alt="${nameLine}" style="width:58px;height:58px;border-radius:50%;object-fit:cover;display:block;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.08);" /></td>` : ''}
        <td valign="middle" style="padding:16px 20px;font-family:${FONT};">
          <div style="color:#0f172a;font-size:16px;font-weight:800;letter-spacing:-0.01em;">${nameLine}</div>
          ${id.practiceName ? `<div style="color:${brandDark};font-size:13px;font-weight:600;margin-top:3px;">${esc(id.practiceName)}</div>` : ''}
          ${contactBits.length ? `<div style="color:#475569;font-size:12px;margin-top:7px;">${contactBits.join(' &nbsp;&bull;&nbsp; ')}</div>` : ''}
        </td>
      </tr></table>
    </td></tr>`;

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="color-scheme" content="light only"/>${letterAnimStyles}</head>
<body style="margin:0;padding:0;background:linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);background-color:#f8fafc;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);background-color:#f8fafc;padding:28px 12px;">
    <tr><td align="center">
      <table class="letter-card" role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:18px;border:1px solid #e2e8f0;box-shadow:0 8px 30px rgba(15,23,42,0.08),0 2px 4px rgba(15,23,42,0.03);">
        ${letterhead}
        <tr><td style="padding:28px 36px 8px;font-family:${FONT};color:#334155;font-size:15px;line-height:1.8;">
          <div class="letter-body">
          ${bannerHtml(input)}
          ${bodyToHtml(body, links, input, brandDark)}
          </div>
        </td></tr>
        ${signature}
        <tr><td style="padding:22px 36px 26px;">${complianceHtml(input)}</td></tr>
      </table>
      ${pixelHtml(input)}
    </td></tr>
  </table>
</body></html>`;
}

/** 'branded' / 'card': the existing bold-header builder, with tracking + compliance injected. */
function renderCard(body: string, links: string[], input: RenderInput): string {
  const id = input.identity;
  // The builder escapes the message itself; we pass the resolved body and then
  // wrap URLs afterwards so tracking still applies.
  let html = buildBrandedOutreachEmail({ ...id, message: body });
  links.forEach((url, i) => {
    const escaped = esc(url).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp(escaped, 'g'), `<a href="${esc(hrefFor(url, i, input))}" target="_blank" style="color:${shade(clampHex(id.brandColor), -0.28)};text-decoration:underline;">${esc(displayUrl(url))}</a>`);
  });
  const marker = '<tr><td style="padding:16px 30px 24px;">';
  const footer = `<tr><td style="padding:16px 30px 24px;">${complianceHtml(input)}</td></tr>`;
  const idx = html.indexOf(marker);
  if (idx >= 0) {
    // Replace the builder's generic disclaimer row with the compliance footer.
    const end = html.indexOf('</td></tr>', idx);
    html = html.slice(0, idx) + footer + html.slice(end + '</td></tr>'.length);
  } else {
    html = html.replace('</body></html>', `${footer}</body></html>`);
  }
  const banner = bannerHtml(input);
  if (banner) html = html.replace('<tr><td style="padding:28px 30px 8px;">', `<tr><td style="padding:28px 30px 8px;">${banner}`);
  html = html.replace('</body></html>', `${pixelHtml(input)}</body></html>`);
  return html;
}

export function renderOutreachEmail(input: RenderInput): RenderedEmail {
  const ctx = buildMergeContext(input.contact, input.identity, input.local);
  const subj = resolveMergeFields(input.subject, ctx);
  const bod = resolveMergeFields(input.body, ctx);
  const body = bod.text.trim();
  const links = extractLinks(body);
  const layout: EmailLayout = input.layout === 'card' ? 'card' : 'letter';
  const format: EmailFormat = input.format === 'branded' ? 'branded' : 'plain';

  const html = format === 'plain'
    ? renderPlain(body, links, input)
    : layout === 'card'
      ? renderCard(body, links, input)
      : renderLetter(body, links, input);

  const text = [body, '', signatureText(input.identity), '', '—', complianceText(input)].join('\n');
  let subject = subj.text.trim();
  if (input.isTest) subject = `[TEST] ${subject}`;
  else if (input.sandboxTarget) subject = `[SANDBOX → ${input.sandboxTarget}] ${subject}`;

  return {
    subject,
    html,
    text,
    links,
    unresolved: Array.from(new Set([...subj.unresolved, ...bod.unresolved])),
    format,
    layout,
  };
}

// ---------------------------------------------------------------------------
// Lint (§7.5) — errors block, warnings inform
// ---------------------------------------------------------------------------

export interface EmailLint { errors: string[]; warnings: string[] }

const SPAMMY = /\b(free|guarantee|act now|limited time|100%|click here|winner|urgent|risk[- ]free|no obligation)\b/i;

export function lintEmail(args: { subject: string; body: string; unresolved?: string[]; links?: string[]; postalAddress?: string | null }): EmailLint {
  const errors: string[] = [];
  const warnings: string[] = [];
  const subject = args.subject.trim();
  const body = args.body.trim();
  if (!subject) errors.push('Add a subject line.');
  if (subject.length > SUBJECT_MAX) errors.push(`Subject is over ${SUBJECT_MAX} characters.`);
  if (!body) errors.push('The message is empty.');
  if (body.length > BODY_MAX_CHARS) errors.push(`Message is over ${BODY_MAX_CHARS} characters.`);
  if (args.unresolved?.length) errors.push(`Missing merge fields: ${args.unresolved.map((u) => `{{${u}}}`).join(', ')}. Add a fallback like {{first_name|there}} or fill the contact.`);
  const phi = validateLetter(body);
  for (const issue of phi.issues) {
    // Provider-to-provider introductions describe services ("medication management", "anxiety"),
    // which is not PHI. Those become a reminder; identifiers and visit confirmations still block.
    if (issue.type === 'clinical_reference' || issue.type === 'phi_detected') {
      warnings.push(`Mentions "${issue.match}". Fine when describing your services; never refer to a specific patient.`);
      continue;
    }
    const msg = `${issue.description}.${issue.suggestion ? ` ${issue.suggestion}` : ''}`;
    if (issue.severity === 'violation') errors.push(msg); else warnings.push(msg);
  }
  // US email law (CAN-SPAM): every outreach email carries the sender's postal address.
  if (!args.postalAddress) errors.push(SKIP_LABELS.no_address);
  const linkCount = (args.links || extractLinks(body)).length;
  if (linkCount > 3) warnings.push(`${linkCount} links — more than three links in a first introduction can trigger spam filters.`);
  const letters = subject.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 8 && letters === letters.toUpperCase()) warnings.push('Subject is all capitals; inboxes treat this as shouting.');
  if (/[!?]{2,}/.test(subject) || SPAMMY.test(subject)) warnings.push('Subject contains promotional wording or repeated punctuation.');
  if (SPAMMY.test(body)) warnings.push('Message contains wording commonly flagged as promotional.');
  const words = body.split(/\s+/).filter(Boolean).length;
  if (words > 0 && words < 40) warnings.push('Message is very short; introductions that explain who you help tend to get more replies.');
  if (words > 260) warnings.push('Message is long; two short paragraphs usually read better on a phone.');
  return { errors, warnings };
}
