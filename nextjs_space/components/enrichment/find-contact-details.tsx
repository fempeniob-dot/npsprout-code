'use client';

/**
 * "Find contact details" — shown inside the referral contact drawer.
 * Runs the enrichment search for one contact, lists what was found with
 * confidence + email-type labels, and lets the member accept or reject each
 * suggestion. Accepted details are written to the contact by the API.
 */

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Search, Check, X, ExternalLink, Info, Users, UserPlus, Library } from 'lucide-react';
import { toast } from 'sonner';
import { showContactSaveError } from '@/lib/contact-save-error';
import { gradeLabel, type GradeTone } from '@/lib/enrichment/grade';

type FieldName = 'email' | 'phone' | 'website' | 'address' | 'npi';

interface FoundField {
  id: string;
  field: FieldName;
  value: string;
  source: string;
  sourceUrl: string | null;
  confidence: 'high' | 'medium' | 'low';
  emailType: string | null;
  emailTypeLabel: string | null;
  status: 'review' | 'verified' | 'applied' | 'rejected';
  mxValid: boolean | null;
}

interface Quota { limit: number | null; used: number; remaining: number | null; resetsAt: string }

interface LatestRun {
  id: string;
  status: string;
  stage: string | null;
  error: string | null;
  finishedAt: string | null;
  createdAt: string;
  result: {
    reason?: string;
    searchSkipped?: string | null;
    notes?: string[];
    reused?: boolean;
    grade?: number | null;
    gradeNotes?: string[];
    people?: PracticePerson[];
    peopleTotal?: number;
  } | null;
}

type PersonRole = 'doctor' | 'nurse_practitioner' | 'physician_assistant' | 'therapist' | 'other';

interface PracticePerson {
  npi: string;
  name: string;
  credential: string | null;
  taxonomy: string | null;
  role: PersonRole;
  phone: string | null;
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
}

interface ViewData {
  fields: FoundField[];
  latestRun: LatestRun | null;
  /** Result of the last finished run (grade, "Who works here"). */
  lastResult?: LatestRun['result'];
  quota: Quota;
  enabled: boolean;
  webSearchAvailable: boolean;
  contact?: { leadGrade?: number | null };
  existingNpis?: string[];
}

/** The practice this contact belongs to — used when adding someone from "Who works here". */
export interface PracticeContext {
  name: string;
  practiceName?: string | null;
  practiceType?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
}

const ROLE_LABEL: Record<PersonRole, string> = {
  doctor: 'Doctor',
  nurse_practitioner: 'Nurse practitioner',
  physician_assistant: 'Physician assistant',
  therapist: 'Therapist',
  other: 'Other staff',
};
const GRADE_STYLE: Record<GradeTone, string> = {
  verified: 'bg-emerald-100 text-emerald-800',
  try: 'bg-amber-100 text-amber-800',
  thin: 'bg-gray-100 text-gray-700',
};

function formatUsPhone(e164: string | null): string | null {
  if (!e164) return null;
  const d = e164.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : e164;
}

const FIELD_LABEL: Record<FieldName, string> = { email: 'Email', phone: 'Phone', website: 'Website', address: 'Address', npi: 'NPI number' };
const CONF_STYLE: Record<FoundField['confidence'], string> = {
  high: 'bg-emerald-100 text-emerald-800',
  medium: 'bg-amber-100 text-amber-800',
  low: 'bg-gray-100 text-gray-700',
};
const CONF_LABEL: Record<FoundField['confidence'], string> = { high: 'Likely correct', medium: 'Worth checking', low: 'Unsure' };

function describeRun(run: LatestRun | null, webSearchAvailable: boolean): string | null {
  if (!run) return null;
  if (run.status === 'queued') return 'Queued — this contact will be searched shortly.';
  if (run.status === 'running') return 'Searching now…';
  if (run.status === 'failed') return run.error ? `Last search failed: ${run.error}` : 'Last search failed.';
  if (run.status === 'skipped') return run.result?.reason ? `Skipped: ${run.result.reason}` : 'Skipped.';
  if (run.stage === 'partial' || run.result?.searchSkipped) {
    return webSearchAvailable
      ? 'Last search finished, but web search was limited that time.'
      : 'Checked the saved website and the NPI Registry only — web search is not switched on yet.';
  }
  return 'Last search finished.';
}

export function FindContactDetails({
  contactId,
  isSample,
  onApplied,
  practice,
  onContactAdded,
}: {
  contactId: string;
  isSample?: boolean;
  /** Called after a suggestion is accepted or an email was auto-filled, so the contact can refresh. */
  onApplied: () => void;
  practice?: PracticeContext;
  /** Called after someone from "Who works here" is added as a new contact. */
  onContactAdded?: () => void;
}) {
  const [data, setData] = useState<ViewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [busyField, setBusyField] = useState<string | null>(null);
  const [showRejected, setShowRejected] = useState(false);
  const [showGradeWhy, setShowGradeWhy] = useState(false);
  const [showAllPeople, setShowAllPeople] = useState(false);
  const [addingNpi, setAddingNpi] = useState<string | null>(null);

  const load = useCallback(async () => {
    // A contact whose save failed (plan limit, network) has no id — never call the server for it.
    if (!contactId) { setData(null); setLoading(false); return; }
    try {
      const res = await fetch(`/api/referral-contacts/${contactId}/enrich`, { cache: 'no-store' });
      if (res.ok) setData(await res.json());
    } catch (err) {
      console.error('[find-details] load failed', err);
    } finally {
      setLoading(false);
    }
  }, [contactId]);

  useEffect(() => {
    setData(null);
    setLoading(true);
    setShowRejected(false);
    setShowGradeWhy(false);
    setShowAllPeople(false);
    load();
  }, [load]);

  const run = async (force = false) => {
    if (!contactId) return;
    setRunning(true);
    try {
      const res = await fetch(`/api/referral-contacts/${contactId}/enrich`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body?.error || 'Could not search right now.');
        if (body?.quota) setData((prev) => (prev ? { ...prev, quota: body.quota } : prev));
        return;
      }
      setData((prev) => ({
        fields: body.fields ?? [],
        latestRun: body.latestRun ?? null,
        lastResult: body.lastResult ?? null,
        quota: body.quota ?? prev?.quota ?? { limit: null, used: 0, remaining: null, resetsAt: '' },
        enabled: prev?.enabled ?? true,
        webSearchAvailable: body.webSearchAvailable ?? prev?.webSearchAvailable ?? false,
        contact: { leadGrade: typeof body.summary?.grade === 'number' ? body.summary.grade : prev?.contact?.leadGrade ?? null },
        existingNpis: body.existingNpis ?? prev?.existingNpis ?? [],
      }));
      const s = body.summary;
      if (s?.status === 'skipped') toast.info(s.reason || 'Searched recently — nothing new to check.');
      else if (s?.appliedEmail) toast.success(`Email added: ${s.appliedEmail.email}`);
      else if ((s?.found?.length ?? 0) > 0) toast.success(`Found ${s.found.length} detail${s.found.length === 1 ? '' : 's'} to review.`);
      else toast.info('Nothing new found this time.');
      // Refresh the contact list + drawer header so the new email / lead grade shows right away.
      if (s?.status !== 'skipped') onApplied();
    } catch (err) {
      console.error('[find-details] run failed', err);
      toast.error('Could not search right now.');
    } finally {
      setRunning(false);
    }
  };

  const review = async (field: FoundField, action: 'accept' | 'reject') => {
    if (!contactId) return;
    setBusyField(field.id);
    try {
      const res = await fetch(`/api/referral-contacts/${contactId}/enrichment/${field.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(body?.error || 'Could not save that.'); return; }
      setData((prev) => prev ? {
        ...prev,
        fields: prev.fields.map((f) => (f.id === field.id ? { ...f, status: action === 'accept' ? 'applied' : 'rejected' } : f)),
      } : prev);
      if (action === 'accept') { toast.success(`${FIELD_LABEL[field.field]} saved to the contact.`); onApplied(); }
    } catch (err) {
      console.error('[find-details] review failed', err);
      toast.error('Could not save that.');
    } finally {
      setBusyField(null);
    }
  };

  const addPerson = async (p: PracticePerson) => {
    setAddingNpi(p.npi);
    try {
      const res = await fetch('/api/referral-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: p.name,
          practiceName: practice?.practiceName || practice?.name || null,
          practiceType: practice?.practiceType || null,
          specialty: p.taxonomy,
          phone: formatUsPhone(p.phone),
          address: practice?.address || p.street,
          city: practice?.city || p.city,
          state: practice?.state || p.state,
          zipCode: practice?.zipCode || p.zip,
          npi: p.npi,
          source: 'practice_staff',
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { showContactSaveError(res, body, 'Could not add this person.'); return; }
      setData((prev) => (prev ? { ...prev, existingNpis: [...(prev.existingNpis ?? []), p.npi] } : prev));
      toast.success(`${p.name} added to your contacts.`);
      onContactAdded?.();
    } catch (err) {
      console.error('[find-details] add person failed', err);
      toast.error('Could not add this person.');
    } finally {
      setAddingNpi(null);
    }
  };

  if (isSample) {
    return (
      <p className="text-xs text-muted-foreground italic">Sample contacts are for practice only — add a real contact to find their details.</p>
    );
  }
  if (loading && !data) {
    return <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading…</div>;
  }
  if (!data) return null;

  const { quota, enabled, webSearchAvailable, latestRun } = data;
  const overQuota = quota.remaining !== null && quota.remaining <= 0;
  const inProgress = latestRun?.status === 'queued' || latestRun?.status === 'running';
  const toReview = data.fields.filter((f) => f.status === 'review' || f.status === 'verified');
  const applied = data.fields.filter((f) => f.status === 'applied');
  const rejected = data.fields.filter((f) => f.status === 'rejected');
  const hasSearched = Boolean(latestRun);
  const allowanceText = quota.limit === null ? 'Unlimited searches' : `${quota.remaining} of ${quota.limit} searches left today`;
  const result = data.lastResult ?? null;
  const reusedNow = latestRun?.status === 'done' && Boolean(latestRun.result?.reused);
  const grade = typeof data.contact?.leadGrade === 'number' ? data.contact.leadGrade : typeof result?.grade === 'number' ? result.grade : null;
  const gradeInfo = grade !== null ? gradeLabel(grade) : null;
  const gradeNotes = result?.gradeNotes ?? [];
  const people = result?.people ?? [];
  const peopleTotal = result?.peopleTotal ?? people.length;
  const inList = new Set(data.existingNpis ?? []);
  const shownPeople = showAllPeople ? people : people.slice(0, 6);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-1.5">
        <Button
          size="sm"
          className="justify-start gap-2 text-xs bg-[#23864f] hover:bg-[#1c6d41] text-white"
          disabled={running || !enabled || overQuota || inProgress}
          onClick={() => run(hasSearched && !inProgress)}
        >
          {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          {running ? 'Searching…' : hasSearched ? 'Search again' : 'Find contact details'}
        </Button>
        <p className="text-[11px] text-muted-foreground">
          {!enabled
            ? 'Finding contact details is turned off right now.'
            : overQuota
              ? `You've used all ${quota.limit} searches for today. They reset tomorrow.`
              : allowanceText}
        </p>
        {enabled && !webSearchAvailable && (
          <p className="flex items-start gap-1.5 text-[11px] text-amber-800 bg-amber-50 rounded-md px-2 py-1.5">
            <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            Web search isn&apos;t switched on yet, so emails are found less often for now. Phone, address and NPI still come from the NPI Registry and the saved website.
          </p>
        )}
        {latestRun && (
          <p className="text-[11px] text-muted-foreground">{describeRun(latestRun, webSearchAvailable)}</p>
        )}
        {reusedNow && (
          <p className="flex items-start gap-1.5 text-[11px] text-[#1c6d41] bg-[#23864f]/10 rounded-md px-2 py-1.5">
            <Library className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            From the shared lead library — this practice was already checked, so no new web search was needed.
          </p>
        )}
      </div>

      {gradeInfo && grade !== null && (
        <div className="rounded-lg border bg-card p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-foreground">Lead grade</span>
            <Badge className={`text-[10px] px-2 py-0.5 ${GRADE_STYLE[gradeInfo.tone]}`}>{gradeInfo.label} · {grade}</Badge>
          </div>
          <p className="text-[11px] text-muted-foreground">How much of this lead is backed by public sources (up to 95).</p>
          {gradeNotes.length > 0 && (
            <>
              <button type="button" className="text-[11px] text-[#23864f] underline underline-offset-2" onClick={() => setShowGradeWhy((v) => !v)}>
                {showGradeWhy ? 'Hide why' : 'Why this grade?'}
              </button>
              {showGradeWhy && (
                <ul className="space-y-0.5">
                  {gradeNotes.map((n) => (
                    <li key={n} className="text-[11px] text-muted-foreground">• {n}</li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      {people.length > 0 && (
        <div className="space-y-2">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
              <Users className="w-3.5 h-3.5 text-[#23864f]" /> Who works here
              <span className="font-normal text-muted-foreground">({peopleTotal})</span>
            </p>
            <p className="text-[11px] text-muted-foreground">From the NPI Registry. Doctors and nurse practitioners are listed first — add the right person as their own contact.</p>
          </div>
          {shownPeople.map((p) => {
            const added = inList.has(p.npi);
            return (
              <div key={p.npi} className="flex items-center justify-between gap-2 rounded-lg border bg-card px-2.5 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {ROLE_LABEL[p.role] ?? 'Other staff'}{p.taxonomy ? ` · ${p.taxonomy}` : ''}{p.phone ? ` · ${formatUsPhone(p.phone)}` : ''}
                  </p>
                </div>
                {added ? (
                  <span className="flex items-center gap-1 text-[11px] text-emerald-700 flex-shrink-0"><Check className="w-3 h-3" /> In your list</span>
                ) : (
                  <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1 flex-shrink-0" disabled={addingNpi !== null} onClick={() => addPerson(p)}>
                    {addingNpi === p.npi ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />} Add
                  </Button>
                )}
              </div>
            );
          })}
          {people.length > 6 && (
            <button type="button" className="text-[11px] text-[#23864f] underline underline-offset-2" onClick={() => setShowAllPeople((v) => !v)}>
              {showAllPeople ? 'Show fewer' : `Show all ${people.length}`}
            </button>
          )}
          {peopleTotal > people.length && (
            <p className="text-[10px] text-muted-foreground">Showing the first {people.length} of {peopleTotal}.</p>
          )}
        </div>
      )}

      {toReview.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-foreground">Found details — accept to save to the contact</p>
          {toReview.map((f) => (
            <div key={f.id} className="rounded-lg border bg-card p-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">{FIELD_LABEL[f.field]}</span>
                <Badge className={`text-[9px] px-1.5 py-0 ${CONF_STYLE[f.confidence]}`}>{CONF_LABEL[f.confidence]}</Badge>
                {f.emailTypeLabel && (
                  <Badge className={`text-[9px] px-1.5 py-0 ${f.emailType === 'personal' ? 'bg-violet-100 text-violet-800' : 'bg-sky-100 text-sky-800'}`}>
                    {f.emailTypeLabel}
                  </Badge>
                )}
                {f.field === 'email' && f.mxValid === false && (
                  <Badge className="text-[9px] px-1.5 py-0 bg-red-100 text-red-800">Mailbox not found</Badge>
                )}
              </div>
              <p className="text-sm break-all">{f.value}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-muted-foreground truncate">
                  From {f.source}
                  {f.sourceUrl && (
                    <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex items-center gap-0.5 text-[#23864f] hover:underline">
                      view <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </span>
                <div className="flex gap-1 flex-shrink-0">
                  <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1" disabled={busyField === f.id} onClick={() => review(f, 'reject')}>
                    <X className="w-3 h-3" /> Reject
                  </Button>
                  <Button size="sm" className="h-7 px-2 text-[11px] gap-1 bg-emerald-600 hover:bg-emerald-700 text-white" disabled={busyField === f.id} onClick={() => review(f, 'accept')}>
                    {busyField === f.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} Accept
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {applied.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-foreground">Saved to the contact</p>
          {applied.map((f) => (
            <div key={f.id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Check className="w-3 h-3 text-emerald-600 flex-shrink-0" />
              <span className="font-medium">{FIELD_LABEL[f.field]}:</span>
              <span className="truncate">{f.value}</span>
              {f.emailType === 'personal' && <Badge className="text-[9px] px-1.5 py-0 bg-violet-100 text-violet-800">Personal</Badge>}
            </div>
          ))}
        </div>
      )}

      {hasSearched && toReview.length === 0 && applied.length === 0 && !inProgress && (
        <p className="text-xs text-muted-foreground italic">Nothing to review yet.</p>
      )}

      {rejected.length > 0 && (
        <button type="button" className="text-[11px] text-muted-foreground underline underline-offset-2" onClick={() => setShowRejected((v) => !v)}>
          {showRejected ? 'Hide' : 'Show'} {rejected.length} rejected
        </button>
      )}
      {showRejected && rejected.map((f) => (
        <div key={f.id} className="flex items-center gap-1.5 text-xs text-muted-foreground line-through">
          <span className="font-medium">{FIELD_LABEL[f.field]}:</span>
          <span className="truncate">{f.value}</span>
        </div>
      ))}
    </div>
  );
}
