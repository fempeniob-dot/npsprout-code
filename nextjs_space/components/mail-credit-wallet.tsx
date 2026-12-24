'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, RefreshCw } from 'lucide-react';
import { MAIL_CREDIT_PACKAGES, MAIL_PER_DIEM_NOTE, MAIL_CREDIT_DESCRIPTION, mailMoney } from '@/lib/mail/credit-catalog';

type Wallet = { purchased: number; included: number; pending: number; used: number; plan: string; renewsAt: string | null };
type Transaction = { id: string; amount: number; type: string; description: string; createdAt: string };
type Purchase = { id: string; status: string; credits: number; amountCents: number };
type Data = { wallet: Wallet; transactions: Transaction[]; purchases: Purchase[]; checkoutReady: boolean; checkoutTest: boolean };
export function MailCreditWallet({ purchaseId, cancelled = false }: { purchaseId?: string; cancelled?: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const purchaseKeys = useRef<Record<string, string>>({});
  const inFlight = useRef(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await fetch(`/api/cards/credits${purchaseId ? `?purchase=${encodeURIComponent(purchaseId)}` : ''}`, { cache: 'no-store' });
      const body = await r.json(); if (!r.ok) throw new Error(body.error || 'Unable to load credits.'); setData(body);
    } catch (e) { console.error('[Mail wallet] Balance load failed', e); setError(e instanceof Error ? e.message : 'Unable to load credits.'); }
    finally { setLoading(false); }
  }, [purchaseId]);
  useEffect(() => { load(); }, [load]);
  const buy = async (id: string) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(id); setError('');
    try {
      const requestKey = purchaseKeys.current[id] ||= crypto.randomUUID();
      const r = await fetch('/api/cards/credits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ packageId: id, requestKey }) });
      const body = await r.json(); if (!r.ok || !body.url) throw new Error(body.error || 'Checkout unavailable.');
      window.location.assign(body.url);
    } catch (e) { console.error('[Mail wallet] Checkout unavailable', e); setError(e instanceof Error ? e.message : 'Checkout unavailable.'); }
    finally { inFlight.current = false; setBusy(''); }
  };
  const purchase = data?.purchases.find(p => p.id === purchaseId);
  const date = (v: string) => new Date(v).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
  return <div className="space-y-6" data-testid="mail-credit-wallet">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-2xl font-semibold tracking-tight">Handwritten mail credits</h3><p className="mt-2 max-w-2xl text-sm text-muted-foreground">{MAIL_CREDIT_DESCRIPTION}</p></div><Button variant="outline" onClick={load} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh balance</Button></div>
    {error && <p role="alert" className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
    {cancelled && <p role="status" className="rounded-lg bg-muted p-4 text-sm">Checkout was closed. No credits are added unless payment is confirmed.</p>}
    {purchaseId && data && <p role="status" className="rounded-lg bg-muted p-4 text-sm">{purchase?.status === 'paid' ? `Payment confirmed. ${purchase.credits} credits were added once.` : purchase?.status === 'test_paid' ? 'Test payment recorded. No spendable mail credits were added.' : purchase?.status === 'pending' ? 'Waiting for payment confirmation. Refresh your balance shortly; returning here does not add credits.' : purchase ? 'This checkout was not completed. You can choose a package below.' : 'No purchase was found for this account.'}</p>}
    {loading && !data ? <div className="flex items-center gap-2 py-8 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Loading your wallet…</div> : data && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[
        ['Included available', data.wallet.included, data.wallet.renewsAt ? `Resets ${date(data.wallet.renewsAt)} (UTC); no rollover` : 'One-time Free welcome allowance'],
        ['Purchased available', data.wallet.purchased, 'Never expire; existing balances preserved'],
        ['Pending sends', data.wallet.pending, 'Reserved; not available for another send'],
        ['Confirmed credit sends', data.wallet.used, 'Since the credit-wallet launch; excludes tests'],
      ].map(([label, value, detail]) => <Card key={label}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="my-2 text-3xl font-semibold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{detail}</p></CardContent></Card>)}</div>
      <Card><CardHeader><CardTitle className="text-lg">Buy prepaid mail packages*</CardTitle></CardHeader><CardContent>
        <p className="mb-4 text-sm text-muted-foreground">$3.72 USD per credit. Available on Free and Pro. One-time purchase; no subscription change.</p>
        {!data.checkoutReady && <p role="status" className="mb-4 rounded-lg bg-muted p-3 text-sm">Payments are awaiting setup. Packages are shown for reference; purchases are unavailable and no credits will be added.</p>}
        {data.checkoutTest && data.checkoutReady && <p className="mb-4 rounded-lg bg-muted p-3 text-sm">Payment test mode: checkout does not add spendable credits.</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{MAIL_CREDIT_PACKAGES.map(pkg => <div key={pkg.id} className="rounded-xl border p-4"><h4 className="font-semibold">{pkg.credits} credits</h4><p className="my-2 text-xl font-semibold">{mailMoney(pkg.priceCents)} <span className="text-xs font-normal text-muted-foreground">USD</span></p><Button className="mt-2 w-full" disabled={!data.checkoutReady || !!busy} onClick={() => buy(pkg.id)}>{busy === pkg.id ? <Loader2 className="h-4 w-4 animate-spin" /> : `Buy ${pkg.credits}`}</Button></div>)}</div>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{MAIL_PER_DIEM_NOTE}</p>
      </CardContent></Card>
      <div className="flex flex-wrap gap-3"><Button asChild><Link href="/referrals?tab=postcards">Write a handwritten introduction</Link></Button><Button asChild variant="outline"><Link href="/pricing">Compare Free and Pro</Link></Button></div>
      <Card><CardHeader><CardTitle className="text-lg">Credit activity</CardTitle></CardHeader><CardContent>{data.transactions.length ? <ul className="divide-y">{data.transactions.map(tx => <li key={tx.id} className="flex items-start justify-between gap-4 py-3"><div><p className="text-sm">{tx.description}</p><p className="mt-1 text-xs text-muted-foreground">{date(tx.createdAt)} · {tx.type}</p></div><span className="shrink-0 text-sm font-semibold tabular-nums">{tx.amount > 0 ? '+' : ''}{tx.amount}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">No purchased-credit activity yet. Included sends are tracked in your mail history.</p>}</CardContent></Card>
    </>}
  </div>;
}
