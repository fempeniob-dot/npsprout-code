'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
  Share2, Copy, Check, QrCode, Facebook, Linkedin, Download, ExternalLink,
} from 'lucide-react';

interface SiteSharePanelProps {
  /** Absolute, public URL of the live practice site. */
  url: string;
  /** Practice name, used in share copy. */
  practiceName?: string;
}

/**
 * D2 — a clean "Share your site" panel: copy link, QR code (great for business
 * cards / waiting rooms), and one-tap social sharing. Intentionally compact.
 */
export function SiteSharePanel({ url, practiceName }: SiteSharePanelProps) {
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, { width: 240, margin: 1, color: { dark: '#23864f', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('Link copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy link');
    }
  };

  const shareMsg = `Check out ${practiceName || 'my'} practice website`;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(shareMsg)}`;
  const li = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;

  const downloadQr = () => {
    if (!qr) return;
    const a = document.createElement('a');
    a.href = qr;
    a.download = 'practice-website-qr.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="rounded-xl border border-black/5 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <Share2 className="h-4 w-4 text-[#23864f]" />
        <h3 className="text-sm font-semibold text-foreground">Share your site</h3>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Add it to business cards, your email signature, and directory profiles.
      </p>

      <div className="mt-3 flex items-center gap-2 rounded-lg border border-black/5 bg-muted/40 px-3 py-2">
        <span className="truncate text-xs text-foreground">{url}</span>
        <button onClick={copy} className="ml-auto shrink-0 text-[#23864f] hover:opacity-80" aria-label="Copy link">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a href={fb} target="_blank" rel="noopener noreferrer">
          <Button size="sm" variant="outline" className="gap-1.5"><Facebook className="h-3.5 w-3.5" /> Facebook</Button>
        </a>
        <a href={li} target="_blank" rel="noopener noreferrer">
          <Button size="sm" variant="outline" className="gap-1.5"><Linkedin className="h-3.5 w-3.5" /> LinkedIn</Button>
        </a>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setShowQr((v) => !v)}>
          <QrCode className="h-3.5 w-3.5" /> {showQr ? 'Hide QR' : 'QR code'}
        </Button>
        <a href={url} target="_blank" rel="noopener noreferrer">
          <Button size="sm" variant="ghost" className="gap-1.5"><ExternalLink className="h-3.5 w-3.5" /> View live</Button>
        </a>
      </div>

      {showQr && qr && (
        <div className="mt-3 flex items-center gap-4 rounded-lg border border-black/5 bg-muted/30 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code linking to your practice website" className="h-28 w-28 rounded-md bg-white" />
          <div>
            <p className="text-xs text-muted-foreground">Point a phone camera here to open your site. Perfect for print.</p>
            <Button size="sm" variant="outline" className="mt-2 gap-1.5" onClick={downloadQr}>
              <Download className="h-3.5 w-3.5" /> Download QR
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
