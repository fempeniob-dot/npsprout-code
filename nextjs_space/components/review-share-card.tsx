'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { QrCode, Download, MessageSquare, Copy } from 'lucide-react';
import { toast } from 'sonner';

/** QR code + ready-to-send text message for the practice's Google review link. */
export function ReviewShareCard({ reviewLink, practiceName }: { reviewLink: string; practiceName?: string }) {
  const [qr, setQr] = useState('');
  const [text, setText] = useState('');

  useEffect(() => {
    setText(`Thank you for trusting ${practiceName || 'our practice'} with your care. If you have a minute, a short Google review helps others find us: ${reviewLink}`);
    QRCode.toDataURL(reviewLink, { width: 512, margin: 2, errorCorrectionLevel: 'M' })
      .then(setQr)
      .catch(e => console.error('[review-share-card] QR failed', e));
  }, [reviewLink, practiceName]);

  const download = () => {
    if (!qr) return;
    const a = document.createElement('a');
    a.href = qr;
    a.download = 'google-review-qr.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast.success('Text copied'); }
    catch (e) { console.error(e); toast.error('Could not copy'); }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2"><QrCode className="w-4 h-4 text-primary" />Share your review link</CardTitle>
        <CardDescription>Print the QR code for your front desk or send the link by text.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 sm:grid-cols-[180px_1fr]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-[180px] w-[180px] rounded-lg bg-white p-2 shadow-sm ring-1 ring-black/5">
            {qr ? <img src={qr} alt="QR code that opens your Google review page" className="h-full w-full" /> : <div className="h-full w-full animate-pulse rounded bg-muted" />}
          </div>
          <Button size="sm" variant="outline" onClick={download} disabled={!qr}><Download className="w-4 h-4 mr-1.5" />Download PNG</Button>
        </div>
        <div className="space-y-3">
          <Textarea aria-label="Review request text" rows={4} value={text} onChange={e => setText(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" asChild><a href={`sms:?&body=${encodeURIComponent(text)}`}><MessageSquare className="w-4 h-4 mr-1.5" />Open in Messages</a></Button>
            <Button size="sm" variant="outline" onClick={copy}><Copy className="w-4 h-4 mr-1.5" />Copy text</Button>
          </div>
          <p className="text-xs text-muted-foreground">Only send to patients who agreed to be texted. Never offer anything in return for a review.</p>
        </div>
      </CardContent>
    </Card>
  );
}
