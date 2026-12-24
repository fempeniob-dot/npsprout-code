'use client';

import { useState } from 'react';
import { CheckCircle2, Copy, Facebook, Globe, Instagram, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ACCENT, api, CHANNEL_LABEL, errorText, when, type AgentDetail, type Channel, type Setup } from './api';
import { ConfirmButton } from './confirm-button';

const ICON = { website: Globe, facebook: Facebook, instagram: Instagram };

function copy(text: string) {
  navigator.clipboard.writeText(text).then(() => toast.success('Copied'), () => toast.error('Could not copy'));
}

export function ChannelsTab({ agent, setup, onChanged }: { agent: AgentDetail; setup: Setup; onChanged: () => Promise<void> }) {
  return (
    <div className="space-y-6">
      <SetupPanel setup={setup} />
      {agent.channels.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {agent.channels.map((c) => <ChannelCard key={c.id} agentId={agent.id} channel={c} setup={setup} onChanged={onChanged} />)}
        </div>
      )}
      <AddChannel agentId={agent.id} metaReady={setup.metaAppSecret && setup.metaVerifyToken} onChanged={onChanged} />
    </div>
  );
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      {ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> : <XCircle className="h-4 w-4 text-red-500" aria-hidden />}
      <span>{label}: <strong>{ok ? 'configured' : 'not configured'}</strong></span>
    </li>
  );
}

function SetupPanel({ setup }: { setup: Setup }) {
  return (
    <section className="rounded-xl border bg-white p-6 shadow-sm">
      <h2 className="text-base font-semibold">Connection setup</h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        <Check ok={setup.metaAppSecret} label="Meta app secret (META_APP_SECRET)" />
        <Check ok={setup.metaVerifyToken} label="Webhook verify token (META_VERIFY_TOKEN)" />
        <Check ok={setup.ai} label="AI replies" />
        <Check ok={setup.emailAlerts} label="Hand-off email alerts" />
      </ul>
      <div className="mt-4 space-y-1.5">
        <Label>Meta webhook callback URL</Label>
        <div className="flex gap-2">
          <Input readOnly value={setup.webhookUrl} className="font-mono text-xs" />
          <Button type="button" variant="outline" size="icon" onClick={() => copy(setup.webhookUrl)} aria-label="Copy webhook URL"><Copy className="h-4 w-4" /></Button>
        </div>
      </div>
      <details className="mt-4 text-sm text-slate-700">
        <summary className="cursor-pointer font-medium">How to connect Facebook and Instagram</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>In the Meta App Dashboard, add the Messenger and Instagram products to the app.</li>
          <li>Set META_APP_SECRET (App settings → Basic) and a verify token of your choice as META_VERIFY_TOKEN in the app environment.</li>
          <li>Under Webhooks, paste the callback URL above and the same verify token. Subscribe the Page to <code>messages</code>, <code>messaging_postbacks</code> and <code>message_echoes</code>, and Instagram to <code>messages</code>.</li>
          <li>Generate a Page access token (or an Instagram token) and add the channel below. The token is encrypted and never shown again.</li>
          <li>Before real patients can use it, Meta must approve <code>pages_messaging</code> / <code>instagram_manage_messages</code> in App Review. Graph API {setup.graphVersion}.</li>
        </ol>
      </details>
    </section>
  );
}

function ChannelCard({ agentId, channel, setup, onChanged }: { agentId: string; channel: Channel; setup: Setup; onChanged: () => Promise<void> }) {
  const Icon = ICON[channel.kind];
  const base = `/api/admin/brand-voice/agents/${agentId}/channels/${channel.id}`;
  const [origins, setOrigins] = useState(channel.allowedOrigins.join('\n'));
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const snippet = channel.widgetKey ? `<script src="${setup.widgetScriptUrl}" data-key="${channel.widgetKey}" async></script>` : '';

  async function patch(body: Record<string, unknown>, success: string) {
    setBusy(true);
    try {
      await api(base, { method: 'PATCH', json: body });
      toast.success(success);
      if ('token' in body) setToken('');
      await onChanged();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  const active = channel.status === 'active';
  return (
    <section className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Icon className="h-5 w-5" style={{ color: ACCENT }} aria-hidden />
          <div>
            <div className="font-medium">{channel.name}</div>
            <div className="text-xs text-slate-500">{CHANNEL_LABEL[channel.kind]}{channel.externalId ? ` · ID ${channel.externalId}` : ''}{channel.kind === 'instagram' ? ` · ${channel.authMode === 'instagram' ? 'Instagram Login' : 'via Facebook Page'}` : ''}</div>
          </div>
        </div>
        <Badge variant={active ? 'default' : channel.status === 'error' ? 'destructive' : 'secondary'}>{channel.status}</Badge>
      </div>
      {channel.lastError && <p className="rounded-md bg-red-50 p-2 text-xs text-red-700">Last error: {channel.lastError}</p>}
      <p className="text-xs text-slate-500">Last message: {when(channel.lastEventAt)}</p>

      {channel.kind === 'website' ? (
        <>
          <div className="space-y-1.5">
            <Label>Paste this before &lt;/body&gt; on the practice website</Label>
            <div className="flex gap-2">
              <Textarea readOnly rows={2} value={snippet} className="font-mono text-xs" />
              <Button type="button" variant="outline" size="icon" onClick={() => copy(snippet)} aria-label="Copy embed code"><Copy className="h-4 w-4" /></Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`origins-${channel.id}`}>Allowed websites (one per line, empty = any site)</Label>
            <Textarea id={`origins-${channel.id}`} rows={2} value={origins} placeholder="https://www.practice.com" onChange={(e) => setOrigins(e.target.value)} />
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => patch({ allowedOrigins: origins.split(/\s+/).filter(Boolean) }, 'Allowed websites saved')}>Save allowed websites</Button>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-start gap-3">
            <Switch id={`tag-${channel.id}`} checked={channel.humanAgentTag} disabled={busy} onCheckedChange={(v) => patch({ humanAgentTag: v }, 'Saved')} />
            <Label htmlFor={`tag-${channel.id}`} className="text-sm font-normal">Staff may reply up to 7 days after the last message (HUMAN_AGENT tag — needs Meta approval). The bot always stays within 24 hours.</Label>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`token-${channel.id}`}>Replace access token</Label>
            <div className="flex gap-2">
              <Input id={`token-${channel.id}`} type="password" autoComplete="off" value={token} placeholder={channel.hasToken ? 'Token saved (hidden)' : 'Paste token'} onChange={(e) => setToken(e.target.value)} />
              <Button type="button" size="sm" variant="outline" disabled={busy || token.trim().length < 20} onClick={() => patch({ token: token.trim() }, 'Token verified and saved')}>Verify &amp; save</Button>
            </div>
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-2 border-t pt-3">
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => patch({ status: active ? 'disabled' : 'active' }, active ? 'Channel paused' : 'Channel enabled')}>
          {active ? 'Pause channel' : 'Enable channel'}
        </Button>
        <ConfirmButton
          title={`Remove ${channel.name}?`}
          description="Its conversations are deleted too. Messages that arrive afterwards are ignored."
          confirmLabel="Remove channel"
          onConfirm={async () => {
            try { await api(base, { method: 'DELETE' }); toast.success('Channel removed'); await onChanged(); } catch (error) { toast.error(errorText(error)); }
          }}
        >
          Remove
        </ConfirmButton>
      </div>
    </section>
  );
}

function AddChannel({ agentId, metaReady, onChanged }: { agentId: string; metaReady: boolean; onChanged: () => Promise<void> }) {
  const [kind, setKind] = useState<Channel['kind']>('website');
  const [name, setName] = useState('');
  const [origins, setOrigins] = useState('');
  const [token, setToken] = useState('');
  const [authMode, setAuthMode] = useState<'page' | 'instagram'>('page');
  const [externalId, setExternalId] = useState('');
  const [humanAgentTag, setHumanAgentTag] = useState(false);
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      const body = kind === 'website'
        ? { kind, name: name || 'Website chat', allowedOrigins: origins.split(/\s+/).filter(Boolean) }
        : kind === 'facebook'
          ? { kind, name: name || 'Facebook Page', token: token.trim(), humanAgentTag }
          : { kind, name: name || 'Instagram', token: token.trim(), authMode, externalId: externalId.trim() || undefined, humanAgentTag };
      const res = await api<{ account?: string }>(`/api/admin/brand-voice/agents/${agentId}/channels`, { json: body });
      toast.success(res.account ? `Connected to ${res.account}` : 'Channel added');
      setName(''); setOrigins(''); setToken(''); setExternalId('');
      await onChanged();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border bg-white p-6 shadow-sm">
      <h2 className="text-base font-semibold">Add a channel</h2>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Channel type">
        {(['website', 'facebook', 'instagram'] as const).map((k) => {
          const Icon = ICON[k];
          return (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${kind === k ? 'bg-emerald-50 font-medium' : 'bg-white'}`}
              style={kind === k ? { borderColor: ACCENT } : undefined}>
              <Icon className="h-4 w-4" aria-hidden /> {CHANNEL_LABEL[k]}
            </button>
          );
        })}
      </div>
      {kind !== 'website' && !metaReady && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">You can save the channel now, but incoming messages are rejected until META_APP_SECRET and META_VERIFY_TOKEN are set.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bv-ch-name">Label</Label>
          <Input id="bv-ch-name" value={name} maxLength={80} placeholder={CHANNEL_LABEL[kind]} onChange={(e) => setName(e.target.value)} />
        </div>
        {kind === 'website' && (
          <div className="space-y-1.5">
            <Label htmlFor="bv-ch-origins">Allowed websites (optional)</Label>
            <Textarea id="bv-ch-origins" rows={2} value={origins} placeholder="https://www.practice.com" onChange={(e) => setOrigins(e.target.value)} />
          </div>
        )}
        {kind === 'instagram' && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="bv-ch-auth">How it connects</Label>
              <select id="bv-ch-auth" className="h-10 w-full rounded-md border bg-white px-3 text-sm" value={authMode} onChange={(e) => setAuthMode(e.target.value as 'page' | 'instagram')}>
                <option value="page">Through the linked Facebook Page (Page token)</option>
                <option value="instagram">Instagram Login (Instagram token)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bv-ch-igid">Instagram account ID{authMode === 'page' ? '' : ' (optional)'}</Label>
              <Input id="bv-ch-igid" inputMode="numeric" value={externalId} placeholder="17841400000000000" onChange={(e) => setExternalId(e.target.value)} />
            </div>
          </>
        )}
        {kind !== 'website' && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="bv-ch-token">Access token</Label>
            <Input id="bv-ch-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Checked with Meta before saving, then encrypted" />
          </div>
        )}
      </div>
      {kind !== 'website' && (
        <div className="flex items-center gap-3">
          <Switch id="bv-ch-tag" checked={humanAgentTag} onCheckedChange={setHumanAgentTag} />
          <Label htmlFor="bv-ch-tag" className="text-sm font-normal">Allow staff replies up to 7 days (HUMAN_AGENT tag)</Label>
        </div>
      )}
      <Button type="button" loading={busy} disabled={kind !== 'website' && token.trim().length < 20} onClick={add} className="text-white" style={{ backgroundColor: ACCENT }}>
        {kind === 'website' ? 'Create website chat' : 'Verify token & connect'}
      </Button>
    </section>
  );
}
