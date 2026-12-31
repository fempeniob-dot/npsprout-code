'use client';
// The boxes that ask first. The safe choice is the filled button, has the focus, and is what Escape does.
import { useState, type MutableRefObject, type ReactNode, type RefObject } from 'react';
import { PILL_GO, PILL_QUIET } from '@/components/ai-team/change-card';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { SETTINGS } from '@/lib/ai-team/builder-words';
import type { DeleteAnswer, SettingsView } from '@/lib/website-workspace/contract';
import { Field, ROW, send } from './parts';

export const SAFE = `${PILL_GO} mt-0 h-auto hover:text-white sm:mt-0 max-sm:w-full`, OTHER = `${PILL_QUIET} max-sm:w-full`;

/** `back` is the button that opened the box. It gets the focus again unless `skipBack` is set. */
export function Box({ title, back, skipBack, initialFocus, locked = false, onClose, children }: {
  title: string; back: RefObject<HTMLButtonElement | null>; skipBack?: MutableRefObject<boolean>;
  initialFocus?: RefObject<HTMLElement | null>; locked?: boolean; onClose: () => void; children: ReactNode;
}) {
  return <AlertDialog open onOpenChange={open => { if (!open && !locked) onClose(); }}>
    <AlertDialogContent data-agent-private=""
      onEscapeKeyDown={event => { if (locked) event.preventDefault(); }}
      onOpenAutoFocus={initialFocus ? event => { event.preventDefault(); initialFocus.current?.focus(); } : undefined}
      onCloseAutoFocus={event => { event.preventDefault(); if (!skipBack?.current) back.current?.focus(); else skipBack.current = false; }}
      className="max-h-[92dvh] w-[calc(100%-32px)] max-w-[460px] gap-3.5 overflow-y-auto !rounded-[20px] bg-white p-5 text-[16px] text-[#2b2824] sm:p-6">
      <AlertDialogTitle className="font-display text-[24px] font-medium tracking-[-0.02em] text-[#14362a]">{title}</AlertDialogTitle>
      {children}
    </AlertDialogContent>
  </AlertDialog>;
}
export const Words = ({ children }: { children: ReactNode }) => <AlertDialogDescription asChild><div className="grid gap-3 text-[16px] text-[#2b2824] [overflow-wrap:anywhere]">{children}</div></AlertDialogDescription>;
const Problem = ({ text }: { text: string }) => (text ? <p role="alert" className="text-[14px] font-medium text-[#b42318]">{text}</p> : null);

export function DeleteForm({ label, keep, confirm, value, busy, keepRef, onChange, onSubmit }: {
  label: string; keep: string; confirm: string; value: string; busy: boolean;
  keepRef?: RefObject<HTMLButtonElement>; onChange: (value: string) => void; onSubmit: () => void;
}) {
  const ready = value.trim() === 'DELETE';
  return <form onSubmit={event => { event.preventDefault(); if (ready && !busy) onSubmit(); }} className="grid gap-3.5">
    <Field label={label} value={value} onChange={onChange} capitals />
    <div className={ROW}>
      <AlertDialogCancel ref={keepRef} type="button" className={SAFE}>{keep}</AlertDialogCancel>
      <button type="submit" disabled={!ready || busy} className={`${OTHER} ${ready ? '!border-[#b42318] !text-[#b42318]' : '!border-[#e9e6df] !bg-[#e9e6df] !text-[#5b564e] !opacity-100'}`}>{confirm}</button>
    </div>
  </form>;
}

type Props = { back: RefObject<HTMLButtonElement | null>; onClose: () => void };

export function OfflineBox({ settings, reload, back, onClose }: Props & { settings: SettingsView; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const takeOffline = async () => {
    setBusy(true); setError('');
    const { ok, data } = await send('/api/website-workspace', 'POST', { action: 'offline', websiteId: settings.websiteId, confirm: true });
    if (ok) { await reload(); onClose(); return; }
    setError(data?.error || SETTINGS.offlineFailed); setBusy(false);
  };
  return <Box title={SETTINGS.offlineTitle} back={back} onClose={onClose}>
    <Words><p>{SETTINGS.offlineMore}</p></Words>
    <Problem text={error} />
    <div className={ROW}><AlertDialogCancel className={SAFE}>{SETTINGS.keepOnline}</AlertDialogCancel><button type="button" disabled={busy} onClick={() => void takeOffline()} className={OTHER}>{SETTINGS.takeItOffline}</button></div>
  </Box>;
}

export function RemoveDomainBox({ name, live, reload, back, onClose }: Props & { name: string; live: boolean; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const remove = async () => {
    setBusy(true); setError('');
    const { ok, data } = await send('/api/website-settings/custom-domain', 'DELETE');
    if (ok) { await reload(); onClose(); return; }
    setError(data?.error || SETTINGS.domainFailed); setBusy(false);
  };
  return <Box title={SETTINGS.removeTitle} back={back} onClose={onClose}>
    <Words><p>{SETTINGS.removeMore(name)}{live ? ` ${SETTINGS.stillWorks}` : ''}</p></Words>
    <Problem text={error} />
    <div className={ROW}><AlertDialogCancel className={SAFE}>{SETTINGS.keepDomain}</AlertDialogCancel><button type="button" disabled={busy} onClick={() => void remove()} className={OTHER}>{SETTINGS.removeDomain}</button></div>
  </Box>;
}

export function DeleteBox({ reload, onDeleted, back, onClose }: Props & { reload: () => Promise<void>; onDeleted: () => void }) {
  const [typed, setTyped] = useState(''), [busy, setBusy] = useState(false);
  // `unknown`: the connection dropped, so the website may or may not be gone.
  const [failed, setFailed] = useState<{ text: string; unknown: boolean } | null>(null);
  const remove = async () => {
    setBusy(true);
    const { ok, data } = await send('/api/website-settings/delete', 'POST', { confirm: 'DELETE' });
    if (ok) { onDeleted(); return; }
    const answer = data as DeleteAnswer | null;
    setFailed(answer && !answer.ok && answer.error ? { text: answer.error, unknown: false } : { text: SETTINGS.deleteUnknown, unknown: true });
    setBusy(false);
    if (!answer) void reload();
  };
  if (failed) return <Box title={failed.unknown ? SETTINGS.deleteTitle : SETTINGS.deleteFailedTitle} back={back} onClose={onClose}>
    <Words><p role="alert">{failed.text}</p></Words>
    <div className={ROW}>{failed.unknown ? <AlertDialogCancel className={SAFE}>{SETTINGS.close}</AlertDialogCancel> : <>
      <AlertDialogCancel className={SAFE}>{SETTINGS.keep}</AlertDialogCancel><button type="button" disabled={busy} onClick={() => void remove()} className={OTHER}>{SETTINGS.retry}</button>
    </>}</div>
  </Box>;
  return <Box title={SETTINGS.deleteTitle} back={back} onClose={onClose}>
    <Words><p>{SETTINGS.deleteMore}</p><p>{SETTINGS.safetyCopy}</p></Words>
    <DeleteForm label={SETTINGS.typeDelete} keep={SETTINGS.keep} confirm={SETTINGS.delete} value={typed} busy={busy} onChange={setTyped} onSubmit={() => void remove()} />
  </Box>;
}
