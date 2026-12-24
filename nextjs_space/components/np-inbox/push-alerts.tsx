'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

/**
 * IN-07: "Alerts on this phone" — one text link that turns push alerts on or off for this browser.
 * Permission is requested only from the click. Handoffs and crisis messages are the only alerts sent.
 */

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type State = 'checking' | 'unsupported' | 'off' | 'on' | 'blocked' | 'busy';

export function PushAlertsToggle({ className = '' }: { className?: string }) {
  const [state, setState] = useState<State>('checking');
  const [publicKey, setPublicKey] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setState('unsupported');
      return;
    }
    try {
      const res = await fetch('/api/push/subscribe');
      const j = await res.json();
      setPublicKey(j.publicKey ?? null);
      if (!j.configured) {
        setState('unsupported');
        return;
      }
      if (Notification.permission === 'denied') {
        setState('blocked');
        return;
      }
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      const known = !!sub && (j.devices as { endpoint: string }[]).some((d) => d.endpoint === sub.endpoint);
      setState(known ? 'on' : 'off');
    } catch {
      setState('off');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const turnOn = async () => {
    if (!publicKey) return;
    setState('busy');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setState(perm === 'denied' ? 'blocked' : 'off');
        if (perm === 'denied') toast.error('Notifications are blocked for this site in your browser settings.');
        return;
      }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
      const res = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON() }) });
      if (!res.ok) throw new Error('save failed');
      setState('on');
      toast.success('Alerts are on for this phone. Sending a test now.');
      await fetch('/api/push/subscribe', { method: 'PATCH' });
    } catch (e) {
      console.error('[push] enable failed', e);
      toast.error('Could not turn alerts on here.');
      setState('off');
    }
  };

  const turnOff = async () => {
    setState('busy');
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState('off');
      toast.success('Alerts are off for this phone.');
    } catch (e) {
      console.error('[push] disable failed', e);
      setState('on');
    }
  };

  if (state === 'checking' || state === 'unsupported') return null;

  return (
    <div className={`flex items-center gap-1.5 text-xs text-muted-foreground ${className}`}>
      <span>Alerts on this phone:</span>
      {state === 'blocked' ? (
        <span title="Allow notifications for this site in your browser settings, then reload.">blocked in browser</span>
      ) : state === 'busy' ? (
        <span>working…</span>
      ) : state === 'on' ? (
        <>
          <span className="text-foreground">on</span>
          <span>·</span>
          <button onClick={turnOff} className="underline underline-offset-2 hover:text-foreground">
            Turn off
          </button>
        </>
      ) : (
        <button onClick={turnOn} className="underline underline-offset-2 hover:text-foreground" title="Get a notification on this device for handoffs and crisis messages">
          Turn on
        </button>
      )}
    </div>
  );
}
