// Branded outreach email templates for the AI Follow-Up Coach.
// Produces email-client-safe HTML (table-based, inline styles) using the NP's
// own practice branding: brand color, practice-name wordmark/monogram "logo",
// provider photo, specialty, tagline and a full contact signature.

export type OutreachBrand = {
  senderName: string;          // e.g. "Jane Doe"
  credentials?: string;        // e.g. "PMHNP-BC"
  practiceName?: string;       // e.g. "Family Therapy Center"
  specialty?: string;          // e.g. "Anxiety & ADHD"
  tagline?: string;
  phone?: string;
  website?: string;
  bookingLink?: string;
  photoUrl?: string;           // provider headshot
  logoUrl?: string;            // practice logo (overrides monogram badge)
  brandColor?: string;         // hex, e.g. "#6B46C1"
  socialLinks?: {              // optional social profiles for footer
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    twitter?: string;
    youtube?: string;
    tiktok?: string;
  };
};

export type OutreachEmailInput = OutreachBrand & {
  message: string;             // plain-text body (newlines preserved)
};

export const DEFAULT_BRAND = '#6B46C1';

export function clampHex(hex: string | undefined): string {
  if (!hex) return DEFAULT_BRAND;
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  return m ? `#${m[1].toLowerCase()}` : DEFAULT_BRAND;
}

// Shift a hex color lighter (amt > 0) or darker (amt < 0). amt in [-1, 1].
export function shade(hex: string, amt: number): string {
  const h = clampHex(hex).slice(1);
  const num = parseInt(h, 16);
  let r = (num >> 16) & 0xff;
  let g = (num >> 8) & 0xff;
  let b = num & 0xff;
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  r = Math.round((t - r) * p) + r;
  g = Math.round((t - g) * p) + g;
  b = Math.round((t - b) * p) + b;
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

// Relative luminance -> pick readable text color over a brand background.
export function textOn(hex: string): string {
  const h = clampHex(hex).slice(1);
  const num = parseInt(h, 16);
  const r = ((num >> 16) & 0xff) / 255;
  const g = ((num >> 8) & 0xff) / 255;
  const b = (num & 0xff) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.55 ? '#1f2937' : '#ffffff';
}

export function esc(s: string | undefined): string {
  if (!s) return '';
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initials(name: string | undefined, fallback: string | undefined): string {
  const src = (name && name.trim()) || (fallback && fallback.trim()) || '';
  if (!src) return 'NP';
  const parts = src.split(/\s+/).filter(Boolean);
  const chars = parts.slice(0, 2).map(p => p[0]).join('');
  return (chars || src.slice(0, 2)).toUpperCase();
}

export function normalizeUrl(url: string | undefined): string | null {
  if (!url) return null;
  const t = url.trim();
  if (!t) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

export function displayUrl(url: string | undefined): string {
  if (!url) return '';
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

/**
 * Elevated, fully branded HTML email using the NP's own practice branding.
 */
export function buildBrandedOutreachEmail(input: OutreachEmailInput): string {
  const brand = clampHex(input.brandColor);
  const brandDark = shade(brand, -0.28);
  const brandLight = shade(brand, 0.55);
  const brandSoft = shade(brand, 0.86);
  const brandUltraSoft = shade(brand, 0.94);
  const onBrand = textOn(brand);
  const onBrandSoft = onBrand === '#ffffff' ? 'rgba(255,255,255,0.82)' : 'rgba(31,41,55,0.72)';

  const senderName = esc(input.senderName || 'Your Provider');
  const creds = esc(input.credentials || '');
  const nameLine = creds ? `${senderName}, ${creds}` : senderName;
  const practiceName = esc(input.practiceName || '');
  const brandTitle = practiceName || senderName;
  const specialty = esc(input.specialty || '');
  const tagline = esc(input.tagline || '');
  const phone = esc(input.phone || '');
  const website = normalizeUrl(input.website);
  const websiteText = esc(displayUrl(input.website));
  const booking = normalizeUrl(input.bookingLink);
  const photo = normalizeUrl(input.photoUrl);
  const logo = normalizeUrl(input.logoUrl);
  const mono = esc(initials(input.practiceName, input.senderName));

  const bodyHtml = esc(input.message).replace(/\n/g, '<br/>');

  // CSS animations — progressive enhancement (Apple Mail, iOS, Gmail web, Outlook.com)
  const animationStyles = `
  <style>
    @keyframes fadeSlideIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
    @keyframes pulseGlow { 0%, 100% { box-shadow: 0 4px 20px rgba(0,0,0,0.08); } 50% { box-shadow: 0 8px 32px rgba(0,0,0,0.14); } }
    @keyframes gradientShift { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
    .email-card { animation: fadeSlideIn 0.6s ease-out, pulseGlow 4s ease-in-out infinite; }
    .email-header { animation: gradientShift 8s ease infinite; background-size: 200% 200% !important; }
    .email-body p { animation: fadeSlideIn 0.5s ease-out both; }
    .email-body p:nth-child(2) { animation-delay: 0.1s; }
    .email-body p:nth-child(3) { animation-delay: 0.2s; }
    .cta-btn { transition: transform 0.2s ease, box-shadow 0.2s ease; }
    .cta-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(0,0,0,0.18) !important; }
    .sig-photo { transition: transform 0.3s ease; }
    .sig-photo:hover { transform: scale(1.05); }
    .accent-line { animation: shimmer 3s ease-in-out infinite; background: linear-gradient(90deg, ${brand}, ${brandLight}, ${brand}); background-size: 200% 100%; }
    .social-icon { transition: transform 0.2s ease, background-color 0.2s ease; }
    .social-icon:hover { transform: scale(1.12); background-color: ${brand} !important; color: ${onBrand} !important; }
  </style>`;

  // Header "logo" lockup: uploaded/generated logo if present, else monogram badge.
  const logoBadge = logo ? `
    <td width="64" valign="middle" style="padding-right:14px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td
        align="center" valign="middle"
        style="background:#ffffff;border-radius:16px;padding:8px;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
        <img src="${esc(logo)}" alt="${brandTitle}" style="display:block;max-height:52px;max-width:168px;width:auto;height:auto;border-radius:10px;" />
      </td></tr></table>
    </td>` : '';
  const monogramBadge = logo ? '' : `
    <td width="56" valign="middle" style="padding-right:14px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td
        align="center" valign="middle"
        style="width:56px;height:56px;background:${onBrand === '#ffffff' ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.06)'};border-radius:16px;color:${onBrand};font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;letter-spacing:0.5px;backdrop-filter:blur(4px);">${mono}</td></tr></table>
    </td>`;

  const headerBlock = `
    <tr>
      <td class="email-header" style="background:linear-gradient(135deg, ${brand} 0%, ${shade(brand, -0.15)} 40%, ${brandDark} 100%);background-color:${brand};background-size:200% 200%;padding:30px 32px 28px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          ${logoBadge}${monogramBadge}
          <td valign="middle">
            <div style="color:${onBrand};font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:22px;font-weight:800;line-height:1.2;letter-spacing:-0.02em;">${brandTitle}</div>
            ${specialty ? `<div style="color:${onBrandSoft};font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;margin-top:5px;letter-spacing:0.3px;">${specialty}</div>` : `<div style="color:${onBrandSoft};font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;margin-top:5px;letter-spacing:0.3px;">Psychiatric Care</div>`}
          </td>
        </tr></table>
      </td>
    </tr>
    <tr><td style="height:4px;padding:0;"><div class="accent-line" style="height:4px;background:linear-gradient(90deg, ${brand}, ${brandLight}, ${brand});background-size:200% 100%;"></div></td></tr>`;

  const taglineBar = tagline ? `
    <tr>
      <td style="background:${brandUltraSoft};padding:12px 32px;">
        <div style="color:${brandDark};font-family:Georgia,'Times New Roman',serif;font-size:14px;font-style:italic;letter-spacing:0.2px;">"${tagline}"</div>
      </td>
    </tr>` : '';

  const bookingBtn = booking ? `
    <tr><td style="padding:8px 32px 28px;" align="center">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td
        class="cta-btn" align="center" bgcolor="${brand}" style="border-radius:12px;box-shadow:0 4px 14px ${shade(brand, 0.3)};">
        <a href="${esc(booking)}" target="_blank" style="display:inline-block;padding:14px 32px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;color:${onBrand};text-decoration:none;border-radius:12px;letter-spacing:0.3px;">Schedule a Quick Chat &rarr;</a>
      </td></tr></table>
    </td></tr>` : '';

  // Signature: optional photo + name/credentials + contact rows.
  const photoCell = photo ? `
    <td width="72" valign="top" style="padding-right:16px;">
      <img class="sig-photo" src="${esc(photo)}" width="66" height="66" alt="${senderName}" style="width:66px;height:66px;border-radius:50%;object-fit:cover;display:block;border:3px solid ${brandSoft};box-shadow:0 4px 12px rgba(0,0,0,0.10);" />
    </td>` : '';

  const contactBits: string[] = [];
  if (phone) contactBits.push(`<a href="tel:${esc(phone.replace(/[^+\d]/g, ''))}" style="color:#475569;text-decoration:none;">${phone}</a>`);
  if (website) contactBits.push(`<a href="${esc(website)}" target="_blank" style="color:${brandDark};text-decoration:none;font-weight:600;">${websiteText}</a>`);
  const contactLine = contactBits.length
    ? `<div style="color:#64748b;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;margin-top:6px;">${contactBits.join(' &nbsp;·&nbsp; ')}</div>`
    : '';

  // Social link icons
  const socials = input.socialLinks || {};
  const socialEntries: { label: string; url: string; icon: string }[] = [];
  if (socials.linkedin) socialEntries.push({ label: 'LinkedIn', url: socials.linkedin, icon: 'in' });
  if (socials.facebook) socialEntries.push({ label: 'Facebook', url: socials.facebook, icon: 'f' });
  if (socials.instagram) socialEntries.push({ label: 'Instagram', url: socials.instagram, icon: 'ig' });
  if (socials.twitter) socialEntries.push({ label: 'X', url: socials.twitter, icon: 'X' });
  if (socials.youtube) socialEntries.push({ label: 'YouTube', url: socials.youtube, icon: '▶' });
  if (socials.tiktok) socialEntries.push({ label: 'TikTok', url: socials.tiktok, icon: '♪' });
  const socialRow = socialEntries.length ? `
    <div style="margin-top:12px;">
      ${socialEntries.map(s => `<a class="social-icon" href="${esc(normalizeUrl(s.url) || '#')}" target="_blank" style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;border-radius:10px;background:${brandSoft};color:${brandDark};font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;text-decoration:none;margin-right:8px;" title="${esc(s.label)}">${s.icon}</a>`).join('')}
    </div>` : '';

  // Website banner
  const websiteBanner = website ? `
    <tr><td style="padding:4px 32px 18px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td
        style="background:linear-gradient(135deg, ${brandUltraSoft} 0%, ${brandSoft} 100%);border-radius:14px;padding:16px 22px;border:1px solid ${shade(brand, 0.8)};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td valign="middle">
            <div style="color:${brandDark};font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;font-weight:700;">Visit Our Practice</div>
            <div style="color:#64748b;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;margin-top:3px;">Learn more about our services and approach</div>
          </td>
          <td align="right" valign="middle">
            <a class="cta-btn" href="${esc(website)}" target="_blank" style="display:inline-block;padding:10px 20px;background:${brand};color:${onBrand};font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;text-decoration:none;border-radius:10px;box-shadow:0 2px 8px ${shade(brand, 0.4)};">Visit Website →</a>
          </td>
        </tr></table>
      </td></tr></table>
    </td></tr>` : '';

  const signatureBlock = `
    <tr><td style="padding:0 32px 8px;">
      <div style="border-top:2px solid ${brandSoft};padding-top:22px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          ${photoCell}
          <td valign="top">
            <div style="color:#0f172a;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;letter-spacing:-0.02em;">${nameLine}</div>
            ${practiceName ? `<div style="color:${brandDark};font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;font-weight:600;margin-top:4px;">${practiceName}</div>` : ''}
            ${specialty ? `<div style="color:#64748b;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;margin-top:4px;font-style:italic;">${specialty}</div>` : ''}
            ${contactLine}
            ${socialRow}
          </td>
        </tr></table>
      </div>
    </td></tr>`;

  // Logo footer strip
  const logoFooter = logo ? `
    <tr><td align="center" style="padding:18px 32px 10px;border-top:1px solid #f1f5f9;">
      <img src="${esc(logo)}" alt="${brandTitle}" style="max-height:36px;max-width:140px;width:auto;height:auto;opacity:0.6;" />
    </td></tr>` : '';

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="color-scheme" content="light only"/>${animationStyles}</head>
<body style="margin:0;padding:0;background:linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);background-color:#f1f5f9;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);background-color:#f1f5f9;padding:32px 12px;">
    <tr><td align="center">
      <table class="email-card" role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 12px 40px rgba(15,23,42,0.10),0 2px 6px rgba(15,23,42,0.04);">
        ${headerBlock}
        ${taglineBar}
        <tr><td style="padding:30px 32px 12px;">
          <div class="email-body" style="color:#334155;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.85;">${bodyHtml}</div>
        </td></tr>
        ${bookingBtn}
        ${websiteBanner}
        ${signatureBlock}
        ${logoFooter}
        <tr><td style="padding:16px 32px 26px;">
          <div style="color:#94a3b8;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;line-height:1.6;text-align:center;">This is a professional referral introduction from ${nameLine}${practiceName ? ` at ${practiceName}` : ''}.<br/>If this reached you in error, please disregard.</div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

/**
 * Plain, minimal HTML wrapper (used when the NP opts out of branded design).
 */
export function buildSimpleOutreachEmail(input: OutreachEmailInput): string {
  const senderName = esc(input.senderName || 'A PMHNP');
  const practiceName = esc(input.practiceName || '');
  const bodyHtml = esc(input.message).replace(/\n/g, '<br/>');
  return `
    <div style="max-width:600px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
      <div style="padding:24px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;">
        <div style="white-space:pre-wrap;color:#334155;line-height:1.7;font-size:14px;">${bodyHtml}</div>
      </div>
      <div style="padding:14px 4px 0;text-align:center;">
        <p style="color:#94a3b8;font-size:11px;margin:0;">Sent by ${senderName}${practiceName ? ` &middot; ${practiceName}` : ''}</p>
      </div>
    </div>`;
}
