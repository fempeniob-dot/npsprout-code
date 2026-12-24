'use client';

// Chooses between the Practice Interview Agent and the editable form on
// /practice-info. The interview is the default until the five basics are
// complete; the form is always one click away ("Switch to form") and stays the
// editable master view of the same canonical profile.

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MessageSquareText } from 'lucide-react';
import { PracticeAssetsHub } from '@/components/practice-assets-hub';
import { PracticeInterview } from './practice-interview';

type View = 'loading' | 'interview' | 'form';

export function PracticeInfoView() {
  const params = useSearchParams();
  const forced = params?.get('view');
  const [view, setView] = useState<View>(forced === 'form' ? 'form' : forced === 'interview' ? 'interview' : 'loading');
  const [interviewAvailable, setInterviewAvailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/practice-interview/state', { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        const s = await res.json();
        if (cancelled) return;
        setInterviewAvailable(true);
        if (forced === 'form' || forced === 'interview') return;
        const showInterview = !s.informationComplete && !s.dismissed && !s.completed && !s.skippedForNow;
        setView(showInterview ? 'interview' : 'form');
      } catch {
        if (!cancelled) setView('form');
      }
    })();
    return () => { cancelled = true; };
  }, [forced]);

  if (view === 'loading') return <div className="mx-auto w-full max-w-3xl rounded-[20px] border border-black/5 bg-white p-6 text-sm text-muted-foreground shadow-sm">Loading your practice information…</div>;
  if (view === 'interview') return <PracticeInterview onSwitchToForm={() => setView('form')} />;

  return (
    <div className="space-y-3">
      {interviewAvailable && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={async () => {
              try { await fetch('/api/practice-interview/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'resume' }) }); } catch (error) { console.error('Interview resume failed:', error); }
              setView('interview');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#23864f]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#1c6d41] hover:bg-[#e3f4ea]"
          >
            <MessageSquareText className="h-3.5 w-3.5" /> Answer as a conversation instead
          </button>
        </div>
      )}
      <PracticeAssetsHub mode="editor" />
    </div>
  );
}
