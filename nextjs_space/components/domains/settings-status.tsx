import 'server-only';

import { requireAdmin } from '@/lib/admin/auth';
import { domainSalesEnabled, domainSettingsPresence } from '@/lib/domains/config';

/** Authorization stays inside this component, not just its parent layout. */
export async function DomainSettingsStatus() {
  const { admin } = await requireAdmin();
  if (!admin) return null;
  const settings = domainSettingsPresence();
  return (
    <section className="mx-auto mt-8 w-full max-w-5xl rounded-[20px] border border-line bg-white p-5 shadow-soft sm:p-7" aria-labelledby="domain-settings-title" data-testid="domain-settings-status">
      <h2 id="domain-settings-title" className="font-display text-xl font-medium text-forest">Domain setup settings</h2>
      <p className="mt-2 text-sm text-ink-muted">
        Rollout is {domainSalesEnabled() ? 'on' : 'off'}. An exact practice allowlist is also required. Configuration presence does not confirm a provider connection.
      </p>
      <dl className="mt-5 divide-y divide-line">
        {settings.map(({ name, configured }) => (
          <div key={name} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="break-all font-mono text-xs text-forest">{name}</dt>
            <dd className="text-sm text-ink-muted">{configured ? 'Configured' : 'Not configured'}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-ink-muted">
        Values are never displayed. Manage these settings in the app’s server environment, not in chat. Purchasing and automatic hosting are not enabled in this foundation step.
      </p>
    </section>
  );
}
