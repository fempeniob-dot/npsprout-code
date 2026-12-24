'use client';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WebsiteDraftPreview } from '@/components/website-draft-preview';
import { toast } from 'sonner';

type Version = { id: string; name: string; content: Record<string, any>; createdAt: string };
export function WebsiteVersions({ open, onClose, settings, onPrepare, onRestored, onClearHistory }: { open: boolean; onClose: () => void; settings: any; onPrepare: () => Promise<string>; onRestored: () => Promise<void>; onClearHistory?: () => void }) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<Version | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try { const res = await fetch('/api/website-versions', { cache: 'no-store' }); const data = await res.json(); if (!res.ok) throw new Error(data.error); setVersions(data.versions); }
    catch (e) { console.error(e); setError('Could not load versions. Your draft is safe.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (open) { void load(); setSelected(null); setConfirm(false); } }, [open]);
  const save = async () => {
    setBusy(true); setError('');
    try { const expectedUpdatedAt = await onPrepare(); const res = await fetch('/api/website-versions', { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ name, expectedUpdatedAt }) }); const data = await res.json(); if (!res.ok) throw new Error(data.error); setVersions(prev => [data.version, ...prev]); setName(''); toast.success('Version saved. You can come back to it later.'); }
    catch (e: any) { console.error(e); setError(e.message || 'Could not save version.'); }
    finally { setBusy(false); }
  };
  const restore = async () => {
    if (!selected) return;
    setBusy(true); setError('');
    try { const expectedUpdatedAt = await onPrepare(); const res = await fetch('/api/website-settings', { method:'PUT', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ restoreVersionId:selected.id, expectedUpdatedAt }) }); const data = await res.json(); if (!res.ok) throw new Error(data.error); await onRestored(); toast.success('Restored to your draft. The previous draft is saved as a safety copy. Your live site is unchanged.'); onClose(); }
    catch (e: any) { console.error(e); setError(e.message || 'Could not restore this version.'); }
    finally { setBusy(false); setConfirm(false); }
  };
  return <Dialog open={open} onOpenChange={value => { if (!value && !busy) onClose(); }}><DialogContent className="max-w-6xl max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Saved versions</DialogTitle><DialogDescription>A safe place to keep homepage designs and copy. Your latest 100 versions appear here. Your practice profile, website address and separate service pages stay unchanged.</DialogDescription></DialogHeader>
    {onClearHistory && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2"><p className="text-xs text-muted-foreground">Undo history (⌘Z) is kept with your draft, even after a refresh.</p><Button size="sm" variant="ghost" className="min-h-11 sm:min-h-9" disabled={busy} onClick={() => { if (window.confirm('Clear the undo history for this draft? Saved versions are not affected.')) onClearHistory(); }}>Clear undo history</Button></div>}
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end"><div className="flex-1 space-y-2"><Label htmlFor="version-name">Name this version</Label><Input id="version-name" placeholder="For example: Before the autumn refresh" maxLength={80} value={name} onChange={e => setName(e.target.value)} disabled={busy} /></div><Button disabled={busy || !name.trim()} onClick={() => void save()}>{busy ? 'Please wait…' : 'Save current draft as a version'}</Button></div>
    {error && <p role="alert" className="text-sm text-destructive">{error} <button className="underline" onClick={() => void load()}>Retry loading</button></p>}
    <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]"><div className="max-h-96 space-y-2 overflow-auto" aria-label="Saved versions">{loading ? <p role="status">Loading versions…</p> : !versions.length ? <p className="py-6 text-sm text-muted-foreground">No saved versions yet. Save one before trying a new look.</p> : versions.map(version => <button key={version.id} disabled={busy} onClick={() => { setSelected(version); setConfirm(false); }} aria-pressed={selected?.id === version.id} className={`w-full rounded-lg border p-3 text-left ${selected?.id === version.id ? 'border-primary bg-muted' : 'bg-background'}`}><span className="block break-words font-medium">{version.name}</span><span className="text-xs text-muted-foreground">{new Date(version.createdAt).toLocaleString('en-US', { timeZone:'UTC', dateStyle:'medium', timeStyle:'short' })} UTC</span></button>)}</div>
    <div className="min-w-0">{selected ? <><div className="mb-3 rounded-lg bg-muted p-3"><p className="text-sm">Previewing <strong>{selected.name}</strong>. Nothing has changed.</p>{confirm ? <div className="mt-3 space-y-3"><p className="text-sm">Replace your current homepage draft? We will save a safety copy first. Publish separately when you are ready.</p><div className="flex gap-2"><Button disabled={busy} onClick={() => void restore()}>{busy ? 'Restoring…' : 'Restore to draft'}</Button><Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>Keep current draft</Button></div></div> : <Button className="mt-3" variant="outline" onClick={() => setConfirm(true)}>Use this version</Button>}</div><WebsiteDraftPreview settings={{ ...settings, ...selected.content }} mobile={false} /></> : <p className="p-8 text-sm text-muted-foreground">Select a saved version to preview it before restoring.</p>}</div></div>
  </DialogContent></Dialog>;
}
