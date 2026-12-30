'use client';

import { useState, useEffect, useCallback } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Mail, Phone, MapPin, Building2, Star, Calendar, Clock,
  MessageSquare, Coffee, FileText, Send, Heart, ChevronRight,
  CheckCircle2, Loader2, Copy, Edit3, Save, X, PhoneCall,
  UserCheck, Gift, Sparkles, AlertTriangle, TrendingUp,
  Activity, Plus, FileSignature, ExternalLink
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter
} from '@/components/ui/dialog';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import { useRouter } from 'next/navigation';
import { FindContactDetails } from '@/components/enrichment/find-contact-details';
import { gradeLabel } from '@/lib/enrichment/grade';
import { useNow } from '@/hooks/use-now';
import { ContactEmailPanel } from '@/components/outreach/contact-email-panel';

// MVP: one mail piece only — the handwritten introduction (Handwrite.io, real pen & ink).
// Offered in-context for contacts we have not reached yet; it opens the Handwritten Introduction studio.
// (Legacy multi-type Card Creator dialog is parked, not deleted — see components/card-creator.tsx.)
const STAGE_CARD: Record<string, { label: string; hint: string }> = {
  to_contact: { label: 'Send a handwritten mail', hint: 'A real handwritten note gets opened. Most cold emails do not.' },
};

interface Contact {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  practiceName?: string | null;
  practiceType?: string | null;
  specialty?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  website?: string | null;
  npi?: string | null;
  enrichedAt?: string | null;
  enrichmentStatus?: string | null;
  leadGrade?: number | null;
  stage: string;
  notes?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  source?: string | null;
  isSample?: boolean;
  lastContactedAt?: string | null;
  nextFollowUpAt?: string | null;
  createdAt?: string;
  healthScore?: number;
}

interface ContactActivity {
  id: string;
  type: string;
  description?: string | null;
  metadata?: any;
  createdAt: string;
}

const stages = [
  { value: 'to_contact', label: 'To Contact', color: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  { value: 'contacted', label: 'Contacted', color: 'bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-300' },
  { value: 'warm', label: 'Warm', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300' },
  { value: 'referring', label: 'Referring', color: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' },
];

const activityTypes = [
  { value: 'email', label: 'Email Sent', icon: Mail },
  { value: 'phone_call', label: 'Phone Call', icon: PhoneCall },
  { value: 'coffee_meeting', label: 'Coffee / Meeting', icon: Coffee },
  { value: 'drop_by', label: 'Office Drop-By', icon: Building2 },
  { value: 'card_sent', label: 'Card Sent', icon: Gift },
  { value: 'text_message', label: 'Text / DM', icon: MessageSquare },
  { value: 'referral_received', label: 'Referral Received', icon: UserCheck },
  { value: 'note', label: 'General Note', icon: FileText },
];

// Stage-to-template mapping
const STAGE_TEMPLATES: Record<string, { templateId: string; label: string; icon: any; color: string }[]> = {
  to_contact: [
    { templateId: 'tpl_intro_email', label: 'Introduction Email', icon: Mail, color: 'bg-violet-50 border-violet-200 dark:bg-violet-950/30 dark:border-violet-800' },
    { templateId: 'tpl_phone_script', label: 'Phone Script', icon: PhoneCall, color: 'bg-slate-50 border-slate-200 dark:bg-slate-950/30 dark:border-slate-800' },
    { templateId: 'tpl_drop_by_checklist', label: 'Drop-By Checklist', icon: FileText, color: 'bg-purple-50 border-purple-200 dark:bg-purple-950/30 dark:border-purple-800' },
  ],
  contacted: [
    { templateId: 'tpl_follow_up', label: 'Follow-Up Email', icon: Send, color: 'bg-violet-50 border-violet-200 dark:bg-violet-950/30 dark:border-violet-800' },
    { templateId: 'tpl_lunch_invite', label: 'Coffee/Lunch Invite', icon: Coffee, color: 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800' },
  ],
  warm: [
    { templateId: 'tpl_lunch_invite', label: 'Coffee/Lunch Invite', icon: Coffee, color: 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800' },
    { templateId: 'tpl_community_intro', label: 'Community Intro Post', icon: MessageSquare, color: 'bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800' },
  ],
  referring: [
    { templateId: 'tpl_thank_you_referral', label: 'Thank-You Letter', icon: Heart, color: 'bg-pink-50 border-pink-200 dark:bg-pink-950/30 dark:border-pink-800' },
    { templateId: 'tpl_holiday_checkin', label: 'Holiday Check-In', icon: Gift, color: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800' },
  ],
};

const followUpOptions = [
  { days: 3, label: '3 days' },
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
  { days: 21, label: '3 weeks' },
  { days: 30, label: '1 month' },
];

function getHealthColor(score: number) {
  if (score >= 75) return { bg: 'bg-emerald-100 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-400', ring: 'ring-emerald-500', label: 'Thriving' };
  if (score >= 50) return { bg: 'bg-violet-100 dark:bg-violet-950/40', text: 'text-violet-700 dark:text-violet-400', ring: 'ring-violet-500', label: 'Healthy' };
  if (score >= 25) return { bg: 'bg-amber-100 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-400', ring: 'ring-amber-500', label: 'Cooling' };
  return { bg: 'bg-red-100 dark:bg-red-950/40', text: 'text-red-700 dark:text-red-400', ring: 'ring-red-500', label: 'Cold' };
}

// Timeline-only types (not offered in the "log a touchpoint" picker).
const TIMELINE_ONLY: Record<string, { label: string; icon: any }> = {
  reply_received: { label: 'Reply received', icon: MessageSquare },
};

function getActivityIcon(type: string) {
  const found = activityTypes.find(a => a.value === type);
  return found?.icon || TIMELINE_ONLY[type]?.icon || Activity;
}

function getActivityLabel(type: string) {
  const found = activityTypes.find(a => a.value === type);
  return found?.label || TIMELINE_ONLY[type]?.label || type.replace(/_/g, ' ');
}

/** The reply text stored on an Inbox "reply_received" activity, without the "Replied by email:" prefix and quotes. */
function replyExcerpt(description?: string | null) {
  return (description || '')
    .replace(/^Replied by email(?: and asked not to be emailed)?:\s*/i, '')
    .replace(/^[“"]|[”"]$/g, '')
    .trim();
}

function formatRelativeDate(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export function ReferralContactDetail({
  contact,
  open,
  onClose,
  onUpdate,
  initialTemplateId,
  onMailIntro,
  onEmailIntro,
  onOpenInbox,
}: {
  contact: Contact | null;
  open: boolean;
  onClose: () => void;
  onUpdate: () => void;
  /** When set, the sheet opens straight into this outreach template (e.g. 'tpl_intro_email'). */
  initialTemplateId?: string | null;
  /** Opens the Handwritten Introduction studio with this contact preselected. */
  onMailIntro?: (contact: Contact) => void;
  /** Opens the Email Outreach composer with this contact preselected (replaces the legacy intro-email dialog when provided). */
  onEmailIntro?: (contact: Contact) => void;
  /** Opens this email reply in the Outreach Inbox. Falls back to the Inbox deep link when not provided. */
  onOpenInbox?: (replyId: string) => void;
}) {
  const now = useNow();
  const [autoFollowUp, setAutoFollowUp] = useState(false);
  const router = useRouter();
  const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
  const [activities, setActivities] = useState<ContactActivity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [editingNotes, setEditingNotes] = useState(false);
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [showLogForm, setShowLogForm] = useState(false);
  const [logType, setLogType] = useState('email');
  const [logDescription, setLogDescription] = useState('');
  const [logFollowUpDays, setLogFollowUpDays] = useState<number | null>(14);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [loggingActivity, setLoggingActivity] = useState(false);
  const [changingStage, setChangingStage] = useState(false);
  const [templates, setTemplates] = useState<Record<string, any>>({});
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [templateEmailDialog, setTemplateEmailDialog] = useState<{ open: boolean; template: any; }>({ open: false, template: null });
  const [templateEmailForm, setTemplateEmailForm] = useState({ recipientEmail: '', subject: '', message: '' });
  const [sendingTemplateEmail, setSendingTemplateEmail] = useState(false);
  const [draftingIntro, setDraftingIntro] = useState(false);
  const [markingReplied, setMarkingReplied] = useState(false);

  const contactId = contact?.id;
  const contactStage = contact?.stage;

  const fetchActivities = useCallback(async () => {
    if (!contactId) return;
    setLoadingActivities(true);
    try {
      const res = await fetch(`/api/referral-contacts/${contactId}/activity`);
      if (res.ok) {
        const data = await res.json();
        setActivities(data?.activities || []);
      }
    } catch {} finally {
      setLoadingActivities(false);
    }
  }, [contactId]);

  const fetchTemplates = useCallback(async () => {
    if (!contactStage) return;
    const stageTemplates = STAGE_TEMPLATES[contactStage];
    if (!stageTemplates || stageTemplates.length === 0) return;
    setLoadingTemplates(true);
    try {
      const ids = stageTemplates.map(t => t.templateId);
      const res = await fetch(`/api/templates?ids=${ids.join(',')}`);
      if (res.ok) {
        const data = await res.json();
        const map: Record<string, any> = {};
        data.templates?.forEach((t: any) => { map[t.id] = t; });
        setTemplates(map);
      }
    } catch {} finally {
      setLoadingTemplates(false);
    }
  }, [contactStage]);

  useEffect(() => {
    if (open && contact) {
      fetchActivities();
      fetchTemplates();
      setNotes(contact.notes || '');
      setShowLogForm(false);
      setEditingNotes(false);
      setAutoFollowUp(false);
      setPendingTemplateId(initialTemplateId || null);
    }
  }, [open, contact, fetchActivities, fetchTemplates, initialTemplateId]);

  const enrollInFollowUps = async () => {
    if (!contact?.id) return;
    try {
      const res = await fetch('/api/follow-up-sequences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactIds: [contact.id] }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.created > 0) toast.success('Automatic follow-ups scheduled if they do not reply.');
      }
    } catch {}
  };

  const saveNotes = async () => {
    if (!contact?.id) return;
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/referral-contacts/${contact.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
      if (res.ok) {
        toast.success('Notes saved');
        setEditingNotes(false);
        onUpdate();
      }
    } catch {
      toast.error('Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const changeStage = async (newStage: string) => {
    if (!contact?.id) return;
    setChangingStage(true);
    try {
      const res = await fetch(`/api/referral-contacts/${contact.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: newStage }),
      });
      if (res.ok) {
        toast.success(`Moved to ${stages.find(s => s.value === newStage)?.label}`);
        onUpdate();
      }
    } catch {
      toast.error('Failed to update stage');
    } finally {
      setChangingStage(false);
    }
  };

  const logActivity = async () => {
    if (!contact?.id) return;
    setLoggingActivity(true);
    try {
      const res = await fetch(`/api/referral-contacts/${contact.id}/activity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: logType,
          description: logDescription || null,
          autoAdvance,
          followUpDays: logFollowUpDays,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        toast.success(
          data?.autoAdvanced
            ? `Touchpoint logged — stage auto-advanced! 🎉`
            : 'Touchpoint logged successfully'
        );
        setShowLogForm(false);
        setLogDescription('');
        setLogType('email');
        fetchActivities();
        onUpdate();
      }
    } catch {
      toast.error('Failed to log activity');
    } finally {
      setLoggingActivity(false);
    }
  };

  const copyContactInfo = (info: string) => {
    navigator.clipboard?.writeText(info);
    toast.success('Copied to clipboard');
  };

  const fillTemplate = (templateId: string) => {
    if (templateId === 'tpl_intro_email' && onEmailIntro && contact) {
      onEmailIntro(contact);
      return;
    }
    const tpl = templates[templateId];
    if (!tpl || !contact) return;
    let content = tpl.content as string;
    content = content.replace(/\{\{contactName\}\}/g, contact.name || '');
    content = content.replace(/\{\{userName\}\}/g, '');
    content = content.replace(/\{\{city\}\}/g, contact.city || contact.state || '');
    content = content.replace(/\{\{specialties\}\}/g, contact.specialty || '');
    content = content.replace(/\{\{practiceName\}\}/g, contact.practiceName || '');
    content = content.replace(/\{\{services\}\}/g, '');
    content = content.replace(/\{\{insurances\}\}/g, '');
    content = content.replace(/\{\{phoneNumber\}\}/g, contact.phone || '');
    content = content.replace(/\{\{followUpAction\}\}/g, 'an email');
    content = content.replace(/\{\{patientFirstName\}\}/g, '[Patient Name]');
    content = content.replace(/\{\{reviewLink\}\}/g, '[Review Link]');
    let subject = (tpl.subject || tpl.name || '') as string;
    subject = subject.replace(/\{\{contactName\}\}/g, contact.name || '');
    subject = subject.replace(/\{\{practiceName\}\}/g, contact.practiceName || '');
    setTemplateEmailForm({
      recipientEmail: contact.email || '',
      subject,
      message: content,
    });
    setTemplateEmailDialog({ open: true, template: tpl });
  };

  // "Add & reach out": once templates have loaded, open the requested one automatically.
  useEffect(() => {
    if (pendingTemplateId && templates[pendingTemplateId] && !loadingTemplates) {
      fillTemplate(pendingTemplateId);
      setPendingTemplateId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingTemplateId, templates, loadingTemplates]);

  const sendTemplateEmail = async () => {
    if (!contact?.id) return;
    setSendingTemplateEmail(true);
    try {
      const res = await fetch('/api/referral-contacts/send-outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactId: contact.id,
          recipientEmail: templateEmailForm.recipientEmail,
          subject: templateEmailForm.subject,
          message: templateEmailForm.message,
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.sandbox) toast.success(`Test mode: the email went to ${data.sandboxTarget || 'your own inbox'} instead of ${contact.name}.`);
        else toast.success(`Email sent to ${contact.name}!`);
        if (data?.downgraded) toast.warning(data.downgradeReason || 'Sent as plain text — branded emails are a Pro feature.');
        setTemplateEmailDialog({ open: false, template: null });
        if (autoFollowUp) await enrollInFollowUps();
        onUpdate();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err?.reason || err?.error || 'Failed to send email');
      }
    } catch {
      toast.error('Send failed');
    } finally {
      setSendingTemplateEmail(false);
    }
  };

  // §4.3 — grounded AI introduction (same text is reused for the handwritten card)
  const draftIntroWithAI = async () => {
    if (!contact?.id) return;
    setDraftingIntro(true);
    try {
      const res = await fetch(`/api/referral-contacts/${contact.id}/intro-draft`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setTemplateEmailForm(f => ({ ...f, subject: data.subject || f.subject, message: data.message || f.message }));
        if (Array.isArray(data.issues) && data.issues.length > 0) toast.message('Draft ready — please read it over before sending.');
        else toast.success('Introduction drafted from your practice profile.');
      } else {
        toast.error(data?.message || data?.error || 'Could not draft the introduction');
      }
    } catch { toast.error('Could not draft the introduction'); }
    finally { setDraftingIntro(false); }
  };

  // §4.4 — one-tap "They replied"
  const markReplied = async () => {
    if (!contact?.id) return;
    setMarkingReplied(true);
    try {
      const res = await fetch(`/api/referral-contacts/${contact.id}/activity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'reply_received', description: 'They replied' }),
      });
      if (res.ok) { toast.success('Marked as replied'); fetchActivities(); onUpdate(); }
      else toast.error('Could not save');
    } catch { toast.error('Could not save'); }
    finally { setMarkingReplied(false); }
  };

  if (!contact) return null;

  const healthScore = contact.healthScore ?? 0;
  const healthConfig = getHealthColor(healthScore);
  const currentStage = stages.find(s => s.value === contact.stage) || stages[0];
  const daysSinceContact = contact.lastContactedAt
    ? Math.floor((now - new Date(contact.lastContactedAt).getTime()) / 86400000)
    : null;
  const daysUntilFollowUp = contact.nextFollowUpAt
    ? Math.floor((new Date(contact.nextFollowUpAt).getTime() - now) / 86400000)
    : null;

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto p-0">
        {/* Header */}
        <div className="bg-gradient-to-br from-[#23864f] to-[#0a6e9a] p-5 pb-6 text-white">
          <SheetHeader className="mb-4">
            <SheetTitle className="text-white text-lg flex items-center gap-2">
              {contact.name}
              {contact.isSample && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-white/20 text-white/80">Sample</span>
              )}
            </SheetTitle>
          </SheetHeader>
          <div className="flex items-center gap-3 text-sm text-white/80">
            {contact.practiceName && (
              <span className="flex items-center gap-1"><Building2 className="w-3.5 h-3.5" />{contact.practiceName}</span>
            )}
            {contact.specialty && (
              <span className="flex items-center gap-1">• {contact.specialty}</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-3">
            <Badge className={currentStage.color}>{currentStage.label}</Badge>
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium ${healthConfig.bg} ${healthConfig.text}`}>
              <div className={`w-2 h-2 rounded-full ${healthScore >= 75 ? 'bg-emerald-500' : healthScore >= 50 ? 'bg-violet-500' : healthScore >= 25 ? 'bg-amber-500' : 'bg-red-500'}`} />
              {healthScore}/100 — {healthConfig.label}
            </div>
            {typeof contact.leadGrade === 'number' && (
              <span className="px-2 py-1 rounded-full text-xs font-medium bg-white/20 text-white" title="Lead grade: how much of this lead is backed by public sources">
                Lead {contact.leadGrade} · {gradeLabel(contact.leadGrade).label}
              </span>
            )}
          </div>
          {contact.rating && (
            <div className="flex items-center gap-1 mt-2 text-sm text-white/70">
              <Star className="w-3.5 h-3.5 text-yellow-400" />
              {contact.rating} {contact.reviewCount ? `(${contact.reviewCount} reviews)` : ''}
            </div>
          )}
        </div>

        <div className="p-5 space-y-5">
          {/* Quick Actions */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Quick Actions</h4>
            <div className="grid grid-cols-2 gap-2">
              {contact.email && (
                <Button variant="outline" size="sm" className="justify-start gap-2 text-xs" onClick={() => copyContactInfo(contact.email!)}>
                  <Mail className="w-3.5 h-3.5" /> Copy Email
                </Button>
              )}
              {contact.phone && (
                <Button variant="outline" size="sm" className="justify-start gap-2 text-xs" onClick={() => copyContactInfo(contact.phone!)}>
                  <Phone className="w-3.5 h-3.5" /> Copy Phone
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="justify-start gap-2 text-xs col-span-2"
                onClick={() => setShowLogForm(!showLogForm)}
              >
                <Plus className="w-3.5 h-3.5" /> Log a Touchpoint
              </Button>
              <Button
                size="sm"
                className="justify-start gap-2 text-xs col-span-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => { setLogType('referral_received'); setLogFollowUpDays(30); setShowLogForm(true); }}
              >
                <UserCheck className="w-3.5 h-3.5" /> Log a referral received
              </Button>
            </div>
          </div>

          {/* Log Touchpoint Form */}
          <AnimatePresence>
            {showLogForm && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <Card className="border-primary/30 bg-primary/5">
                  <CardContent className="pt-4 pb-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold">Log Touchpoint</h4>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowLogForm(false)}>
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                    <div>
                      <Label className="text-xs">Type</Label>
                      <div className="grid grid-cols-4 gap-1.5 mt-1">
                        {activityTypes.map(at => {
                          const Icon = at.icon;
                          return (
                            <button
                              key={at.value}
                              onClick={() => setLogType(at.value)}
                              className={`flex flex-col items-center gap-1 p-2 rounded-lg text-[10px] transition-colors border ${
                                logType === at.value
                                  ? 'border-primary bg-primary/10 text-primary font-medium'
                                  : 'border-transparent bg-muted/50 text-muted-foreground hover:bg-muted'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              {at.label.split(' ')[0]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Notes (optional)</Label>
                      <Textarea
                        value={logDescription}
                        onChange={e => setLogDescription(e.target.value)}
                        placeholder="What happened? Key details..."
                        className="mt-1 text-xs h-16 resize-none"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Schedule Follow-Up</Label>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {followUpOptions.map(opt => (
                          <button
                            key={opt.days}
                            onClick={() => setLogFollowUpDays(logFollowUpDays === opt.days ? null : opt.days)}
                            className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
                              logFollowUpDays === opt.days
                                ? 'border-primary bg-primary/10 text-primary font-medium'
                                : 'border-muted bg-muted/30 text-muted-foreground hover:bg-muted'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="autoAdvance"
                        checked={autoAdvance}
                        onChange={e => setAutoAdvance(e.target.checked)}
                        className="rounded"
                      />
                      <label htmlFor="autoAdvance" className="text-xs text-muted-foreground">
                        Auto-advance to next stage
                      </label>
                    </div>
                    <Button
                      onClick={logActivity}
                      disabled={loggingActivity}
                      size="sm"
                      className="w-full gap-2"
                    >
                      {loggingActivity ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      Log Touchpoint
                    </Button>
                    {(contact.stage === 'contacted' || contact.stage === 'to_contact') && (
                      <Button onClick={markReplied} disabled={markingReplied} size="sm" variant="outline" className="w-full gap-2">
                        {markingReplied ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MessageSquare className="w-3.5 h-3.5" />}
                        They replied
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Contact Info */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Contact Info</h4>
            <div className="space-y-1.5 text-sm">
              {contact.email && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{contact.email}</span>
                </div>
              )}
              {contact.phone && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{contact.phone}</span>
                </div>
              )}
              {(contact.city || contact.state || contact.address) && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{[contact.address, contact.city, contact.state].filter(Boolean).join(', ')}</span>
                </div>
              )}
              {contact.website && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                  <a href={contact.website} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">{contact.website}</a>
                </div>
              )}
              {contact.npi && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <FileSignature className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>NPI {contact.npi}</span>
                </div>
              )}
              {!contact.email && !contact.phone && !contact.city && !contact.website && !contact.npi && (
                <p className="text-xs text-muted-foreground italic">No contact details added yet</p>
              )}
            </div>
          </div>

          {/* Every known address + email history (one source of truth: ContactEnrichmentField + OutreachEmail) */}
          <ContactEmailPanel contactId={contact.id} isSample={contact.isSample} onChanged={onUpdate} />

          {/* Find contact details (enrichment) */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Find Contact Details</h4>
            <FindContactDetails
              contactId={contact.id}
              isSample={contact.isSample}
              onApplied={onUpdate}
              onContactAdded={onUpdate}
              practice={{
                name: contact.name,
                practiceName: contact.practiceName,
                practiceType: contact.practiceType,
                address: contact.address,
                city: contact.city,
                state: contact.state,
                zipCode: contact.zipCode,
              }}
            />
          </div>

          <Separator />

          {/* Stage Management */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Pipeline Stage</h4>
            <div className="flex gap-1">
              {stages.map((s, i) => {
                const isActive = s.value === contact.stage;
                const stageIdx = stages.findIndex(st => st.value === contact.stage);
                const isPast = i < stageIdx;
                return (
                  <button
                    key={s.value}
                    onClick={() => !isActive && changeStage(s.value)}
                    disabled={changingStage || isActive}
                    className={`flex-1 py-2 px-1 rounded-lg text-[10px] font-medium transition-all text-center ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : isPast
                          ? 'bg-primary/10 text-primary hover:bg-primary/20'
                          : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stage-Aware Suggested Outreach */}
          {STAGE_TEMPLATES[contact.stage] && STAGE_TEMPLATES[contact.stage].length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                <FileSignature className="w-3.5 h-3.5" /> Suggested Outreach
              </h4>
              <div className="space-y-1.5">
                {STAGE_TEMPLATES[contact.stage].map((st) => {
                  const Icon = st.icon;
                  const tpl = templates[st.templateId];
                  return (
                    <button
                      key={st.templateId}
                      onClick={() => fillTemplate(st.templateId)}
                      disabled={!tpl || loadingTemplates}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all hover:shadow-sm ${st.color} disabled:opacity-50`}
                    >
                      <div className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/10 flex items-center justify-center flex-shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate">{st.label}</p>
                        <p className="text-[10px] text-muted-foreground">Pre-filled for {contact.name}</p>
                      </div>
                      <Send className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                    </button>
                  );
                })}
                {STAGE_CARD[contact.stage] && (
                  <button
                    onClick={() => (onMailIntro ? onMailIntro(contact) : router.push('/referrals?tab=cards'))}
                    className="w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all hover:shadow-sm bg-rose-50 border-rose-200 dark:bg-rose-950/30 dark:border-rose-800"
                  >
                    <div className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/10 flex items-center justify-center flex-shrink-0">
                      <Gift className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate">{STAGE_CARD[contact.stage].label}</p>
                      <p className="text-[10px] text-muted-foreground">{STAGE_CARD[contact.stage].hint}</p>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Follow-Up Status */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Follow-Up Status</h4>
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">
                  {daysSinceContact !== null
                    ? daysSinceContact === 0 ? 'Contacted today' : `Last contact: ${daysSinceContact}d ago`
                    : 'Never contacted'}
                </span>
              </div>
              {daysUntilFollowUp !== null && (
                <div className={`flex items-center gap-1.5 ${daysUntilFollowUp < 0 ? 'text-red-600' : daysUntilFollowUp <= 3 ? 'text-amber-600' : 'text-muted-foreground'}`}>
                  <Calendar className="w-3.5 h-3.5" />
                  <span className="text-xs font-medium">
                    {daysUntilFollowUp < 0 ? `Overdue by ${Math.abs(daysUntilFollowUp)}d` : daysUntilFollowUp === 0 ? 'Follow up today!' : `Follow up in ${daysUntilFollowUp}d`}
                  </span>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Notes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notes</h4>
              {!editingNotes ? (
                <Button variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={() => setEditingNotes(true)}>
                  <Edit3 className="w-3 h-3" /> Edit
                </Button>
              ) : (
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => { setEditingNotes(false); setNotes(contact.notes || ''); }}>
                    Cancel
                  </Button>
                  <Button size="sm" className="h-6 text-xs gap-1" onClick={saveNotes} disabled={savingNotes}>
                    {savingNotes ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Save
                  </Button>
                </div>
              )}
            </div>
            {editingNotes ? (
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="text-sm h-24 resize-none"
                placeholder="Add personal notes — birthdays, kids' names, shared interests, conversation topics..."
              />
            ) : (
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {contact.notes || 'No notes yet. Add personal details to make your outreach warmer.'}
              </p>
            )}
          </div>

          <Separator />

          {/* Activity Timeline */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Activity Timeline</h4>
              <span className="text-[10px] text-muted-foreground">{activities.length} entries</span>
            </div>
            {loadingActivities ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : activities.length === 0 ? (
              <div className="text-center py-6">
                <Activity className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">No activity yet. Log your first touchpoint above.</p>
              </div>
            ) : (
              <div className="space-y-0">
                {activities.map((a, i) => {
                  const Icon = getActivityIcon(a.type);
                  const replyId: string | null = a.type === 'reply_received' && typeof a.metadata?.replyId === 'string' ? a.metadata.replyId : null;
                  if (replyId) {
                    const excerpt = replyExcerpt(a.description);
                    const optOut = a.metadata?.intent === 'opt_out';
                    const openReply = () => {
                      if (onOpenInbox) onOpenInbox(replyId);
                      else router.push(`/referrals?tab=pipeline&inbox=${encodeURIComponent(replyId)}`);
                    };
                    return (
                      <div key={a.id} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="w-7 h-7 rounded-full bg-violet-100 dark:bg-violet-950/60 flex items-center justify-center flex-shrink-0">
                            <Icon className="w-3.5 h-3.5 text-violet-700 dark:text-violet-300" />
                          </div>
                          {i < activities.length - 1 && <div className="w-px flex-1 bg-border my-1" />}
                        </div>
                        <div className="pb-4 flex-1 min-w-0">
                          <p className="text-sm font-medium flex items-center gap-2 flex-wrap">
                            Reply received
                            <span className="text-[10px] font-normal text-muted-foreground">by email</span>
                            {optOut && <Badge variant="outline" className="text-[10px] border-amber-300 text-amber-800 dark:border-amber-800 dark:text-amber-300">Asked not to be emailed</Badge>}
                          </p>
                          {excerpt && (
                            <button
                              type="button"
                              onClick={openReply}
                              className="mt-1.5 w-full text-left rounded-lg bg-violet-50/70 dark:bg-violet-950/30 border-l-2 border-violet-400 px-3 py-2 text-xs text-foreground/80 leading-relaxed line-clamp-3 hover:bg-violet-50 dark:hover:bg-violet-950/50 transition-colors"
                            >
                              {excerpt}
                            </button>
                          )}
                          <div className="flex items-center gap-3 mt-1.5">
                            <button
                              type="button"
                              onClick={openReply}
                              className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 dark:text-violet-300 hover:underline underline-offset-2"
                            >
                              Open in Inbox <ChevronRight className="w-3 h-3" />
                            </button>
                            <span className="text-[10px] text-muted-foreground">{formatRelativeDate(a.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div key={a.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                          <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                        </div>
                        {i < activities.length - 1 && <div className="w-px flex-1 bg-border my-1" />}
                      </div>
                      <div className="pb-4 flex-1 min-w-0">
                        <p className="text-sm font-medium">{getActivityLabel(a.type)}</p>
                        {a.description && <p className="text-xs text-muted-foreground mt-0.5">{a.description}</p>}
                        <p className="text-[10px] text-muted-foreground mt-1">{formatRelativeDate(a.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Meta info */}
          <div className="text-[10px] text-muted-foreground pt-2 border-t">
            <div className="flex justify-between">
              <span>Added {contact.createdAt ? formatRelativeDate(contact.createdAt) : 'Unknown'}</span>
              <span>Source: {contact.source || 'Manual'}</span>
            </div>
          </div>
        </div>
      </SheetContent>

      {/* Template Email Send Dialog */}
      <Dialog open={templateEmailDialog.open} onOpenChange={(open) => { if (!open) setTemplateEmailDialog({ open: false, template: null }); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Mail className="w-5 h-5" /> Send Outreach Email</DialogTitle>
            <DialogDescription>
              Template pre-filled for {contact?.name}. Edit anything before sending.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Recipient Email</Label>
              <Input
                value={templateEmailForm.recipientEmail}
                onChange={e => setTemplateEmailForm(f => ({ ...f, recipientEmail: e.target.value }))}
                placeholder="provider@example.com"
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">Subject</Label>
              <Input
                value={templateEmailForm.subject}
                onChange={e => setTemplateEmailForm(f => ({ ...f, subject: e.target.value }))}
                className="mt-1"
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">Message</Label>
                {templateEmailDialog.template?.id === 'tpl_intro_email' && (
                  <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={draftIntroWithAI} disabled={draftingIntro}>
                    {draftingIntro ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    Write with AI
                  </Button>
                )}
              </div>
              <Textarea
                value={templateEmailForm.message}
                onChange={e => setTemplateEmailForm(f => ({ ...f, message: e.target.value }))}
                className="mt-1 h-48 text-sm"
              />
            </div>
            <label className="flex items-start gap-2.5 rounded-lg border bg-muted/40 p-3 cursor-pointer">
              <Checkbox checked={autoFollowUp} onCheckedChange={(v) => setAutoFollowUp(v === true)} className="mt-0.5" />
              <span className="text-xs leading-relaxed">
                <span className="font-medium">Follow up automatically if no reply</span>
                <span className="block text-muted-foreground">We&apos;ll schedule a short, polite follow-up sequence for you. Cancel any time from Follow-Ups.</span>
              </span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTemplateEmailDialog({ open: false, template: null })}>Cancel</Button>
            <Button
              data-agent-send
              onClick={sendTemplateEmail}
              disabled={sendingTemplateEmail || !templateEmailForm.recipientEmail || !templateEmailForm.message}
            >
              {sendingTemplateEmail ? <><Loader2 className="w-4 h-4 animate-spin mr-1" /> Sending...</> : <><Send className="w-4 h-4 mr-1" /> Send Email</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </Sheet>
  );
}
