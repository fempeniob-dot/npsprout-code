'use client';

// One question of the Sprout Guide rail: "Do you have a logo?" / "Add a photo of you".
// Upload goes straight to cloud storage through the existing presign endpoints;
// AI logo generation reuses /api/practice-assets/logo (capped per build by the parent).

import { useRef, useState } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Camera, ImagePlus, Loader2, RefreshCw, Sparkles, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { emitGuideEvent } from '@/lib/guide-events';

export type MediaKind = 'logo' | 'photo';

const LOGO_STYLES = [
  { id: 'simple', label: 'Simple', hint: 'Clean mark + name' },
  { id: 'nature', label: 'Calm & natural', hint: 'Leaf, wave or sun motif' },
  { id: 'modern', label: 'Modern', hint: 'Geometric, confident' },
] as const;

interface Props {
  kind: MediaKind;
  value: string;
  onChange: (url: string) => void;
  practiceName: string;
  specialty?: string;
  brandColor?: string;
  /** Remaining AI generations for this build (logo only). */
  aiRemaining?: number;
  onAiUsed?: () => void;
  disabled?: boolean;
}

export function SproutGuideMediaStep({ kind, value, onChange, practiceName, specialty, brandColor, aiRemaining = 0, onAiUsed, disabled }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [style, setStyle] = useState<(typeof LOGO_STYLES)[number]['id']>('simple');
  const isLogo = kind === 'logo';
  const busy = uploading || generating || !!disabled;

  const upload = async (file: File) => {
    if (!file.type.startsWith('image/')) { toast.error('Please choose an image file (PNG, JPG or WEBP).'); return; }
    if (file.size > 8 * 1024 * 1024) { toast.error('Please keep the image under 8MB.'); return; }
    setUploading(true);
    try {
      const endpoint = isLogo ? '/api/practice-assets/logo' : '/api/website-photo';
      const extra = isLogo ? {} : { purpose: 'provider' };
      const presign = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'presign', fileName: file.name, contentType: file.type, ...extra }),
      }).then(r => r.json());
      if (!presign?.uploadUrl) throw new Error(presign?.error || 'presign failed');
      const put = await fetch(presign.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!put.ok) throw new Error('upload failed');
      const done = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'complete', cloud_storage_path: presign.cloud_storage_path, contentType: file.type, ...extra }),
      }).then(r => r.json());
      if (!done?.url) throw new Error(done?.error || 'finalize failed');
      onChange(done.url);
      emitGuideEvent('media_added', { question: kind, via: 'upload' });
      toast.success(isLogo ? 'Logo added.' : 'Photo added.');
    } catch (e: any) {
      toast.error(e?.message === 'upload failed' ? 'Upload failed. Please try again.' : (isLogo ? 'Could not add the logo.' : 'Could not add the photo.'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const generate = async () => {
    if (!practiceName.trim()) { toast.error('Add your practice name first — the logo is built around it.'); return; }
    if (aiRemaining <= 0) { toast.error('You have used the 3 AI logo tries for this build. Upload one, or keep the clean text header.'); return; }
    setGenerating(true);
    try {
      const res = await fetch('/api/practice-assets/logo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate', practiceName: practiceName.trim(), specialty: specialty || '', brandColor: brandColor || '#23864f', style }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) throw new Error(data?.error || 'Logo generation failed. Please try again.');
      onAiUsed?.();
      onChange(data.url);
      emitGuideEvent('ai_logo_generated', { question: kind, style });
      toast.success('Here is a logo idea. Keep it, try another, or upload your own.');
    } catch (e: any) {
      toast.error(e?.message || 'Logo generation failed. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-3">
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f); }} />

      {value ? (
        <div className="flex items-center gap-3 rounded-xl border bg-white p-3">
          <div className={`relative shrink-0 overflow-hidden bg-slate-50 ${isLogo ? 'h-16 w-16 rounded-lg' : 'h-16 w-16 rounded-full'}`}>
            <Image src={value} alt={isLogo ? `${practiceName || 'Practice'} logo` : 'Your photo'} fill sizes="64px" className={isLogo ? 'object-contain p-1' : 'object-cover'} unoptimized />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#0b102e]">{isLogo ? 'Logo added' : 'Photo added'}</p>
            <p className="text-xs text-muted-foreground">{isLogo ? 'It appears in your site header.' : 'It appears in your About section.'}</p>
          </div>
          <button type="button" onClick={() => onChange('')} disabled={busy} aria-label="Remove"
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-red-600 disabled:opacity-50">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy}
          className="flex w-full items-center gap-3 rounded-xl border-2 border-dashed p-3 text-left transition hover:bg-[#23864f08] disabled:opacity-60"
          style={{ borderColor: '#23864f44' }}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: '#23864f12' }}>
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" style={{ color: '#23864f' }} /> : isLogo ? <ImagePlus className="h-5 w-5" style={{ color: '#23864f' }} /> : <Camera className="h-5 w-5" style={{ color: '#23864f' }} />}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[#0b102e]">{uploading ? 'Uploading…' : isLogo ? 'Upload my logo' : 'Upload a photo of me'}</span>
            <span className="block text-xs text-muted-foreground">PNG, JPG or WEBP · under 8MB</span>
          </span>
        </button>
      )}

      {value && (
        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => fileRef.current?.click()} disabled={busy}>
          <Upload className="h-3.5 w-3.5" /> {isLogo ? 'Use a different logo' : 'Use a different photo'}
        </Button>
      )}

      {isLogo && (
        <div className="rounded-xl border p-3" style={{ backgroundColor: '#23864f06', borderColor: '#23864f22' }}>
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: '#23864f' }} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0b102e]">No logo yet? Let me make one</p>
              <p className="text-xs text-muted-foreground">Built around “{practiceName.trim() || 'your practice name'}”. {aiRemaining} of 3 tries left for this build.</p>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {LOGO_STYLES.map(s => {
              const on = style === s.id;
              return (
                <button key={s.id} type="button" onClick={() => setStyle(s.id)} disabled={busy} title={s.hint}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${on ? 'text-white' : 'bg-white text-foreground hover:bg-muted'}`}
                  style={on ? { backgroundColor: '#23864f', borderColor: '#23864f' } : {}}>
                  {s.label}
                </button>
              );
            })}
          </div>
          <Button type="button" size="sm" onClick={generate} disabled={busy || aiRemaining <= 0} className="mt-2.5 w-full gap-1.5 text-white" style={{ backgroundColor: '#23864f' }}>
            {generating ? <><Loader2 className="h-4 w-4 animate-spin" /> Drawing your logo…</> : value ? <><RefreshCw className="h-4 w-4" /> Try another idea</> : <><Sparkles className="h-4 w-4" /> Generate a logo with AI</>}
          </Button>
        </div>
      )}
    </div>
  );
}
