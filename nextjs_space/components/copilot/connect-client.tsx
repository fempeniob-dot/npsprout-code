'use client';

// NP Sprout Copilot — browser extension download + device connection page.
// Issues a one-time connection token (shown once, copyable) and hands it to the
// extension's content script via window.postMessage so the user rarely has to
// paste anything. Also lists and disconnects previously connected browsers.
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Download, Link2, Check, Copy, Loader2, Puzzle } from 'lucide-react';

export const COPILOT_ZIP_PATH = '/downloads/npsprout-copilot-v0.1.0.zip';

type Device = { id: string; label: string | null; createdAt: string; lastUsedAt: string | null };

function fmt(d: string | null) {
  if (!d) return 'never';
  return new Date(d).toLocaleString('en-US', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }) + ' UTC';
}

export function CopilotConnectClient() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [issuing, setIssuing] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [extensionSeen, setExtensionSeen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/copilot/connect', { cache: 'no-store' });
      const data = await res.json();
      setDevices(data.devices || []);
    } catch {
      setError('Could not load connected browsers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // The extension's content script answers this ping when it is installed.
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.source !== window) return;
      const d = ev.data as { type?: string } | null;
      if (d?.type === 'NPSPROUT_COPILOT_EXTENSION_READY') setExtensionSeen(true);
      if (d?.type === 'NPSPROUT_COPILOT_TOKEN_SAVED') { setExtensionSeen(true); void load(); }
    };
    window.addEventListener('message', onMsg);
    window.postMessage({ type: 'NPSPROUT_COPILOT_PING' }, window.location.origin);
    return () => window.removeEventListener('message', onMsg);
  }, [load]);

  const connect = async () => {
    setIssuing(true); setError(null); setToken(null); setCopied(false);
    try {
      const label = typeof navigator !== 'undefined' ? navigator.userAgent.replace(/^.*?\((.*?)\).*$/, '$1').slice(0, 60) : 'Browser';
      const res = await fetch('/api/copilot/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ label }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not connect');
      setToken(data.token);
      window.postMessage({ type: 'NPSPROUT_COPILOT_TOKEN', token: data.token, server: window.location.origin }, window.location.origin);
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not connect');
    } finally {
      setIssuing(false);
    }
  };

  const copy = async () => {
    if (!token) return;
    try { await navigator.clipboard.writeText(token); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };

  const disconnect = async (id: string) => {
    await fetch(`/api/copilot/connect?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    void load();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">NP Sprout Copilot for Chrome</h1>
        <p className="mt-1 text-sm text-muted-foreground">A side panel that sees the page you are on, answers questions, and can fill forms and click through directory sites for you — pausing for your approval before anything is submitted.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Download className="h-4 w-4" /> 1. Install the extension</CardTitle>
          <CardDescription>Early access build — loaded manually until it is published on the Chrome Web Store.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <Button asChild>
            <a href={COPILOT_ZIP_PATH} download>Download extension (.zip)</a>
          </Button>
          <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Unzip the file somewhere you will keep it (Chrome loads it from that folder).</li>
            <li>Open <code className="rounded bg-muted px-1">chrome://extensions</code> and turn on <strong>Developer mode</strong> (top right).</li>
            <li>Click <strong>Load unpacked</strong> and choose the unzipped <code className="rounded bg-muted px-1">npsprout-copilot-extension</code> folder.</li>
            <li>Pin the NP Sprout Copilot icon, then click it (or press <kbd className="rounded border px-1">Ctrl/⌘ + Shift + K</kbd>) to open the side panel.</li>
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Link2 className="h-4 w-4" /> 2. Connect this browser</CardTitle>
          <CardDescription>
            {extensionSeen ? 'Extension detected on this page. Connecting will sign it in automatically.' : 'If the extension is installed, connecting signs it in automatically. Otherwise copy the key into the side panel settings.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <Button onClick={connect} disabled={issuing} variant={token ? 'outline' : 'default'}>
            {issuing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Puzzle className="mr-2 h-4 w-4" />}
            {token ? 'Create another key' : 'Connect this browser'}
          </Button>
          {token && (
            <div className="rounded-md border bg-muted/40 p-3">
              <p className="mb-2 text-xs text-muted-foreground">Your connection key — shown once. Paste it into the extension if it did not connect on its own.</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded bg-background px-2 py-1 text-xs">{token}</code>
                <Button size="sm" variant="outline" onClick={copy}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Server: <code>{typeof window !== 'undefined' ? window.location.origin : ''}</code></p>
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Connected browsers</CardTitle>
          <CardDescription>Disconnecting signs the extension out on that device immediately.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : devices.length === 0 ? (
            <p className="text-sm text-muted-foreground">No browsers connected yet.</p>
          ) : (
            <ul className="divide-y">
              {devices.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div>
                    <p className="font-medium">{d.label || 'Browser'}</p>
                    <p className="text-xs text-muted-foreground">Connected {fmt(d.createdAt)} · Last used {fmt(d.lastUsedAt)}</p>
                  </div>
                  <button type="button" className="text-xs text-muted-foreground underline-offset-2 hover:underline" onClick={() => disconnect(d.id)}>Disconnect</button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">The Copilot never types into password or card fields, never solves CAPTCHAs, and does not read pages on patient-record systems. You can stop it at any time with the Stop button.</p>
    </div>
  );
}
