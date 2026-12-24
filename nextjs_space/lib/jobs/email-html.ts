/** Minimal, inbox-safe HTML wrapper shared by the scheduled job emails. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function emailShell(args: {
  heading: string;
  intro: string;
  sections: { title: string; items: string[] }[];
  cta: { label: string; href: string };
  settingsUrl: string;
}): string {
  const sections = args.sections
    .filter((s) => s.items.length > 0)
    .map(
      (s) => `
      <h3 style="margin:24px 0 8px;font-size:15px;color:#0f172a">${escapeHtml(s.title)}</h3>
      <ul style="margin:0;padding-left:18px;color:#334155;font-size:14px;line-height:1.6">
        ${s.items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}
      </ul>`,
    )
    .join('');

  return `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px">
    <div style="background:#ffffff;border-radius:12px;padding:28px 28px 24px;box-shadow:0 1px 3px rgba(15,23,42,.08)">
      <p style="margin:0 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#64748b">NP Sprout</p>
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a">${escapeHtml(args.heading)}</h1>
      <p style="margin:0;font-size:15px;line-height:1.6;color:#334155">${escapeHtml(args.intro)}</p>
      ${sections}
      <p style="margin:28px 0 0">
        <a href="${args.cta.href}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:8px">${escapeHtml(args.cta.label)}</a>
      </p>
    </div>
    <p style="margin:16px 0 0;font-size:12px;color:#94a3b8;text-align:center">
      You are receiving this because you have an NP Sprout account.
      <a href="${args.settingsUrl}" style="color:#64748b">Turn off in Settings → Notifications</a>
    </p>
  </div>
</body></html>`;
}
