import Link from 'next/link';
import { ClipboardCheck, Headset } from 'lucide-react';

/** Listings ⇄ Support switch shown in the team header when the rep has support switched on. */
export function WorkspaceSwitch({ current }: { current: 'listings' | 'support' }) {
  const base = 'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition';
  const on = 'bg-[#23864f] text-white';
  const off = 'text-[#181e25]/70 hover:bg-[#f6f3ee]';
  return (
    <nav aria-label="Workspace" className="flex items-center gap-1 rounded-lg border border-[#181e25]/10 bg-white p-0.5">
      <Link href="/fulfillment" className={`${base} ${current === 'listings' ? on : off}`} aria-current={current === 'listings' ? 'page' : undefined}>
        <ClipboardCheck className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Listings</span>
      </Link>
      <Link href="/support" className={`${base} ${current === 'support' ? on : off}`} aria-current={current === 'support' ? 'page' : undefined}>
        <Headset className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Support</span>
      </Link>
    </nav>
  );
}
