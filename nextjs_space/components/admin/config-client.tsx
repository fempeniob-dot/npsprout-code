'use client';

import { useState, useEffect, Suspense, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Settings, Mail, Globe, Shield, Key, CheckCircle2, XCircle,
  RefreshCw, Bell, Save, Zap, ScrollText, Search
} from 'lucide-react';
import { toast } from 'sonner';
import { LANDING_VARIANT_LABELS } from '@/lib/landing-variant';
import { AUDIT_ACTION_LABEL } from '@/lib/admin/audit';
import { AdminTriggersClient } from '@/components/admin/triggers-client';
import { EnrichmentAdminCard } from '@/components/admin/enrichment-admin-card';

type SettingsTab = 'configuration' | 'triggers' | 'audit';
const TABS: Array<{ id: SettingsTab; label: string; icon: any; hint: string }> = [
  { id: 'configuration', label: 'Configuration', icon: Settings, hint: 'Feature flags, limits, integrations' },
  { id: 'triggers', label: 'Triggers', icon: Zap, hint: 'Automated behavior rules' },
  { id: 'audit', label: 'Audit log', icon: ScrollText, hint: 'Who changed what, when' },
];
function isTab(v: string | null): v is SettingsTab {
  return v === 'configuration' || v === 'triggers' || v === 'audit';
}

interface ConfigData {
  configs: Record<string, Array<{ key: string; value: any; label: string | null }>>;
  apiStatus: Record<string, boolean>;
  notifications: Array<{ key: string; id: string }>;
}

const CATEGORY_META: Record<string, { label: string; icon: any; description: string }> = {
  reengagement: { label: 'Re-engagement Emails', icon: Mail, description: 'Automated email sequences for inactive users' },
  market_scan: { label: 'Market Scanning', icon: Globe, description: 'Weekly local market intelligence scans' },
  pt_freshness: { label: 'PT Freshness', icon: RefreshCw, description: 'Psychology Today profile refresh reminders' },
  gbp_posts: { label: 'GBP Posts', icon: Settings, description: 'Google Business Profile post generation' },
  thanksio: { label: 'Thanks.io Mail', icon: Mail, description: 'Physical handwritten letter sending' },
  apify: { label: 'Apify Scraping', icon: Globe, description: 'Competitor intelligence via PT directory scraping' },
  limits: { label: 'Plan Limits', icon: Shield, description: 'Free tier usage restrictions' },
  landing: { label: 'Homepage Variant', icon: Globe, description: "Which homepage visitors see: 'ownership' (B, the simplified page), 'original' (A1, the original page), 'original-enhanced' (A2, the original copy in the redesigned layout), or 'split' (50/50 A1 vs B, pinned per visitor for 90 days). Open /?v=original, /?v=original-enhanced or /?v=ownership while signed out to get the floating switch and flip between them." },
  release: { label: 'Release Mode', icon: Shield, description: 'Focused release: only Website Builder, Referral Network and Academy are live; other tools show "coming soon" screens. Turn off to unlock every tool.' },
};

interface VariantStats {
  mode: string;
  since: string;
  exposures: Record<string, number>;
  signups: Record<string, number>;
}

function LandingVariantStats() {
  const [stats, setStats] = useState<VariantStats | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch('/api/admin/landing-variant-stats')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setStats)
      .catch((e) => { console.error('variant stats failed', e); setFailed(true); });
  }, []);
  if (failed) return <p className="mb-4 text-xs text-gray-400">Split-test stats unavailable right now.</p>;
  if (!stats) return <p className="mb-4 text-xs text-gray-400">Loading split-test stats…</p>;
  const rate = (v: string) => {
    const e = stats.exposures[v] || 0;
    const s = stats.signups[v] || 0;
    return e > 0 ? `${((s / e) * 100).toFixed(1)}%` : '—';
  };
  return (
    <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
      {(['ownership', 'original', 'original-enhanced'] as const).map((v) => (
        <div key={v} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-800">{LANDING_VARIANT_LABELS[v]} <span className="font-normal text-gray-400">({v})</span></span>
            <a href={`/?v=${v}`} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-[#23864f] hover:underline">Preview ↗</a>
          </div>
          <div className="mt-1 text-xs text-gray-500">
            {stats.exposures[v] || 0} homepage visits · {stats.signups[v] || 0} signups · {rate(v)} conversion
          </div>
        </div>
      ))}
      <p className="text-[11px] text-gray-400 sm:col-span-3">
        Last 90 days. Visits count one exposure per visitor session; signups are attributed to the variation the visitor signed up from. Exposure tracking started with this release, so earlier traffic is not included.
      </p>
    </div>
  );
}

/** Settings shell: Configuration | Triggers | Audit log, deep-linkable via ?tab= */
export function AdminConfigClient() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-gray-400">Loading settings...</div>}>
      <SettingsShell />
    </Suspense>
  );
}

function SettingsShell() {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get('tab');
  const tab: SettingsTab = isTab(raw) ? raw : 'configuration';

  const setTab = useCallback((next: SettingsTab) => {
    const sp = new URLSearchParams(params.toString());
    if (next === 'configuration') sp.delete('tab'); else sp.set('tab', next);
    const qs = sp.toString();
    router.replace(`/admin/config${qs ? `?${qs}` : ''}`, { scroll: false });
  }, [params, router]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Configuration, automated triggers and the admin audit log — all in one place.</p>
      </div>

      <div role="tablist" aria-label="Settings sections" className="flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              id={`settings-tab-${t.id}`}
              aria-selected={active}
              aria-controls={`settings-panel-${t.id}`}
              title={t.hint}
              onClick={() => setTab(t.id)}
              className={`flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors ${
                active ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:bg-white/60 hover:text-gray-900'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-[#23864f]' : 'text-gray-400'}`} aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`settings-panel-${tab}`} aria-labelledby={`settings-tab-${tab}`}>
        {tab === 'configuration' && <ConfigurationPanel />}
        {tab === 'triggers' && <AdminTriggersClient embedded />}
        {tab === 'audit' && <AuditLogPanel />}
      </div>
    </div>
  );
}

interface AuditRow {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  summary: string;
  createdAt: string;
}

function AuditLogPanel() {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [actions, setActions] = useState<Array<{ action: string; count: number }>>([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const sp = new URLSearchParams();
    if (filter) sp.set('action', filter);
    if (q.trim()) sp.set('q', q.trim());
    const handle = setTimeout(() => {
      fetch(`/api/admin/audit?${sp.toString()}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d) => {
          if (cancelled) return;
          setRows(d.rows || []);
          setActions(d.actions || []);
          setTotal(d.total || 0);
          setFailed(false);
        })
        .catch((e) => { console.error('audit log failed', e); if (!cancelled) setFailed(true); });
    }, q ? 250 : 0);
    return () => { cancelled = true; clearTimeout(handle); };
  }, [filter, q]);

  const groups = Array.from(new Set(actions.map((a) => a.action.split('.')[0]))).sort();

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-[#23864f]" aria-hidden="true" /> Admin audit log
            </CardTitle>
            <p className="mt-1 text-xs text-gray-500">Every admin change to listings, users, triggers and settings. {total > 0 ? `${total} matching entries.` : ''}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="audit-filter">Filter by area</label>
            <select
              id="audit-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="h-11 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700"
            >
              <option value="">All areas</option>
              {groups.map((g) => <option key={g} value={g}>{g.charAt(0).toUpperCase() + g.slice(1)}</option>)}
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <label className="sr-only" htmlFor="audit-search">Search audit log</label>
              <Input id="audit-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search summary, email, id" className="h-11 w-56 pl-9 text-sm" />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {failed ? (
          <p className="py-10 text-center text-sm text-gray-500">Could not load the audit log right now.</p>
        ) : rows === null ? (
          <p className="py-10 text-center text-sm text-gray-400">Loading audit log…</p>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center">
            <ScrollText className="mx-auto h-8 w-8 text-gray-300" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-gray-700">{filter || q ? 'No entries match this filter.' : 'No admin actions yet.'}</p>
            <p className="mt-1 text-xs text-gray-500">{filter || q ? 'Try another area or clear the search.' : 'Changes to listings, user roles or plans, triggers and settings will appear here automatically.'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-gray-500">
                  <th className="py-2 pr-4 font-medium">When</th>
                  <th className="py-2 pr-4 font-medium">Who</th>
                  <th className="py-2 pr-4 font-medium">Action</th>
                  <th className="py-2 pr-4 font-medium">Details</th>
                  <th className="py-2 font-medium">Target</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-gray-100 align-top">
                    <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{formatWhen(r.createdAt)}</td>
                    <td className="py-2.5 pr-4 text-gray-700">{r.adminEmail}</td>
                    <td className="py-2.5 pr-4"><Badge variant="outline" className="font-normal">{AUDIT_ACTION_LABEL[r.action] || r.action}</Badge></td>
                    <td className="py-2.5 pr-4 text-gray-800">{r.summary}</td>
                    <td className="py-2.5 font-mono text-xs text-gray-500">{r.targetType}{r.targetId ? ` · ${r.targetId.slice(0, 8)}` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Bangkok' });
}

function ConfigurationPanel() {
  const [data, setData] = useState<ConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editValues, setEditValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const fetchConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/config');
      const d = await res.json();
      setData(d);
      // Initialize edit values
      const vals: Record<string, any> = {};
      Object.values(d.configs || {}).flat().forEach((c: any) => {
        vals[c.key] = c.value;
      });
      setEditValues(vals);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchConfig(); }, []);

  const saveConfig = async (key: string, overrideValue?: any) => {
    setSaving(key);
    try {
      const value = overrideValue !== undefined ? overrideValue : editValues[key];
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value }),
      });
      if (res.ok) toast.success('Setting saved');
      else toast.error('Failed to save');
    } catch (e) {
      toast.error('Error saving');
    } finally {
      setSaving(null);
    }
  };

  if (loading) return <div className="py-20 text-center text-gray-400">Loading configuration...</div>;
  if (!data) return <div className="py-20 text-center text-gray-400">Failed to load</div>;

  return (
    <div className="space-y-6">
      {/* API Status */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Key className="h-4 w-4 text-[#23864f]" /> API Integration Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {Object.entries(data.apiStatus).map(([name, active]) => (
              <div key={name} className="flex items-center gap-2 p-3 rounded-lg bg-gray-50">
                {active
                  ? <CheckCircle2 className="h-4 w-4 text-green-500" />
                  : <XCircle className="h-4 w-4 text-red-400" />
                }
                <div>
                  <div className="text-sm font-medium capitalize">{name.replace(/([A-Z])/g, ' $1')}</div>
                  <div className="text-xs text-gray-500">
                    {name === 'inboundMailLive'
                      ? (active ? 'First real message received' : 'Waiting for first real message')
                      : (active ? 'Connected' : 'Not configured')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Find contact details (enrichment) */}
      <EnrichmentAdminCard />

      {/* Config Categories */}
      {Object.entries(data.configs).map(([category, items]) => {
        const meta = CATEGORY_META[category] || { label: category, icon: Settings, description: '' };
        const Icon = meta.icon;
        return (
          <Card key={category}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Icon className="h-4 w-4 text-[#23864f]" />
                {meta.label}
              </CardTitle>
              {meta.description && (
                <p className="text-xs text-gray-400">{meta.description}</p>
              )}
            </CardHeader>
            <CardContent>
              {category === 'landing' && <LandingVariantStats />}
              <div className="space-y-4">
                {items.map((item) => (
                  <div key={item.key} className="flex items-center gap-4">
                    <div className="flex-1">
                      <label className="text-sm font-medium text-gray-700">{item.label || item.key}</label>
                      <div className="text-xs text-gray-400 font-mono">{item.key}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {typeof editValues[item.key] === 'boolean' ? (
                        <button
                          onClick={() => {
                            const newVal = !editValues[item.key];
                            setEditValues(prev => ({ ...prev, [item.key]: newVal }));
                            // Auto-save toggles
                            fetch('/api/admin/config', {
                              method: 'PUT',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ key: item.key, value: newVal }),
                            }).then(r => {
                              if (r.ok) toast.success('Saved');
                            });
                          }}
                          role="switch"
                          aria-checked={!!editValues[item.key]}
                          aria-label={`${item.label || item.key}: ${editValues[item.key] ? 'on' : 'off'}`}
                          className={`relative w-11 h-6 rounded-full transition-colors before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-[''] ${
                            editValues[item.key] ? 'bg-[#23864f]' : 'bg-gray-300'
                          }`}
                        >
                          <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                            editValues[item.key] ? 'translate-x-5' : ''
                          }`} />
                        </button>
                      ) : typeof editValues[item.key] === 'number' ? (
                        <>
                          <Input
                            type="number"
                            className="w-24 text-sm"
                            value={editValues[item.key]}
                            onChange={(e) => setEditValues(prev => ({ ...prev, [item.key]: Number(e.target.value) }))}
                          />
                          <Button
                            size="sm" variant="outline"
                            disabled={saving === item.key}
                            onClick={() => saveConfig(item.key)}
                            aria-label={`Save ${item.label || item.key}`}
                            title="Save"
                            className="min-h-[44px] min-w-[44px]"
                          >
                            <Save className="h-3 w-3" aria-hidden="true" />
                          </Button>
                        </>
                      ) : Array.isArray(editValues[item.key]) ? (
                        <>
                          <Input
                            className="w-40 text-sm"
                            value={editValues[item.key]?.join(', ')}
                            onChange={(e) => {
                              const arr = e.target.value.split(',').map(v => {
                                const n = Number(v.trim());
                                return isNaN(n) ? v.trim() : n;
                              });
                              setEditValues(prev => ({ ...prev, [item.key]: arr }));
                            }}
                          />
                          <Button
                            size="sm" variant="outline"
                            disabled={saving === item.key}
                            onClick={() => saveConfig(item.key)}
                            aria-label={`Save ${item.label || item.key}`}
                            title="Save"
                            className="min-h-[44px] min-w-[44px]"
                          >
                            <Save className="h-3 w-3" aria-hidden="true" />
                          </Button>
                        </>
                      ) : (editValues[item.key] !== null && typeof editValues[item.key] === 'object') ? (
                        <>
                          <textarea
                            className="w-72 text-xs font-mono rounded-md border border-input bg-background px-2 py-1.5 min-h-[88px]"
                            value={typeof editValues[item.key] === 'string' ? editValues[item.key] : JSON.stringify(editValues[item.key], null, 2)}
                            onChange={(e) => setEditValues(prev => ({ ...prev, [item.key]: e.target.value }))}
                            aria-label={`${item.label || item.key} (JSON)`}
                            spellCheck={false}
                          />
                          <Button
                            size="sm" variant="outline"
                            disabled={saving === item.key}
                            onClick={() => {
                              const raw = editValues[item.key];
                              let parsed = raw;
                              if (typeof raw === 'string') {
                                try {
                                  parsed = JSON.parse(raw);
                                } catch {
                                  toast.error('Invalid JSON — not saved');
                                  return;
                                }
                                setEditValues(prev => ({ ...prev, [item.key]: parsed }));
                              }
                              saveConfig(item.key, parsed);
                            }}
                            aria-label={`Save ${item.label || item.key}`}
                            title="Save"
                            className="min-h-[44px] min-w-[44px]"
                          >
                            <Save className="h-3 w-3" aria-hidden="true" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Input
                            className="w-40 text-sm"
                            value={editValues[item.key] || ''}
                            onChange={(e) => setEditValues(prev => ({ ...prev, [item.key]: e.target.value }))}
                          />
                          <Button
                            size="sm" variant="outline"
                            disabled={saving === item.key}
                            onClick={() => saveConfig(item.key)}
                            aria-label={`Save ${item.label || item.key}`}
                            title="Save"
                            className="min-h-[44px] min-w-[44px]"
                          >
                            <Save className="h-3 w-3" aria-hidden="true" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Notifications */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#23864f]" /> Registered Notification Types
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {data.notifications.map(n => (
              <div key={n.key} className="flex items-center gap-2 p-2 rounded bg-gray-50">
                <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{n.key.replace('NOTIF_ID_', '').replace(/_/g, ' ')}</div>
                  <div className="text-xs text-gray-400 font-mono truncate">{n.id}</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
