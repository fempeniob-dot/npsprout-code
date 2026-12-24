'use client';
import { Caveat } from 'next/font/google';
import Image from 'next/image';
import { useState } from 'react';
const handwriting = Caveat({ subsets: ['latin'], weight: ['400'], display: 'swap' });
export function MailSampleImage({ url, label }: { url?: string | null; label: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return <p className="text-xs text-muted-foreground p-3">{label} — sample unavailable</p>;
  return <div className="relative aspect-[3/2] bg-white rounded-lg overflow-hidden"><Image src={url} alt={label} fill unoptimized sizes="(max-width: 768px) 100vw, 360px" className="object-contain" onError={() => setFailed(true)} /></div>;
}
export function HandwrittenMailPreview({ message, recipient, sender, stationery, pen }: {
  message: string;
  recipient?: { name: string; practiceName?: string | null; address?: string | null; city?: string | null; state?: string | null; zipCode?: string | null };
  sender?: { senderName?: string; practiceName?: string; streetAddress: string; suite: string; city: string; state: string; zipCode: string } | null;
  stationery?: { name: string; previewUrl?: string | null };
  pen?: { name: string; previewUrl?: string | null };
}) {
  return <div className="space-y-4">
    <div className="rounded-2xl p-5 sm:p-8 overflow-hidden bg-[#ded6cb] text-[#302e34]" style={{ backgroundImage: 'radial-gradient(ellipse at top left, #f4eee5, transparent), linear-gradient(115deg, transparent 60%, #c9bdb0)' }}>
      <div className="relative mx-auto max-w-lg rotate-[-1deg] px-6 py-8 sm:px-10 sm:py-10 bg-[#fffcf4] shadow-[0_18px_30px_-10px_#61504388,0_2px_3px_#6a5a4944]" style={{ backgroundImage: 'repeating-linear-gradient(2deg, #c5b28e08 0px, #c5b28e08 1px, transparent 1px, transparent 3px)' }}>
        <div className="absolute inset-y-0 left-1/2 w-px bg-[#bbae9633]" />
        <p className={`${handwriting.className} relative whitespace-pre-wrap break-words text-2xl leading-relaxed min-h-[160px]`}>{message || 'Your message will appear here.'}</p>
        <span className="block text-right mt-4 text-xs text-[#6c6459]">{stationery?.name} · {pen?.name}</span>
      </div>
      <div className="relative mx-auto mt-6 max-w-md rotate-[2deg] min-h-[215px] bg-[#fcf8ef] p-5 shadow-[0_10px_20px_-7px_#61504388]" style={{ backgroundImage: 'linear-gradient(150deg, transparent 49.7%, #d9d0c0 50%, transparent 50.4%), linear-gradient(210deg, transparent 49.7%, #d9d0c0 50%, transparent 50.4%)', backgroundSize: '100% 70px', backgroundRepeat: 'no-repeat' }}>
        <div className="relative text-xs leading-relaxed pr-16">
          <p>{sender?.practiceName || sender?.senderName || 'Your practice return address'}</p>
          {sender?.streetAddress ? <><p>{sender.streetAddress}{sender.suite ? `, ${sender.suite}` : ''}</p><p>{sender.city}, {sender.state} {sender.zipCode}</p></> : <p>Confirm at the Address step</p>}
        </div>
        <div className="absolute top-4 right-4 border-2 border-dashed border-[#a39480] bg-[#e8e0d1] text-[#625c52] w-12 h-14 flex items-center justify-center text-[9px]">POSTAGE</div>
        <div className={`${handwriting.className} relative mt-5 text-center text-xl leading-snug break-words`}><p>{recipient?.name}</p><p>{recipient?.practiceName}</p><p>{recipient?.address || 'Recipient address to confirm'}</p><p>{[recipient?.city, recipient?.state].filter(Boolean).join(', ')} {recipient?.zipCode}</p></div>
      </div>
    </div>
    <p className="text-xs text-muted-foreground">Visual approximation, not a production proof. Your chosen pen style is shown in the provider sample below; actual handwriting and placement vary.</p>
    <details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">View actual stationery and handwriting samples</summary><div className="grid sm:grid-cols-2 gap-3 mt-3"><div><p className="text-xs mb-2">{stationery?.name}</p><MailSampleImage key={stationery?.previewUrl} url={stationery?.previewUrl} label={`${stationery?.name || 'Selected'} stationery sample`} /></div><div><p className="text-xs mb-2">{pen?.name}</p><MailSampleImage key={pen?.previewUrl} url={pen?.previewUrl} label={`${pen?.name || 'Selected'} real handwriting sample`} /></div></div></details>
  </div>;
}
