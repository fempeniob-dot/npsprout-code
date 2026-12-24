import Link from 'next/link';
import { Send, PenLine } from 'lucide-react';

// Admin-only (protected by app/admin/layout.tsx). Content Dashboard entry.
export const dynamic = 'force-dynamic';

const ACCENT = '#23864f';

export default function ContentNetworkDashboardPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight" style={{ color: ACCENT }}>
        Content Dashboard
      </h1>
      <p className="mt-1 text-sm text-gray-600">
        Syndicate one piece across the content network, or create an article from your visibility signals.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link
          href="/admin/future-roadmaps/content-network/networks"
          className="group rounded-xl border bg-white p-6 transition hover:shadow-md"
          style={{ borderColor: `${ACCENT}33` }}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ background: `${ACCENT}14`, color: ACCENT }}>
            <Send className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-gray-900">Content Syndication</h2>
          <p className="mt-1 text-sm text-gray-600">Turn one piece into posts across the content network.</p>
          <span className="mt-3 inline-block text-sm font-medium" style={{ color: ACCENT }}>
            Open content network &rarr;
          </span>
        </Link>

        <Link
          href="/admin/future-roadmaps/content-studio/workspace"
          className="group rounded-xl border bg-white p-6 transition hover:shadow-md"
          style={{ borderColor: `${ACCENT}33` }}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ background: `${ACCENT}14`, color: ACCENT }}>
            <PenLine className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-gray-900">SMART Content Creation</h2>
          <p className="mt-1 text-sm text-gray-600">Turn visibility signals into a title, a brief, and an article.</p>
          <span className="mt-3 inline-block text-sm font-medium" style={{ color: ACCENT }}>
            Open content studio &rarr;
          </span>
        </Link>
      </div>
    </div>
  );
}
