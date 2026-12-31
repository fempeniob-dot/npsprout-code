'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Mail, Play, Pause, XCircle, Users, Clock, CheckCircle2, AlertCircle,
  Loader2, ChevronDown, ChevronUp, Zap, ArrowRight, Square
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';

interface Contact {
  id: string;
  name: string;
  email: string | null;
  practiceName: string | null;
  stage: string;
}

interface SequenceRun {
  id: string;
  contactId: string;
  sequenceName: string;
  currentStep: number;
  totalSteps: number;
  status: string;
  nextSendAt: string | null;
  lastSentAt: string | null;
  completedAt: string | null;
  createdAt: string;
  contact: Contact | null;
  stepHistory: Array<{ step: number; sentAt: string }>;
}

interface SequenceStep {
  day: number;
  name: string;
  subject: string;
  template: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  active: { label: 'Active', color: 'text-green-600 bg-green-50 dark:bg-green-950/30', icon: Play },
  paused: { label: 'Paused', color: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-950/30', icon: Pause },
  completed: { label: 'Completed', color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30', icon: CheckCircle2 },
  stopped: { label: 'Stopped', color: 'text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-slate-800', icon: Square },
  // Saved as "cancelled", shown in US spelling.
  cancelled: { label: 'Canceled', color: 'text-red-600 bg-red-50 dark:bg-red-950/30', icon: XCircle },
};
const UNKNOWN_STATUS = { label: 'Unknown', color: 'text-muted-foreground bg-muted', icon: AlertCircle };

const DONE = { pause: 'Sequence paused', resume: 'Sequence resumed', cancel: 'Sequence canceled' };
/** No answer, or one we can't read: the change may or may not be saved. */
const UNSURE = 'We could not tell if this worked. Emails may still go out. Reload the page to check.';

/** showGuide: standalone page only — inside Referrals the hub header already has this Guide me. */
export function FollowUpSequencesClient({ showGuide = false }: { showGuide?: boolean } = {}) {
  const [runs, setRuns] = useState<SequenceRun[]>([]);
  const [defaultSteps, setDefaultSteps] = useState<SequenceStep[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [showEnroll, setShowEnroll] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [expandedRun, setExpandedRun] = useState<string | null>(null);
  const [showSequencePreview, setShowSequencePreview] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/follow-up-sequences');
      if (res.ok) {
        const data = await res.json();
        setRuns(data.runs || []);
        setDefaultSteps(data.defaultSteps || []);
      }
    } catch { toast.error('Failed to load sequences'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const fetchContacts = async () => {
    try {
      const res = await fetch('/api/referral-contacts');
      if (res.ok) {
        const data = await res.json();
        const eligible = (data.contacts || []).filter((c: Contact) =>
          c.email && !runs.some(r => r.contactId === c.id && r.status === 'active')
        );
        setContacts(eligible);
      }
    } catch { /* ignore */ }
  };

  const enrollContacts = async () => {
    if (selectedContacts.length === 0) {
      toast.error('Select at least one contact');
      return;
    }
    setEnrolling(true);
    try {
      const res = await fetch('/api/follow-up-sequences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactIds: selectedContacts }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      toast.success(`Enrolled ${data.created} contacts! ${data.skipped > 0 ? `(${data.skipped} already enrolled)` : ''}`);
      setShowEnroll(false);
      setSelectedContacts([]);
      fetchData();
    } catch {
      toast.error('Failed to enroll contacts');
    } finally {
      setEnrolling(false);
    }
  };

  const updateRun = async (runId: string, action: keyof typeof DONE) => {
    try {
      const res = await fetch('/api/follow-up-sequences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId, action }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) toast.success(DONE[action]);
      else toast.error(typeof data?.error === 'string' && data.error ? data.error : UNSURE);
      fetchData();
    } catch {
      toast.error(UNSURE);
    }
  };

  const filteredRuns = filter === 'all' ? runs : runs.filter(r => r.status === filter);
  const activeCount = runs.filter(r => r.status === 'active').length;
  const completedCount = runs.filter(r => r.status === 'completed').length;

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Follow-Up Sequences</h1>
          <p className="text-sm text-muted-foreground">Automated email sequences for referral contacts</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showGuide && <GuideMeButton tourId="referrals-follow-ups" />}
          {showGuide && <CoachTour tourId="referrals-follow-ups" />}
          <Button
            data-coach="fu-enroll"
            onClick={() => { setShowEnroll(true); fetchContacts(); }}
            size="sm"
            className="min-h-[44px]"
          >
            <Zap className="h-4 w-4 mr-1" /> Enroll Contacts
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3" data-coach="fu-stats">
        <Card className="border-none shadow-sm">
          <CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-primary">{activeCount}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Active</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-green-600">{completedCount}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Completed</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-3 text-center">
            <p className="text-2xl font-bold">{runs.length}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total</p>
          </CardContent>
        </Card>
      </div>

      {/* Sequence Preview */}
      <Card className="border-none shadow-sm" data-coach="fu-sequence">
        <CardHeader className="pb-2">
          <button
            onClick={() => setShowSequencePreview(!showSequencePreview)}
            className="flex items-center justify-between w-full"
          >
            <CardTitle className="text-sm flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" />
              Default Sequence Flow
            </CardTitle>
            {showSequencePreview ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </CardHeader>
        {showSequencePreview && (
          <CardContent>
            <div className="space-y-3">
              {defaultSteps.map((step, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                      {i + 1}
                    </div>
                    {i < defaultSteps.length - 1 && <div className="w-px h-8 bg-border mt-1" />}
                  </div>
                  <div className="flex-1 pb-2">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">{step.name}</p>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">Day {step.day}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{step.subject.replace(/\{\{.*?\}\}/g, '...')}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Filter */}
      <div className="flex gap-2 overflow-x-auto pb-1" data-coach="fu-filter">
        {['all', 'active', 'paused', 'completed', 'stopped', 'cancelled'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'px-3 py-1.5 text-xs rounded-full whitespace-nowrap border transition-all',
              filter === f ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:border-primary/30'
            )}
          >
            {f === 'all' ? 'All' : (STATUS_CONFIG[f]?.label || f)} ({f === 'all' ? runs.length : runs.filter(r => r.status === f).length})
          </button>
        ))}
      </div>

      {/* Runs List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filteredRuns.length === 0 ? (
        <div className="text-center py-12">
          <Mail className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No sequences yet</p>
          <p className="text-xs text-muted-foreground mt-1">Enroll contacts to start automated follow-ups</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredRuns.map(run => {
            const statusCfg = STATUS_CONFIG[run.status] || UNKNOWN_STATUS;
            const StatusIcon = statusCfg.icon;
            const isExpanded = expandedRun === run.id;
            const progress = ((run.currentStep) / run.totalSteps) * 100;

            return (
              <Card key={run.id} className="border-none shadow-sm">
                <CardContent className="p-3">
                  <button
                    onClick={() => setExpandedRun(isExpanded ? null : run.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn('p-1.5 rounded-lg', statusCfg.color.split(' ').slice(1).join(' '))}>
                        <StatusIcon className={cn('h-4 w-4', statusCfg.color.split(' ')[0])} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{run.contact?.name || 'Unknown Contact'}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {run.contact?.practiceName || 'No practice'} · Step {run.currentStep + 1}/{run.totalSteps}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-medium', statusCfg.color)}>
                          {statusCfg.label}
                        </span>
                      </div>
                    </div>
                    {/* Progress bar */}
                    <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-border space-y-2">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <p className="text-muted-foreground">Email</p>
                          <p className="font-medium">{run.contact?.email || 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Next Send</p>
                          <p className="font-medium">
                            {run.nextSendAt
                              ? new Date(run.nextSendAt).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
                              : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Enrolled</p>
                          <p className="font-medium">
                            {new Date(run.createdAt).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Sequence</p>
                          <p className="font-medium truncate">{run.sequenceName}</p>
                        </div>
                      </div>
                      {run.status === 'active' && (
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => updateRun(run.id, 'pause')} className="flex-1 text-xs">
                            <Pause className="h-3 w-3 mr-1" /> Pause
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => updateRun(run.id, 'cancel')} className="flex-1 text-xs">
                            <XCircle className="h-3 w-3 mr-1" /> Cancel
                          </Button>
                        </div>
                      )}
                      {run.status === 'paused' && (
                        <Button size="sm" data-agent-send onClick={() => updateRun(run.id, 'resume')} className="w-full text-xs">
                          <Play className="h-3 w-3 mr-1" /> Resume
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Enroll Modal */}
      {showEnroll && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4" onClick={() => setShowEnroll(false)}>
          <Card className="w-full md:max-w-lg rounded-t-2xl md:rounded-2xl max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Enroll in Follow-Up Sequence</CardTitle>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowEnroll(false)}>
                  <XCircle className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Select contacts with email addresses to start automated follow-ups</p>
            </CardHeader>
            <CardContent className="space-y-3">
              {contacts.length === 0 ? (
                <div className="text-center py-6">
                  <Users className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No eligible contacts found</p>
                  <p className="text-xs text-muted-foreground mt-1">Add contacts with email addresses in Referral Builder first</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">{contacts.length} eligible contacts</p>
                    <button
                      onClick={() => {
                        if (selectedContacts.length === contacts.length) setSelectedContacts([]);
                        else setSelectedContacts(contacts.map(c => c.id));
                      }}
                      className="text-xs text-primary font-medium"
                    >
                      {selectedContacts.length === contacts.length ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>
                  <div className="space-y-1 max-h-[300px] overflow-y-auto">
                    {contacts.map(contact => (
                      <label
                        key={contact.id}
                        className={cn(
                          'flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors',
                          selectedContacts.includes(contact.id) ? 'bg-primary/5 border border-primary/20' : 'hover:bg-muted/50 border border-transparent'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={selectedContacts.includes(contact.id)}
                          onChange={() => {
                            setSelectedContacts(prev =>
                              prev.includes(contact.id)
                                ? prev.filter(id => id !== contact.id)
                                : [...prev, contact.id]
                            );
                          }}
                          className="rounded border-border"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{contact.name}</p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {contact.email} {contact.practiceName && `· ${contact.practiceName}`}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                  <Button
                    data-agent-send
                    onClick={enrollContacts}
                    disabled={selectedContacts.length === 0 || enrolling}
                    className="w-full"
                  >
                    {enrolling ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Zap className="h-4 w-4 mr-1" />}
                    Enroll {selectedContacts.length} Contact{selectedContacts.length !== 1 ? 's' : ''}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
