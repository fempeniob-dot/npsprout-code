'use client';
// The first draft and the first time it goes live: what is missing, and the address once visitors can see it.
import { useState } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import { PILL_GO, PILL_QUIET } from '@/components/ai-team/change-card';
import { FIRST } from '@/lib/ai-team/builder-words';
import { REQUIRED_PARTS, type RequiredPart } from '@/lib/website-workspace/contract';
import { Card } from './builder-cards';

const ROW = 'flex flex-wrap items-center gap-2';

export function FirstDraftCard({ count, onAdd, onLook }: { count: number; onAdd: () => void; onLook: () => void }) {
  return <Card title={FIRST.ready} role="status">
    <p>{FIRST.hidden}{count ? ` ${FIRST.missingCount(count)}` : ''}</p>
    <div className={ROW}>{!!count && <button type="button" onClick={onAdd} className={PILL_GO}>{FIRST.addMissing}</button>}<button type="button" onClick={onLook} className={PILL_QUIET}>{FIRST.look}</button></div>
  </Card>;
}

/** All five, so it is clear what is already there. `error` is the server's own sentence when it refused. */
export function MissingCard({ missing, error, onAdd, onClose }: { missing: RequiredPart[]; error?: string; onAdd: (part: RequiredPart) => void; onClose: () => void }) {
  return <Card title={FIRST.beforeTitle(missing.length)} label={FIRST.before} role="dialog" ask>
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <ul className="min-h-0 overflow-y-auto">{REQUIRED_PARTS.map(part => {
      const need = missing.includes(part);
      return <li key={part} className="flex min-h-[44px] items-center gap-2.5 py-0.5">
        {need ? <span aria-hidden className="h-[18px] w-[18px] shrink-0 rounded-full border-2 border-[#6b655c]" /> : <Check aria-hidden className="h-[18px] w-[18px] shrink-0 text-[#23864f]" />}
        <span className="min-w-0 flex-1">{FIRST.parts[part]}{need && <small className="ml-2 text-[13px] text-[#7a4129]">{FIRST.missing}</small>}</span>
        {need && <button type="button" aria-label={`${FIRST.addOne}: ${FIRST.parts[part]}`} onClick={() => onAdd(part)} className={PILL_QUIET}>{FIRST.addOne}</button>}
      </li>;
    })}</ul>
    <div className={ROW}><button type="button" onClick={onClose} className={PILL_QUIET}>{FIRST.notNow}</button></div>
  </Card>;
}

export function LiveCard({ address, href }: { address: { shown: string; link: string }; href: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(address.link); setCopied(true); } catch { setCopied(false); }
  };
  return <Card title={FIRST.liveTitle} role="status">
    <p className="[overflow-wrap:anywhere]">{FIRST.liveMore(address.shown)}</p>
    <div className={ROW}>
      <a href={href} target="_blank" rel="noopener noreferrer" className={`${PILL_GO} gap-2`}><ExternalLink aria-hidden className="h-4 w-4" />{FIRST.openIt}</a>
      <button type="button" onClick={() => void copy()} className={PILL_QUIET}>{FIRST.copy}</button>
    </div>
    {copied === true && <p className="text-[14px] text-[#1c6d41]">{FIRST.copied}</p>}
    {copied === false && <p className="text-[14px] text-[#7a4129] [overflow-wrap:anywhere]">{FIRST.notCopied} <span className="select-all">{address.link}</span></p>}
  </Card>;
}
