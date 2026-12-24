'use client';

/**
 * Admin Stripe credentials editor.
 * Lets an admin paste the Stripe secret API key, the webhook signing secret and
 * the publishable key — no env change or redeploy needed. Secrets are sealed
 * server-side and never returned; the UI only ever shows a masked •••• last4.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  KeyRound, Webhook, CreditCard, Save, RefreshCw, CheckCircle2, AlertTriangle,
  Copy, Loader2, Pencil, X, ShieldCheck, ExternalLink,
} from 'lucide-react';

type FieldSource = 'db' | 'env' | 'none';
type Status = {
  configured: boolean;
  mode: 'live' | 'test' | null;
  updatedAt: string | null;
  webhookUrl: string;
  secretKey: { set: boolean; last4: string | null; source: FieldSource };
  webhookSecret: { set: boolean; last4: string | null; source: FieldSource };
  publishableKey: { set: boolean; value: string | null; source: FieldSource };
};

const ACCENT = '#23864f';
const INK = '#14362a';

function SourceBadge({ source }: { source: FieldSource }) {
  if (source === 'none') return null;
  const label = source === 'db' ? 'Saved here' : 'From environment';
  return (
    <span
      className="rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={source === 'db' ? { background: 'rgba(35,134,79,0.12)', color: ACCENT } : { background: 'rgba(0,0,0,0.06)', color: '#4b5563' }}
    >
      {label}
    </span>
  );
}

export default function BillingStripeClient() {
  const [status, setStatus] = useState<Status | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  // Edit buffers. `null` = not editing (showing masked value); string = editing.
  const [secretKey, setSecretKey] = useState<string | null>(null);
  const [webhookSecret, setWebhookSecret] = useState<string | null>(null);
  const [publishableKey, setPublishableKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/billing/stripe');
      if (!res.ok) throw new Error('load failed');
      const data = await res.json();
      setStatus(data.status as Status);
    } catch {
      toast.error('Could not load Stripe settings.');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    const payload: Record<string, unknown> = {};
    if (secretKey !== null) payload.secretKey = secretKey;
    if (webhookSecret !== null) payload.webhookSecret = webhookSecret;
    if (publishableKey !== null) payload.publishableKey = publishableKey;
    if (!Object.keys(payload).length) {
      toast.info('No changes to save.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/billing/stripe', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Save failed');
      setStatus(data.status as Status);
      setSecretKey(null);
      setWebhookSecret(null);
      setPublishableKey(null);
      toast.success('Stripe settings saved.');
    } catch (e: any) {
      toast.error(e?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      const res = await fetch('/api/admin/billing/stripe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data?.error || 'Connection failed');
      const name = data.account?.name ? ` — ${data.account.name}` : '';
      toast.success(`Connected to Stripe (${data.mode || 'unknown'} mode)${name}.`);
    } catch (e: any) {
      toast.error(e?.message || 'Could not connect to Stripe.');
    } finally {
      setTesting(false);
    }
  };

  const copyWebhookUrl = async () => {
    if (!status?.webhookUrl) return;
    try {
      await navigator.clipboard.writeText(status.webhookUrl);
      toast.success('Webhook URL copied.');
    } catch {
      toast.error('Could not copy.');
    }
  };

  const dirty = secretKey !== null || webhookSecret !== null || publishableKey !== null;

  if (!status) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6" style={{ color: INK }}>
      <header className="space-y-1">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Stripe</h1>
          {status.configured ? (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
              style={{ background: status.mode === 'live' ? 'rgba(22,163,74,0.12)' : 'rgba(234,179,8,0.14)', color: status.mode === 'live' ? '#15803d' : '#a16207' }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {status.mode === 'live' ? 'Live mode' : status.mode === 'test' ? 'Test mode' : 'Configured'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-xs font-medium text-gray-600">
              <AlertTriangle className="h-3.5 w-3.5" /> Not configured
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500">
          Add your Stripe API key and webhook signing secret. Saved here, they take effect immediately — no redeploy needed. Secrets are encrypted and never shown again.
        </p>
      </header>

      {/* Secret key */}
      <section className="rounded-2xl border border-black/5 bg-white/70 p-5 shadow-sm backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4" style={{ color: ACCENT }} />
            <h2 className="font-medium">Secret API key</h2>
          </div>
          <SourceBadge source={status.secretKey.source} />
        </div>
        {secretKey === null ? (
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-sm text-gray-600">
              {status.secretKey.set ? `•••• •••• ${status.secretKey.last4}` : 'Not set'}
            </span>
            <Button variant="outline" size="sm" onClick={() => setSecretKey('')}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" /> {status.secretKey.set ? 'Replace' : 'Add key'}
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Input
              autoFocus
              type="password"
              placeholder="sk_live_… or sk_test_…"
              value={secretKey}
              onChange={(e) => setSecretKey(e.target.value)}
              className="font-mono"
            />
            <Button variant="ghost" size="icon" onClick={() => setSecretKey(null)} title="Cancel">
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
      </section>

      {/* Webhook signing secret */}
      <section className="rounded-2xl border border-black/5 bg-white/70 p-5 shadow-sm backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Webhook className="h-4 w-4" style={{ color: ACCENT }} />
            <h2 className="font-medium">Webhook signing secret</h2>
          </div>
          <SourceBadge source={status.webhookSecret.source} />
        </div>
        {webhookSecret === null ? (
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-sm text-gray-600">
              {status.webhookSecret.set ? `•••• •••• ${status.webhookSecret.last4}` : 'Not set'}
            </span>
            <Button variant="outline" size="sm" onClick={() => setWebhookSecret('')}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" /> {status.webhookSecret.set ? 'Replace' : 'Add secret'}
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Input
              autoFocus
              type="password"
              placeholder="whsec_…"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              className="font-mono"
            />
            <Button variant="ghost" size="icon" onClick={() => setWebhookSecret(null)} title="Cancel">
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
        <div className="mt-4 rounded-xl bg-black/[0.03] p-3">
          <p className="mb-1.5 text-xs font-medium text-gray-500">Webhook endpoint URL (add this in your Stripe dashboard)</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-lg bg-white px-2.5 py-1.5 text-xs text-gray-700 ring-1 ring-black/5">
              {status.webhookUrl}
            </code>
            <Button variant="outline" size="sm" onClick={copyWebhookUrl}>
              <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy
            </Button>
          </div>
          <p className="mt-2 text-[11px] text-gray-400">
            Listen for checkout.session.completed and customer.subscription.* events.
          </p>
        </div>
      </section>

      {/* Publishable key */}
      <section className="rounded-2xl border border-black/5 bg-white/70 p-5 shadow-sm backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" style={{ color: ACCENT }} />
            <h2 className="font-medium">Publishable key <span className="font-normal text-gray-400">(optional)</span></h2>
          </div>
          <SourceBadge source={status.publishableKey.source} />
        </div>
        <Input
          type="text"
          placeholder="pk_live_… or pk_test_…"
          value={publishableKey !== null ? publishableKey : (status.publishableKey.value ?? '')}
          onChange={(e) => setPublishableKey(e.target.value)}
          className="font-mono"
        />
        <p className="mt-2 text-[11px] text-gray-400">Not secret — used by the browser checkout. Safe to leave blank if you only use hosted Checkout.</p>
      </section>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={saving || !dirty} style={{ background: ACCENT }}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Save changes
        </Button>
        <Button variant="outline" onClick={testConnection} disabled={testing || !status.secretKey.set}>
          {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
          Test connection
        </Button>
        <Button variant="ghost" onClick={load} disabled={saving}>
          <RefreshCw className="mr-2 h-4 w-4" /> Reload
        </Button>
        <a
          href="https://dashboard.stripe.com/apikeys"
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
        >
          Stripe dashboard <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
      {status.updatedAt && (
        <p className="text-[11px] text-gray-400">Last updated {new Date(status.updatedAt).toLocaleString()}</p>
      )}
    </div>
  );
}
