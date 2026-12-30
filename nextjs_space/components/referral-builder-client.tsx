'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { PipelineDragDrop, PipelineDropColumn, PipelineDraggableCard } from '@/components/referral-pipeline-dnd';
import { trackEvent } from '@/lib/track-event';
import { refreshJourney } from '@/hooks/use-feature-access';
import { cn } from '@/lib/utils';

import { ProofForecast } from '@/components/proof-forecast';
import { CoachTour, GuideMeButton, emitCoachEvent, startCoachTour, COACH_BEGIN_EVENT } from '@/components/coach-tour';
import { MasteryBar } from '@/components/mastery-bar';
import { ProfileGapCard, REFERRAL_GAP_COPY } from '@/components/profile-gap-card';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MailLocationFields } from '@/components/mail-location-fields';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  Users, Plus, Search, Mail, Phone, Building2, MapPin, Star, Send, Shield,
  ArrowLeft, ArrowRight, MoreHorizontal, Trash2, Edit, ChevronRight, ChevronDown,
  Sparkles, Loader2, MessageSquare, Clock, AlertTriangle, CheckCircle2, Copy, Zap, Lightbulb,
  UserPlus, RefreshCw, Compass, TrendingUp, Heart, Activity, Timer, Target, Globe, PenTool, Inbox,
  MailX, PhoneOff, ChevronUp, Wand2, Download
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { toast } from 'sonner';
import { showContactSaveError } from '@/lib/contact-save-error';
import { useSession } from 'next-auth/react';
import { Checkbox } from '@/components/ui/checkbox';
import { BulkFindDetails, MAX_BULK } from '@/components/enrichment/bulk-find-details';
import { gradeLabel } from '@/lib/enrichment/grade';
import { confidenceTier, sourceLabels, VERIFIED_MIN } from '@/lib/enrichment/confidence';
import type { PhoneFact } from '@/lib/referrals/discover';
import { FirstTimeExperience } from '@/components/first-time-experience';
import { ReferralContactDetail } from '@/components/referral-contact-detail';
import { TopPartnersCard } from '@/components/top-partners-card';
import { ReferralPoolCard, ReferralPoolStrip } from '@/components/referral-pool-card';
// NetworkMap removed — user requested Network tab removal
import { PostcardStudio } from '@/components/postcard-studio';
import { ReachOutDialog, EmailStatusChip, EMAIL_RE as HANDOFF_EMAIL_RE, type HandoffFields } from '@/components/outreach/contact-handoff';
import { ALL_CAMPAIGNS, CampaignBar, CampaignNameField, DuplicateCampaignDialog, LeadSkeletonGrid, ManageCampaignsDialog, ProvenancePill, withinWindow, type DateWindow } from '@/components/discover-campaigns';
import { defaultCampaignName, type CampaignFull, type CampaignSummary } from '@/lib/lead-search/campaigns';
import { FollowUpSequencesClient } from '@/components/follow-up-sequences-client';
import { GatedPage } from '@/components/gated-page';
import { EmailComposer } from '@/components/outreach/email-composer';
import { OutreachStatsStrip } from '@/components/outreach/outreach-stats-strip';
import { AddressCascade } from '@/components/address-cascade';
import { SearchProgressBar, type SearchProgressSource } from '@/components/search-progress-bar';
import { OutreachTab } from '@/components/outreach/outreach-tab';
import type { ReplyRequest } from '@/components/outreach/inbox-types';

/** Google Nearby returns "123 Main St, Portland" — keep only the street line so envelopes read correctly. */
function streetOnly(address?: string | null, city?: string | null): string | undefined {
  if (!address) return undefined;
  const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1 && city && parts[parts.length - 1].toLowerCase() === city.toLowerCase()) parts.pop();
  return parts.join(', ') || undefined;
}

interface Contact extends HandoffFields {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  practiceName: string | null;
  practiceType: string | null;
  specialty: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zipCode?: string | null;
  website?: string | null;
  npi?: string | null;
  enrichedAt?: string | null;
  enrichmentStatus?: string | null;
  leadGrade?: number | null;
  stage: string;
  rating: number | null;
  reviewCount: number | null;
  notes: string | null;
  source: string | null;
  isSample?: boolean;
  createdAt: string;
  lastContactedAt?: string | null;
  nextFollowUpAt?: string | null;
  healthScore?: number;
}

interface PipelineStats {
  totalContacts: number;
  stageBreakdown: Record<string, number>;
  needsFollowUp: number;
  conversionRate: number;
  avgTouchpoints: number;
  activitiesThisMonth: number;
  timeSavedMinutes: number;
  avgHealthScore: number;
  contactHealthScores: Array<{ id: string; healthScore: number }>;
  totalReferralsReceived?: number;
  referralsByContact?: Record<string, { name: string; practiceName: string | null; count: number }>;
}

const stages = [
  { value: 'to_contact', label: 'To Contact', color: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300', dotColor: 'bg-slate-400' },
  { value: 'contacted', label: 'Contacted', color: 'bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-300', dotColor: 'bg-violet-500' },
  { value: 'warm', label: 'Warm', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300', dotColor: 'bg-amber-500' },
  { value: 'referring', label: 'Referring', color: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300', dotColor: 'bg-green-500' },
];

interface FollowUpNudge {
  contactName: string;
  contactId: string;
  urgency: 'high' | 'medium' | 'low';
  action: string;
  reason: string;
  draftMessage: string;
}

function getHealthColor(score: number) {
  if (score >= 75) return 'bg-emerald-500';
  if (score >= 50) return 'bg-violet-500';
  if (score >= 25) return 'bg-amber-500';
  return 'bg-red-500';
}

function formatDaysAgo(dateStr: string | null | undefined) {
  if (!dateStr) return null;
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return '1d ago';
  return `${days}d ago`;
}

// Per-tab walkthroughs: auto-open on the first click of each tab, replayable via "Guide me: this tab".
const TAB_GUIDES: Record<string, string> = {
  discover: 'referrals-discover-tab',
  list: 'referrals-contacts-tab',
  pipeline: 'referrals-pipeline-tab',
  send: 'referrals-send-tab',
  'follow-ups': 'referrals-follow-ups',
};
const GUIDE_TABS: Record<string, string> = {
  'referrals-add-contact': 'discover',
  'referrals-follow-ups': 'follow-ups',
  'referrals-discover-tab': 'discover',
  'referrals-contacts-tab': 'list',
  'referrals-pipeline-tab': 'pipeline',
  'referrals-send-tab': 'send',
  'referrals-send-email': 'send',
  'referrals-handwritten-card': 'send',
};
const tabGuideSeenKey = (id: string) => `tab_guide_seen_${id}`;

/**
 * Email + phone lines on a discovered provider card. Always shows both, with an
 * explicit "not found" state so the member knows what's missing before adding.
 * Scored values carry a "Verified" (≥80) or "Likely" (60–79) chip; an unscored
 * 'guessed' email (common practice inbox) is flagged as "likely".
 */
/** Confidence pill for a discovered email/phone; nothing when unscored. */
function ConfidenceChip({ confidence, sources }: { confidence?: number; sources?: string[] }) {
  const tier = confidenceTier(confidence);
  if (tier !== 'verified' && tier !== 'likely' && tier !== 'low') return null;
  const seen = sourceLabels(sources);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-[10px] px-1.5 rounded-full font-semibold flex-shrink-0',
        tier === 'verified'
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
          : tier === 'likely'
          ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
          : 'bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300',
      )}
      title={seen ? `Seen on: ${seen}` : tier === 'low' ? 'Found but not yet corroborated — double-check before reaching out' : undefined}
    >
      {tier === 'verified' && <CheckCircle2 className="w-2.5 h-2.5" />}
      {tier === 'verified' ? 'Verified' : tier === 'likely' ? 'Likely' : 'Unverified'}
    </span>
  );
}

/** Highest contact confidence on a discovered provider (best of its emails + phone + phone facts). */
function providerBestConfidence(p: any): number | undefined {
  const vals: number[] = [];
  if (Array.isArray(p?.emails)) for (const e of p.emails) if (typeof e?.confidence === 'number') vals.push(e.confidence);
  if (typeof p?.phoneConfidence === 'number') vals.push(p.phoneConfidence);
  if (Array.isArray(p?.phoneFacts)) for (const f of p.phoneFacts) if (typeof f?.confidence === 'number') vals.push(f.confidence);
  return vals.length ? Math.max(...vals) : undefined;
}

function providerHasContact(p: any): boolean {
  return (p?.emails?.length ?? 0) > 0 || Boolean(p?.phone) || (p?.phoneFacts?.length ?? 0) > 0 || Boolean(p?.email);
}

/** Card-level quality badge summarising how well the contact info is backed by sources. */
function ProviderQualityBadge({ provider }: { provider: any }) {
  if (!providerHasContact(provider)) {
    return <span className="inline-flex items-center text-[10px] px-1.5 rounded-full font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">Needs more info</span>;
  }
  const tier = confidenceTier(providerBestConfidence(provider));
  if (tier === 'verified') return <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"><CheckCircle2 className="w-2.5 h-2.5" />Verified contact</span>;
  if (tier === 'likely') return <span className="inline-flex items-center text-[10px] px-1.5 rounded-full font-semibold bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">Worth a try</span>;
  return <span className="inline-flex items-center text-[10px] px-1.5 rounded-full font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">Unverified contact</span>;
}

const DISCOVERY_SOURCE_LABEL: Record<string, string> = { npi: 'NPI Registry', google: 'Google', apify: 'Psychology Today', serper: 'Google Maps / web search' };

/** What a phone line is for (identity-graph label) — shown as muted text next to the number. */
const PHONE_LABEL: Record<string, string> = { front_desk: 'Front desk', registry: 'NPI-registered', switchboard: 'Switchboard', directory_forwarding: 'Directory line' };
/** Purpose of an email inbox, when it's clearly a specific one. */
const EMAIL_LABEL: Record<string, string> = { referral: 'Referral inbox', billing: 'Billing', direct: 'Direct' };

function ProviderContactLines({ emails, email, emailStatus, phone, phoneConfidence, phoneSources, phoneFacts }: { emails?: any[]; email?: string | null; emailStatus?: string; phone?: string | null; phoneConfidence?: number; phoneSources?: string[]; phoneFacts?: PhoneFact[] }) {
  // Unify the engine's captured email list (EmailEvidence[]) with any single
  // email added by the per-card deep enrichment, de-duplicated case-insensitively.
  const list: { email: string; status?: string; confidence?: number; sources?: string[]; label?: string }[] = [];
  const seen = new Set<string>();
  if (Array.isArray(emails)) {
    for (const e of emails) {
      const addr = typeof e === 'string' ? e : e?.email;
      if (addr && !seen.has(addr.toLowerCase())) {
        seen.add(addr.toLowerCase());
        list.push(typeof e === 'string' ? { email: addr } : { email: addr, status: e?.status, confidence: e?.confidence, sources: e?.sources, label: e?.label });
      }
    }
  }
  if (email && !seen.has(email.toLowerCase())) { seen.add(email.toLowerCase()); list.push({ email, status: emailStatus }); }
  return (
    <div className="flex flex-col gap-1 mt-2 text-[11px]">
      {list.length > 0 ? (
        list.map((e, idx) => (
          <span key={idx} className="flex items-center gap-1 text-foreground/80" title={e.status === 'guessed' ? 'Likely practice inbox — double-check before sending' : 'Public email found via NPI / Google / scraped sources'}>
            <Mail className="w-3 h-3 flex-shrink-0 text-sky-600" />
            <span className="truncate">{e.email}</span>
            {e.label && EMAIL_LABEL[e.label] && <span className="text-muted-foreground flex-shrink-0">· {EMAIL_LABEL[e.label]}</span>}
            {typeof e.confidence === 'number'
              ? <ConfidenceChip confidence={e.confidence} sources={e.sources} />
              : e.status === 'guessed' && <span className="text-amber-600 dark:text-amber-400 font-medium flex-shrink-0">(likely)</span>}
          </span>
        ))
      ) : (
        <span className="flex items-center gap-1 text-muted-foreground/60">
          <MailX className="w-3 h-3 flex-shrink-0" /> No email found
        </span>
      )}
      {phoneFacts && phoneFacts.length > 0 ? (
        phoneFacts.map((f) => {
          const purpose = f.practice ? 'Practice line' : PHONE_LABEL[f.label];
          return (
            <span key={f.phone} className="flex items-center gap-1 text-foreground/80">
              <Phone className="w-3 h-3 flex-shrink-0 text-emerald-600" />{f.phone}
              {purpose && <span className="text-muted-foreground flex-shrink-0">· {purpose}</span>}
              <ConfidenceChip confidence={f.confidence} sources={f.sources} />
            </span>
          );
        })
      ) : phone ? (
        <span className="flex items-center gap-1 text-foreground/80">
          <Phone className="w-3 h-3 flex-shrink-0 text-emerald-600" />{phone}
          <ConfidenceChip confidence={phoneConfidence} sources={phoneSources} />
        </span>
      ) : (
        <span className="flex items-center gap-1 text-muted-foreground/60">
          <PhoneOff className="w-3 h-3 flex-shrink-0" /> No phone number found
        </span>
      )}
    </div>
  );
}

export function ReferralBuilderClient({ initialTab = 'discover', initialMailSub = null, initialExpanded = true, navigationKey = '', focus = null }: { initialTab?: string; initialMailSub?: 'handwritten' | 'email' | null; initialExpanded?: boolean; navigationKey?: string; focus?: 'discover' | 'send' | 'pipeline' | null } = {}) {
  const { data: session } = useSession() || {};
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  /** Contacts tab quick filter, driven by the email outcome chips (OutreachEmail rows). */
  const [listFilter, setListFilter] = useState<'all' | 'opened' | 'replied' | 'bounced' | 'no_email'>('all');
  const matchesListFilter = (c: Contact) => {
    if (listFilter === 'all') return true;
    if (listFilter === 'no_email') return !c.isSample && !c.email;
    if (listFilter === 'opened') return c.lastEmailStatus === 'opened' || c.lastEmailStatus === 'clicked' || c.lastEmailStatus === 'replied';
    return c.lastEmailStatus === listFilter;
  };
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const pendingStageMoves = useRef(new Set<string>());
  const [savingStageIds, setSavingStageIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [activeTab, setActiveTabValue] = useState(initialTab);
  const [expanded, setExpanded] = useState<'network' | 'mail' | null>(initialExpanded ? initialTab === 'send' ? 'mail' : 'network' : null);
  const lastNetworkTab = useRef(initialTab === 'send' ? 'discover' : initialTab);
  const setActiveTab = useCallback((next: string) => {
    setActiveTabValue(next);
    if (next !== 'send') lastNetworkTab.current = next;
    setExpanded(next === 'send' ? 'mail' : 'network');
  }, []);
  const toggleSection = (section: 'network' | 'mail') => {
    if (expanded === section) setExpanded(null);
    else setActiveTab(section === 'mail' ? 'send' : lastNetworkTab.current);
  };
  const [newContact, setNewContact] = useState({
    name: '', email: '', phone: '', practiceName: '', practiceType: 'therapist',
    specialty: '', city: '', state: '', zipCode: '', notes: '',
  });
  // AI Follow-Up Coach
  const [nudges, setNudges] = useState<FollowUpNudge[]>([]);
  const [coachSummary, setCoachSummary] = useState('');
  const [coachLoading, setCoachLoading] = useState(false);
  const [copiedNudge, setCopiedNudge] = useState<string | null>(null);
  // Auto-referral discovery
  const [discoveredReferrals, setDiscoveredReferrals] = useState<any[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [addingReferral, setAddingReferral] = useState<string | null>(null);
  // NPI Registry discovery
  const [npiProviders, setNpiProviders] = useState<any[]>([]);
  const [npiLoading, setNpiLoading] = useState(false);
  const [npiError, setNpiError] = useState<string | null>(null);
  const [discoverMode, setDiscoverMode] = useState<'npi' | 'google' | 'ai'>('npi');
  // Quality filter for discovered partners: 'all' shows every match (graded by badges),
  // 'verified' shows only those with a source-confirmed (Verified-grade) email or phone.
  const [qualityFilter, setQualityFilter] = useState<'all' | 'verified'>('all');
  const [discoverSearched, setDiscoverSearched] = useState({ npi: false, google: false, ai: false });
  // Saved lead-search campaigns (data bank). Results shown always belong to the
  // active campaign, or to every campaign merged when "All campaigns" is chosen.
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [activeCampaignId, setActiveCampaignId] = useState<string>('');
  const activeCampaignRef = useRef<string>('');
  const [campaignNameDraft, setCampaignNameDraft] = useState('');
  const [campaignDateWindow, setCampaignDateWindow] = useState<DateWindow>('any');
  const [campaignLoading, setCampaignLoading] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [duplicateOf, setDuplicateOf] = useState<CampaignSummary | null>(null);
  const [restoredNote, setRestoredNote] = useState<string | null>(null);
  // Optional location override for discovery (State → City → ZIP). Empty = use saved profile.
  const [discoverLoc, setDiscoverLoc] = useState<{ state?: string; city?: string; zip?: string }>({});
  const [showLocPicker, setShowLocPicker] = useState(false);
  // Per-card deep enrichment ("Find email & phone") in-flight key + results shown on the card
  const [enrichingCard, setEnrichingCard] = useState<string | null>(null);
  // Google Maps (nearby practices) discovery
  const [googleProviders, setGoogleProviders] = useState<any[]>([]);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  // Email send from coach
  const [sendingEmail, setSendingEmail] = useState<string | null>(null);
  const [emailDialog, setEmailDialog] = useState<{ open: boolean; nudge: FollowUpNudge | null }>({ open: false, nudge: null });
  const [emailForm, setEmailForm] = useState({ recipientEmail: '', subject: '', message: '' });
  const [emailBranded, setEmailBranded] = useState(false);
  // Email Outreach composer (new pillar) + refresh counter for the Outreach tab
  const [composer, setComposer] = useState<{
    open: boolean; contactIds: string[]; autoInsertStat?: boolean;
    replyContext?: { replyId: string; contactId: string; toEmail: string; name: string };
    initialSubject?: string; initialBody?: string;
  }>({ open: false, contactIds: [] });
  // Outreach Inbox: reply to open (deep link / toast / Emails list) + unread badge.
  const [inboxFocusId, setInboxFocusId] = useState<string | null>(null);
  const [inboxUnread, setInboxUnread] = useState(0);
  const latestReplyRef = useRef<string | null | undefined>(undefined);
  const [plan, setPlan] = useState<string>('free');
  const [outreachRefresh, setOutreachRefresh] = useState(0);
  const [previewingEmail, setPreviewingEmail] = useState(false);
  // Contact detail sheet
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTemplateId, setDetailTemplateId] = useState<string | null>(null);
  const [coachAutoFollowUp, setCoachAutoFollowUp] = useState(false);
  // Calm mode: until the pipeline has a few real contacts, show just Pipeline + Discover.
  const [showAllTools, setShowAllTools] = useState(false);
  // Handwritten intro hand-off: the lead to preselect in Postcard Studio, and the method chooser after "Add & reach out".
  const [mailFocusId, setMailFocusId] = useState<string | null>(null);
  const [mailSub, setMailSub] = useState<'handwritten' | 'email' | null>(initialMailSub);
  useEffect(() => {
    setActiveTabValue(initialTab);
    if (initialTab !== 'send') lastNetworkTab.current = initialTab;
    setMailSub(initialMailSub);
    setExpanded(initialExpanded ? initialTab === 'send' ? 'mail' : 'network' : null);
  }, [initialTab, initialMailSub, initialExpanded, navigationKey]);
  const [reachOutContact, setReachOutContact] = useState<Contact | null>(null);
  /** Contacts added from the current campaign this visit — powers "Email everyone I just added". */
  const [recentlyAdded, setRecentlyAdded] = useState<{ campaignId: string; ids: string[] }>({ campaignId: '', ids: [] });
  useEffect(() => {
    if (composer.open || inboxFocusId) { setActiveTab('send'); setMailSub('email'); }
  }, [composer.open, inboxFocusId]);
  const realContactCount = contacts.filter(c => !c.isSample).length;
  // An unread reply always shows the Send Mail tab (its badge would be hidden behind "More tools").
  const calmMode = !showAllTools && realContactCount < 3 && inboxUnread === 0 && !['list', 'postcards', 'outreach', 'send'].includes(activeTab);
  // Pipeline stats
  const [stats, setStats] = useState<PipelineStats | null>(null);
  // First visit tracking
  const [isFirstVisit, setIsFirstVisit] = useState(false);
  const [coachAutoLoaded, setCoachAutoLoaded] = useState(false);
  const userGoal = (session?.user as any)?.preferredGoal || '';

  const handleTabChange = useCallback((v: string) => {
    setActiveTab(v);
    const id = TAB_GUIDES[v];
    if (!id) return;
    try {
      if (localStorage.getItem(tabGuideSeenKey(id))) return;
      if (document.querySelector('[data-coach-tour-root]')) return;
      localStorage.setItem(tabGuideSeenKey(id), '1');
    } catch { return; }
    setTimeout(() => startCoachTour(id), 350);
  }, []);

  // When a tab/send guide begins, switch to the tab it walks through.
  useEffect(() => {
    const onBegin = (e: Event) => {
      const tourId = (e as CustomEvent<{ tourId?: string }>).detail?.tourId;
      if (tourId === 'referrals-launcher') { setExpanded(null); return; }
      const tab = tourId ? GUIDE_TABS[tourId] : undefined;
      if (!tab) return;
      if (tab === 'send') setShowAllTools(true);
      setActiveTab(tab);
      if (tourId === 'referrals-send-tab') setMailSub(null);
      if (tourId === 'referrals-send-email') setMailSub('email');
      if (tourId === 'referrals-handwritten-card') setMailSub('handwritten');
      if (TAB_GUIDES[tab] === tourId) {
        try { localStorage.setItem(tabGuideSeenKey(tourId), '1'); } catch { /* ignore */ }
      }
    };
    window.addEventListener(COACH_BEGIN_EVENT, onBegin);
    return () => window.removeEventListener(COACH_BEGIN_EVENT, onBegin);
  }, []);

  const fetchContacts = useCallback(async () => {
    try {
      const res = await fetch('/api/referral-contacts');
      if (res.ok) {
        const data = await res.json();
        setContacts(data ?? []);
        return data ?? [];
      }
    } catch (err) {
      console.error('Failed to load contacts:', err);
    } finally {
      setLoading(false);
    }
    return [];
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/referral-contacts/stats');
      if (res.ok) {
        const data = await res.json();
        setStats(data);
        // Merge health scores into contacts
        if (data?.contactHealthScores) {
          setContacts(prev => prev.map(c => {
            const hs = data.contactHealthScores.find((h: any) => h.id === c.id);
            return hs ? { ...c, healthScore: hs.healthScore } : c;
          }));
        }
      }
    } catch {}
  }, []);

  // Deep link from the Home onboarding rail: /referrals?tab=pipeline&add=1
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get('add') === '1') {
        setShowAddDialog(true);
      }
    } catch {}
  }, []);

  // Plan (for action gating) + ?insert=local_demand deep-link
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch('/api/outreach/preferences');
        if (r.ok) { const p = await r.json(); setPlan(p?.entitlements?.plan ?? 'free'); }
      } catch {}
    })();
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('insert') === 'local_demand') {
        setActiveTab('send');
        setComposer({ open: true, contactIds: [], autoInsertStat: true });
      }
      const inboxId = sp.get('inbox');
      if (inboxId) {
        setShowAllTools(true);
        setActiveTab('send');
        // `inbox=1` (no specific reply) just opens the Inbox list.
        setInboxFocusId(inboxId === '1' ? '__inbox__' : inboxId);
      }
    } catch {}
  }, []);

  const openInbox = useCallback((replyId: string) => {
    setShowAllTools(true);
    setActiveTab('send');
    setInboxFocusId(replyId);
  }, [setShowAllTools, setActiveTab, setInboxFocusId]);

  // Unread replies: badge count + a toast when a new reply arrives while the page is open.
  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      if (typeof document !== 'undefined' && document.hidden && latestReplyRef.current !== undefined) return;
      try {
        const r = await fetch('/api/outreach/inbox/unread-count');
        if (!r.ok || stopped) return;
        const d = await r.json();
        setInboxUnread(Number(d?.unread) || 0);
        const latestId: string | null = d?.latest?.id ?? null;
        const seen = latestReplyRef.current;
        latestReplyRef.current = latestId;
        if (seen !== undefined && latestId && latestId !== seen) {
          const who = d.latest.from || 'a practice';
          toast(`New reply from ${who}${d.latest.practice ? ` · ${d.latest.practice}` : ''}`, {
            description: d.latest.practice ? 'Any follow-ups to them have stopped.' : 'Open it to see who it is from.',
            action: { label: 'Open', onClick: () => openInbox(latestId) },
            duration: 10000,
          });
        }
      } catch {}
    };
    poll();
    const t = setInterval(poll, 60_000);
    return () => { stopped = true; clearInterval(t); };
  }, [openInbox]);

  const startReply = useCallback((r: ReplyRequest) => {
    setShowAllTools(true);
    setComposer({
      open: true,
      contactIds: [r.contactId],
      replyContext: { replyId: r.replyId, contactId: r.contactId, toEmail: r.toEmail, name: r.name },
      initialSubject: r.subject,
      initialBody: r.body,
    });
  }, [setShowAllTools, setComposer]);

  const addContact = async () => {
    try {
      const res = await fetch('/api/referral-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newContact),
      });
      if (res.ok) {
        trackEvent('core_action', 'referral_contact_added');
        toast.success('Contact added!');
        void refreshJourney(0, 'contact'); // setup ladder: first contact completes stage 2
        setShowAddDialog(false);
        setNewContact({ name: '', email: '', phone: '', practiceName: '', practiceType: 'therapist', specialty: '', city: '', state: '', zipCode: '', notes: '' });
        fetchContacts().then(() => fetchStats());
      } else {
        const err = await res.json().catch(() => ({}));
        showContactSaveError(res, err, 'Failed to add contact');
      }
    } catch { toast.error('Network error'); }
  };

  const updateStage = async (contactId: string, newStage: string) => {
    const contact = contacts.find(c => c.id === contactId);
    if (!contact || contact.stage === newStage || pendingStageMoves.current.has(contactId) || !stages.some(s => s.value === newStage)) return;
    const previousStage = contact.stage;
    pendingStageMoves.current.add(contactId);
    setSavingStageIds(new Set(pendingStageMoves.current));
    // Move immediately; only the affected card rolls back if persistence fails.
    setContacts(prev => prev.map(c => c.id === contactId ? { ...c, stage: newStage } : c));
    setSelectedContact(prev => prev?.id === contactId ? { ...prev, stage: newStage } : prev);
    try {
      const res = await fetch(`/api/referral-contacts/${contactId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: newStage }),
      });
      if (!res.ok) throw new Error(`Stage update failed (${res.status})`);
      toast.success(`Moved to ${stages.find(s => s.value === newStage)?.label}`);
      void fetchStats();
    } catch (error) {
      console.error('Failed to move pipeline contact:', error);
      setContacts(prev => prev.map(c => c.id === contactId ? { ...c, stage: previousStage } : c));
      setSelectedContact(prev => prev?.id === contactId ? { ...prev, stage: previousStage } : prev);
      toast.error('Could not save the move. The card has been returned to its previous stage. Please try again.');
    } finally {
      pendingStageMoves.current.delete(contactId);
      setSavingStageIds(new Set(pendingStageMoves.current));
    }
  };

  const deleteContact = async (contactId: string) => {
    try {
      const res = await fetch(`/api/referral-contacts/${contactId}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Contact removed');
        fetchContacts().then(() => fetchStats());
      }
    } catch { toast.error('Failed to delete'); }
  };

  const loadCoachNudges = async () => {
    setCoachLoading(true);
    try {
      const res = await fetch('/api/ai-automate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'followup_coach' }),
      });
      if (res.ok) {
        const data = await res.json();
        setNudges(data?.nudges || []);
        setCoachSummary(data?.summary || '');
      }
    } catch { toast.error('Failed to load coach recommendations'); }
    finally { setCoachLoading(false); }
  };

  const copyNudgeMessage = (nudge: FollowUpNudge) => {
    navigator.clipboard?.writeText(nudge.draftMessage || '');
    setCopiedNudge(nudge.contactId);
    toast.success('Message copied!');
    setTimeout(() => setCopiedNudge(null), 2000);
  };

  // Build the POST body for discovery: send the location override only when set,
  // otherwise an empty body so the routes fall back to the saved practice profile.
  const discoverLocBody = () => {
    const zip = (discoverLoc.zip || '').trim();
    const state = (discoverLoc.state || '').trim();
    const city = (discoverLoc.city || '').trim();
    const body: Record<string, any> = {};
    if (zip) body.zipCode = zip;
    if (state) body.states = [state];
    if (city) body.city = city;
    return body;
  };

  // Deep, on-demand enrichment for one discovered card. Updates the matching
  // provider in whichever list it lives in (NPI/verified or Google/nearby).
  const enrichProviderCard = async (provider: any) => {
    const key = provider.npi || provider.placeId || provider.key || provider.name;
    setEnrichingCard(key);
    try {
      const res = await fetch('/api/referral-contacts/enrich-provider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: provider.name,
          practiceName: provider.practiceName || undefined,
          website: provider.website || undefined,
          phone: provider.phone || undefined,
          specialty: provider.specialty || undefined,
          city: provider.city || undefined,
          state: provider.state || undefined,
          zipCode: provider.zipCode || provider.zip || undefined,
          address: provider.address || undefined,
          npi: provider.npi || undefined,
        }),
      });
      if (!res.ok) { toast.error('Could not find more details. Try again shortly.'); return; }
      const data = await res.json();
      const patch = (p: any) => {
        const pk = p.npi || p.placeId || p.key || p.name;
        if (pk !== key) return p;
        return {
          ...p,
          email: data.email ?? p.email ?? null,
          emailStatus: data.emailStatus ?? p.emailStatus ?? 'none',
          emailType: data.emailType ?? p.emailType ?? null,
          phone: p.phone || data.phone || '',
          website: p.website || data.website || '',
        };
      };
      setNpiProviders((prev) => prev.map(patch));
      setGoogleProviders((prev) => prev.map(patch));
      if (data.email) {
        toast.success(data.emailStatus === 'guessed' ? 'Found a likely email — double-check before sending.' : 'Found an email address!');
      } else if (data.phone) {
        toast.success('Found a phone number.');
      } else {
        toast('No public email or phone found for this provider.');
      }
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setEnrichingCard(null);
    }
  };


  // ---- Saved search campaigns -------------------------------------------------
  const LAST_CAMPAIGN_KEY = 'rp_last_campaign';
  const campaignLocation = () => ({ zip: (discoverLoc.zip || '').trim(), city: (discoverLoc.city || '').trim(), state: (discoverLoc.state || '').trim() });
  const campaignNamePlaceholder = defaultCampaignName(campaignLocation());

  const loadCampaignList = useCallback(async (): Promise<CampaignSummary[]> => {
    try {
      const res = await fetch('/api/referral-contacts/campaigns');
      if (!res.ok) return [];
      const data = await res.json();
      const list: CampaignSummary[] = data?.campaigns || [];
      setCampaigns(list);
      return list;
    } catch { return []; }
  }, []);

  const applyCampaignResults = (c: CampaignFull | { npiResults: any[]; googleResults: any[]; aiResults: any[] }) => {
    setNpiProviders(c.npiResults || []);
    setGoogleProviders(c.googleResults || []);
    setDiscoveredReferrals(c.aiResults || []);
    setNpiError(null); setGoogleError(null); setDiscoverError(null);
    setDiscoverSearched({ npi: true, google: true, ai: true });
  };

  /** Show a saved campaign (or every campaign merged) without re-running any search. */
  const openCampaign = async (id: string, opts: { note?: boolean } = {}) => {
    setActiveCampaignId(id);
    activeCampaignRef.current = id === ALL_CAMPAIGNS ? '' : id;
    try { localStorage.setItem(LAST_CAMPAIGN_KEY, id); } catch { /* ignore */ }
    setCampaignLoading(true);
    try {
      if (id === ALL_CAMPAIGNS) {
        const res = await fetch('/api/referral-contacts/campaigns?full=1');
        if (!res.ok) return;
        const list: CampaignFull[] = (await res.json())?.campaigns || [];
        const merged = { npiResults: [] as any[], googleResults: [] as any[], aiResults: [] as any[] };
        const seen = new Set<string>();
        for (const c of list.filter((x) => withinWindow(x.searchedAt, campaignDateWindow))) {
          const tag = (p: any) => ({ ...p, _campaignName: c.name, _campaignId: c.id });
          for (const p of c.npiResults) { const k = `n:${p.npi || p.key || p.name}`; if (!seen.has(k)) { seen.add(k); merged.npiResults.push(tag(p)); } }
          for (const p of c.googleResults) { const k = `g:${p.placeId || p.key || p.name}`; if (!seen.has(k)) { seen.add(k); merged.googleResults.push(tag(p)); } }
          for (const p of c.aiResults) { const k = `a:${p.name}`; if (!seen.has(k)) { seen.add(k); merged.aiResults.push(tag(p)); } }
        }
        applyCampaignResults(merged);
        setRestoredNote(opts.note ? 'Showing every saved campaign combined — pick one above or Search again for fresh results.' : null);
      } else {
        const res = await fetch(`/api/referral-contacts/campaigns/${encodeURIComponent(id)}`);
        if (!res.ok) { if (res.status === 404) { setCampaigns((prev) => prev.filter((c) => c.id !== id)); } return; }
        const c: CampaignFull = (await res.json())?.campaign;
        applyCampaignResults(c);
        if (c.zip || c.city || c.state) setDiscoverLoc({ zip: c.zip || undefined, city: c.city || undefined, state: c.state || undefined });
        setRestoredNote(opts.note ? `Showing “${c.name}” · searched ${new Date(c.searchedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })} — Search again for fresh results.` : null);
      }
    } catch { /* keep whatever is on screen */ }
    finally { setCampaignLoading(false); }
  };

  /** Store one source's results on the campaign the running search belongs to. */
  const persistCampaignResults = async (source: 'npi' | 'google' | 'ai', results: any[]) => {
    const id = activeCampaignRef.current;
    if (!id) return;
    try {
      const res = await fetch(`/api/referral-contacts/campaigns/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [source]: results }) });
      if (res.ok) {
        const c: CampaignSummary = (await res.json())?.campaign;
        if (c) setCampaigns((prev) => prev.map((x) => (x.id === c.id ? c : x)));
      }
    } catch { /* results are still on screen; the next search re-saves */ }
  };

  const renameCampaign = async (id: string, name: string) => {
    try {
      const res = await fetch(`/api/referral-contacts/campaigns/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
      if (!res.ok) { toast.error('Could not rename this campaign.'); return false; }
      const c: CampaignSummary = (await res.json())?.campaign;
      setCampaigns((prev) => prev.map((x) => (x.id === c.id ? c : x)));
      toast.success('Campaign renamed.');
      return true;
    } catch { toast.error('Network error. Please try again.'); return false; }
  };

  const deleteCampaign = async (id: string) => {
    try {
      const res = await fetch(`/api/referral-contacts/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) { toast.error('Could not delete this campaign.'); return false; }
      const remaining = campaigns.filter((c) => c.id !== id);
      setCampaigns(remaining);
      if (activeCampaignId === id) {
        if (remaining[0]) void openCampaign(remaining[0].id);
        else { setActiveCampaignId(''); activeCampaignRef.current = ''; setNpiProviders([]); setGoogleProviders([]); setDiscoveredReferrals([]); setDiscoverSearched({ npi: false, google: false, ai: false }); }
      } else if (activeCampaignId === ALL_CAMPAIGNS) void openCampaign(ALL_CAMPAIGNS);
      toast.success('Campaign deleted.');
      return true;
    } catch { toast.error('Network error. Please try again.'); return false; }
  };

  /** Create (or refresh) the campaign a new search will save into, then run all sources. */
  const startCampaignSearch = async (mode: 'new' | 'refresh', existing?: CampaignSummary | null) => {
    setDuplicateOf(null);
    setRestoredNote(null);
    const loc = campaignLocation();
    try {
      let id: string | null = null;
      if (mode === 'refresh' && existing) {
        const res = await fetch(`/api/referral-contacts/campaigns/${encodeURIComponent(existing.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh: true, npi: [], google: [], ai: [] }) });
        if (res.ok) { const c: CampaignSummary = (await res.json())?.campaign; id = c.id; setCampaigns((prev) => prev.map((x) => (x.id === c.id ? c : x))); }
      } else {
        const res = await fetch('/api/referral-contacts/campaigns', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: campaignNameDraft.trim(), ...loc }) });
        if (res.ok) { const c: CampaignSummary = (await res.json())?.campaign; id = c.id; setCampaigns((prev) => [c, ...prev]); }
      }
      if (id) {
        activeCampaignRef.current = id;
        setActiveCampaignId(id);
        try { localStorage.setItem(LAST_CAMPAIGN_KEY, id); } catch { /* ignore */ }
      } else {
        activeCampaignRef.current = '';
      }
    } catch { activeCampaignRef.current = ''; }
    setCampaignNameDraft('');
    setNpiProviders([]); setGoogleProviders([]); setDiscoveredReferrals([]);
    setRecentlyAdded({ campaignId: '', ids: [] });
    void discoverNPI(); void discoverGoogle(); void discoverReferrals();
  };

  /** Entry point for the Find / Search again button. */
  const discoverAll = () => {
    const loc = campaignLocation();
    const today = new Date().toISOString().slice(0, 10);
    const sameToday = campaigns.find((c) => c.searchedAt.slice(0, 10) === today && c.zip === loc.zip && c.city === loc.city && c.state === loc.state);
    if (sameToday && !campaignNameDraft.trim()) { setDuplicateOf(sameToday); return; }
    void startCampaignSearch('new');
  };

  // On arrival: list campaigns and restore the one last open (or the newest) so
  // leaving the page never loses a search. Nothing is re-fetched from the sources.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await loadCampaignList();
      if (cancelled || list.length === 0) return;
      let last: string | null = null;
      try { last = localStorage.getItem(LAST_CAMPAIGN_KEY); } catch { /* ignore */ }
      const target = last === ALL_CAMPAIGNS ? ALL_CAMPAIGNS : list.some((c) => c.id === last) ? (last as string) : list[0].id;
      void openCampaign(target, { note: true });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadCampaignList]);

  const discoverReferrals = async () => {
    setDiscoverLoading(true);
    setDiscoverError(null);
    try {
      const res = await fetch('/api/referral-contacts/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(discoverLocBody()),
      });
      if (res.ok) {
        const data = await res.json();
        setDiscoveredReferrals(data?.suggestions || []);
        void persistCampaignResults('ai', data?.suggestions || []);
      } else {
        const err = await res.json();
        if (err?.error === 'no_zip') {
          setDiscoverError('Add your ZIP code in Settings \u2192 Practice Profile so we can find providers near you.');
        } else {
          setDiscoverError('Discovery temporarily unavailable. Try again in a moment.');
        }
      }
    } catch { setDiscoverError('Network error. Please try again.'); }
    finally { setDiscoverLoading(false); setDiscoverSearched((v) => ({ ...v, ai: true })); }
  };

  const discoverNPI = async () => {
    setNpiLoading(true);
    setNpiError(null);
    try {
      const res = await fetch('/api/referral-contacts/discover-npi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(discoverLocBody()),
      });
      if (res.ok) {
        const data = await res.json();
        setNpiProviders(data?.providers || []);
        void persistCampaignResults('npi', data?.providers || []);
      } else {
        const err = await res.json();
        if (err?.error === 'no_zip') {
          setNpiError('Add your ZIP code in Settings \u2192 Practice Profile to find real providers near you.');
        } else if (err?.error === 'limit_reached') {
          setNpiError(err?.message || 'Daily search limit reached.');
        } else {
          setNpiError('Partner search failed. Try again in a moment.');
        }
      }
    } catch { setNpiError('Network error. Please try again.'); }
    finally { setNpiLoading(false); setDiscoverSearched((v) => ({ ...v, npi: true })); }
  };

  useEffect(() => {
    fetchContacts().then((data) => {
      fetchStats();
      // Detect first visit: only sample contacts or none
      const realContacts = (data || []).filter((c: Contact) => !c.isSample);
      if (realContacts.length === 0) {
        const visited = typeof window !== 'undefined' && localStorage.getItem('referral_builder_visited');
        if (!visited) {
          setIsFirstVisit(true);
          if (typeof window !== 'undefined') localStorage.setItem('referral_builder_visited', 'true');
          // Auto-discover for first visit — saved as the member's first campaign
          void startCampaignSearch('new');
        }
      }
    });
  }, [fetchContacts, fetchStats]);

  const discoverGoogle = async () => {
    setGoogleLoading(true);
    setGoogleError(null);
    try {
      const res = await fetch('/api/referral-contacts/discover-google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(discoverLocBody()),
      });
      if (res.ok) {
        const data = await res.json();
        setGoogleProviders(data?.providers || []);
        void persistCampaignResults('google', data?.providers || []);
        if ((data?.providers || []).length === 0) {
          setGoogleError('No nearby practices found. Try widening your area or searching again.');
        }
      } else {
        const err = await res.json();
        if (err?.error === 'no_zip') {
          setGoogleError('Add your ZIP code in Settings → Practice Profile to search nearby practices.');
        } else if (err?.error === 'not_configured') {
          setGoogleError('Google Maps search is not enabled yet. Contact support to turn it on.');
        } else {
          setGoogleError(err?.message || 'Google Maps search failed. Try again in a moment.');
        }
      }
    } catch { setGoogleError('Network error. Please try again.'); }
    finally { setGoogleLoading(false); setDiscoverSearched((v) => ({ ...v, google: true })); }
  };

  const verifiedProviders = npiProviders.filter((p: any) => p.npi);
  const nearbyPractices = [...googleProviders, ...npiProviders.filter((p: any) => !p.npi && !(p.placeId && googleProviders.some((g: any) => g.placeId === p.placeId)))];
  // Rank by contact confidence (best-backed first), then fit; apply the quality filter for display.
  const passesQuality = (p: any) => qualityFilter === 'all' || (providerBestConfidence(p) ?? 0) >= VERIFIED_MIN;
  const rankProviders = (arr: any[]) => arr.filter(passesQuality).sort((a, b) => (providerBestConfidence(b) ?? 0) - (providerBestConfidence(a) ?? 0) || (b.fitScore ?? 0) - (a.fitScore ?? 0));
  const shownVerified = rankProviders(verifiedProviders);
  const shownNearby = rankProviders(nearbyPractices);
  const discoverAnyLoading = npiLoading || googleLoading || discoverLoading;
  const discoverPopulated = discoverSearched.npi || discoverSearched.google || discoverSearched.ai;
  const discoverFilters = [
    { id: 'npi' as const, label: 'Verified providers', icon: Shield, count: verifiedProviders.length, loading: npiLoading, run: discoverNPI },
    { id: 'google' as const, label: 'Nearby practices', icon: MapPin, count: nearbyPractices.length, loading: googleLoading, run: discoverGoogle },
    { id: 'ai' as const, label: 'Partner types', icon: Sparkles, count: discoveredReferrals.length, loading: discoverLoading, run: discoverReferrals },
  ];
  const discoverProgressSources: SearchProgressSource[] = [
    { id: 'npi', label: 'Verified providers', activeText: 'Searching the NPI Registry for licensed providers…', loading: npiLoading, expectedMs: 12000 },
    { id: 'google', label: 'Nearby practices', activeText: 'Checking Google Maps for nearby practices…', loading: googleLoading, expectedMs: 10000 },
    { id: 'ai', label: 'Partner types', activeText: 'Working out which partner types fit your practice…', loading: discoverLoading, expectedMs: 8000 },
  ];
  useEffect(() => {
    if (activeCampaignId === ALL_CAMPAIGNS) void openCampaign(ALL_CAMPAIGNS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignDateWindow]);
  const activeCampaign = campaigns.find((c) => c.id === activeCampaignId) || null;
  const contactNpis = new Set(contacts.map((c) => c.npi).filter(Boolean) as string[]);
  const contactNames = new Set(contacts.map((c) => (c.name || '').trim().toLowerCase()).filter(Boolean));
  const inContacts = (p: any) => (p?.npi && contactNpis.has(p.npi)) || contactNames.has(String(p?.name || '').trim().toLowerCase());
  const contactFor = (p: any): Contact | undefined => {
    const name = String(p?.name || '').trim().toLowerCase();
    return contacts.find((c) => (p?.npi && c.npi === p.npi) || (name && (c.name || '').trim().toLowerCase() === name));
  };
  const applyHandoffPatch = (patch: HandoffFields & { id: string; email: string }) => {
    setContacts((prev) => prev.map((c) => (c.id === patch.id ? { ...c, ...patch } : c)));
    setReachOutContact((c) => (c && c.id === patch.id ? { ...c, ...patch } : c));
  };
  const justAddedEmailable = recentlyAdded.campaignId === activeCampaignRef.current
    ? recentlyAdded.ids.map((id) => contacts.find((c) => c.id === id)).filter((c): c is Contact => !!c && HANDOFF_EMAIL_RE.test(c.email ?? '') && !c.lastEmailedAt)
    : [];
  const renderInContactActions = (p: any) => {
    const c = contactFor(p);
    if (!c) return null;
    const first = (c.name || '').split(/\s+/)[0] || 'them';
    return (
      <div className="flex flex-col gap-1.5 flex-shrink-0 items-stretch">
        <EmailStatusChip lastEmailedAt={c.lastEmailedAt} lastEmailStatus={c.lastEmailStatus} className="self-start" />
        <Button size="sm" className="gap-1 bg-[#23864f] hover:bg-[#063a5a]" onClick={() => setReachOutContact(c)}>
          <Send className="w-3.5 h-3.5" /> Email {first}
        </Button>
        <Button size="sm" variant="outline" className="gap-1" onClick={() => { setActiveTab('list'); openContactDetail(c); }}>
          <Users className="w-3.5 h-3.5" /> Open contact
        </Button>
      </div>
    );
  };
  const selectDiscoverFilter = (filter: (typeof discoverFilters)[number]) => {
    setDiscoverMode(filter.id);
    if (!filter.loading && !discoverSearched[filter.id]) void filter.run();
  };

  const addGoogleProvider = async (provider: any, reachOut = false) => {
    setAddingReferral(provider.placeId || provider.name);
    try {
      const noteParts = [] as string[];
      if (provider.rating) noteParts.push(`${provider.rating}★ (${provider.reviewCount || 0} reviews)`);
      if (provider.address) noteParts.push(provider.address);
      const res = await fetch('/api/referral-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: provider.name,
          specialty: provider.specialty,
          phone: provider.phone,
          email: provider.email || undefined,
          website: provider.website,
          address: streetOnly(provider.address, provider.city),
          city: provider.city,
          state: provider.state,
          zipCode: provider.zip,
          placeId: provider.placeId,
          rating: provider.rating,
          reviewCount: provider.reviewCount,
          notes: noteParts.join(' · '),
          source: 'google_places',
          foundEmails: [...(Array.isArray(provider.emails) ? provider.emails : []), ...(provider.email ? [{ email: provider.email, status: provider.emailStatus }] : [])],
          foundPhones: [...(Array.isArray(provider.phoneFacts) ? provider.phoneFacts : []), ...(provider.phone ? [{ phone: provider.phone, confidence: provider.phoneConfidence }] : [])],
        }),
      });
      if (res.ok) {
        const created = await res.json();
        if (created?.alreadyInPipeline) toast.info(`${provider.name} is already in your pipeline — opened the saved contact.`); else toast.success(`${provider.name} added to pipeline!`);
        void refreshJourney(0, 'contact');
        setGoogleProviders(prev => prev.filter(p => p.placeId !== provider.placeId));
        if (provider.placeId) setNpiProviders(prev => prev.filter(p => p.npi || p.placeId !== provider.placeId));
        if (created?.id) setRecentlyAdded((r) => (r.campaignId === activeCampaignRef.current ? { ...r, ids: r.ids.includes(created.id) ? r.ids : [...r.ids, created.id] } : { campaignId: activeCampaignRef.current, ids: [created.id] }));
        fetchContacts().then(() => fetchStats());
        if (reachOut && created?.id) setReachOutContact(created as Contact);
      } else {
        const err = await res.json().catch(() => ({}));
        showContactSaveError(res, err, 'Failed to add');
      }
    } catch { toast.error('Network error'); }
    finally { setAddingReferral(null); }
  };

  const addNpiProvider = async (provider: any, reachOut = false) => {
    setAddingReferral(provider.npi || provider.name);
    try {
      const res = await fetch('/api/referral-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: provider.name,
          specialty: provider.specialty,
          phone: provider.phone,
          email: provider.email || undefined,
          city: provider.city,
          state: provider.state,
          zipCode: provider.zip,
          address: streetOnly(provider.address, provider.city),
          website: provider.website || undefined,
          placeId: provider.placeId || undefined,
          npi: provider.npi || undefined,
          practiceName: provider.practiceName || undefined,
          fitScore: provider.fitScore,
          rating: provider.rating ?? undefined,
          reviewCount: provider.reviewCount ?? undefined,
          practiceType: provider.partnerType || undefined,
          notes: provider.npi ? `NPI: ${provider.npi}` : undefined,
          source: provider.npi ? 'npi_registry' : 'google_places',
          foundEmails: [...(Array.isArray(provider.emails) ? provider.emails : []), ...(provider.email ? [{ email: provider.email, status: provider.emailStatus }] : [])],
          foundPhones: [...(Array.isArray(provider.phoneFacts) ? provider.phoneFacts : []), ...(provider.phone ? [{ phone: provider.phone, confidence: provider.phoneConfidence }] : [])],
        }),
      });
      if (res.ok) {
        const created = await res.json();
        if (created?.alreadyInPipeline) toast.info(`${provider.name} is already in your pipeline — opened the saved contact.`); else toast.success(`${provider.name} added to pipeline!`);
        emitCoachEvent('contact-added');
        void refreshJourney(0, 'contact');
        setNpiProviders(prev => prev.filter(p => (p.key || p.npi || p.name) !== (provider.key || provider.npi || provider.name)));
        if (created?.id) setRecentlyAdded((r) => (r.campaignId === activeCampaignRef.current ? { ...r, ids: r.ids.includes(created.id) ? r.ids : [...r.ids, created.id] } : { campaignId: activeCampaignRef.current, ids: [created.id] }));
        fetchContacts().then(() => fetchStats());
        if (reachOut && created?.id) setReachOutContact(created as Contact);
      } else {
        const err = await res.json().catch(() => ({}));
        showContactSaveError(res, err, 'Failed to add');
      }
    } catch { toast.error('Network error'); }
    finally { setAddingReferral(null); }
  };

  const openEmailDialog = (nudge: FollowUpNudge) => {
    const contact = contacts.find(c => c.id === nudge.contactId);
    setEmailForm({
      recipientEmail: contact?.email || '',
      subject: `${nudge.action}`,
      message: nudge.draftMessage || '',
    });
    setEmailBranded(true);
    setEmailDialog({ open: true, nudge });
  };

  const previewEmail = async () => {
    const win = window.open('', '_blank');
    if (win) win.document.write('<p style="font-family:sans-serif;padding:24px;color:#64748b">Loading preview…</p>');
    setPreviewingEmail(true);
    try {
      const res = await fetch('/api/referral-contacts/email-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: emailForm.message, branded: emailBranded }),
      });
      if (!res.ok) { toast.error('Could not load preview'); win?.close(); return; }
      const html = await res.text();
      if (win) { win.document.open(); win.document.write(html); win.document.close(); }
    } catch { toast.error('Could not load preview'); win?.close(); }
    finally { setPreviewingEmail(false); }
  };

  const sendOutreachEmail = async () => {
    if (!emailDialog.nudge) return;
    setSendingEmail(emailDialog.nudge.contactId);
    try {
      const res = await fetch('/api/referral-contacts/send-outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactId: emailDialog.nudge.contactId,
          recipientEmail: emailForm.recipientEmail,
          subject: emailForm.subject,
          message: emailForm.message,
          format: emailBranded ? 'branded' : 'plain',
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.sandbox) {
          toast.success(`Test mode: the email went to ${data.sandboxTarget || 'your own inbox'} instead of ${emailDialog.nudge.contactName}.`);
        } else {
          toast.success(`Email sent to ${emailDialog.nudge.contactName}!`);
        }
        if (data?.downgraded) toast.warning(data.downgradeReason || 'Sent as plain text — branded emails are a Pro feature.');
        if (coachAutoFollowUp) {
          try {
            const fu = await fetch('/api/follow-up-sequences', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ contactIds: [emailDialog.nudge.contactId] }),
            });
            if (fu.ok) {
              const d = await fu.json();
              if (d.created > 0) toast.success('Automatic follow-ups scheduled if they do not reply.');
            }
          } catch {}
        }
        setEmailDialog({ open: false, nudge: null });
        setCoachAutoFollowUp(false);
        fetchContacts();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err?.reason || err?.error || 'Failed to send email');
      }
    } catch { toast.error('Network error'); }
    finally { setSendingEmail(null); }
  };

  const openContactDetail = (contact: Contact, templateId: string | null = null) => {
    setSelectedContact(contact);
    setDetailTemplateId(templateId);
    setDetailOpen(true);
  };

  // Open Postcard Studio with this lead already selected (no navigation away, no re-finding the contact).
  const startHandwritten = (contact: { id: string }) => {
    setDetailOpen(false);
    setDetailTemplateId(null);
    setReachOutContact(null);
    setShowAllTools(true);
    setMailFocusId(contact.id);
    setMailSub('handwritten');
    setActiveTab('send');
    setTimeout(() => document.getElementById('postcard-studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  };

  // P5: Auto-load AI Coach on first tab visit
  useEffect(() => {
    if (activeTab === 'coach' && !coachAutoLoaded && nudges.length === 0 && !coachLoading && contacts.length > 0) {
      setCoachAutoLoaded(true);
      loadCoachNudges();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // P1: Auto-switch to Discover tab on first visit once discovery returns results
  useEffect(() => {
    if (isFirstVisit && (npiProviders.length > 0 || discoveredReferrals.length > 0) && activeTab === 'pipeline') {
      setActiveTab('discover');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFirstVisit, npiProviders.length, discoveredReferrals.length]);

  const handleContactUpdate = () => {
    fetchContacts().then(() => fetchStats());
    // Refresh selected contact too
    if (selectedContact) {
      setTimeout(() => {
        setContacts(prev => {
          const updated = prev.find(c => c.id === selectedContact.id);
          if (updated) setSelectedContact(updated);
          return prev;
        });
      }, 300);
    }
  };

  return (
    <div className="space-y-4">
      <CoachTour tourId="referrals-launcher" />
      <CoachTour tourId="referrals-add-contact" allowAutoGuide={expanded === 'network'} />
      <CoachTour tourId="referrals-discover-tab" />
      <CoachTour tourId="referrals-contacts-tab" />
      <CoachTour tourId="referrals-pipeline-tab" />
      <CoachTour tourId="referrals-follow-ups" />
      <CoachTour tourId="referrals-send-tab" />
      <CoachTour tourId="referrals-send-email" />
      <CoachTour tourId="referrals-handwritten-card" />
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
      {focus !== 'send' && (
      <section className="overflow-hidden rounded-xl bg-card text-card-foreground shadow-sm ring-1 ring-border/60">
        {!focus && (
        <button type="button" data-coach="tl-pipeline" onClick={() => toggleSection('network')} aria-expanded={expanded === 'network'} aria-controls="referral-discover-workspace" className="group flex w-full flex-wrap items-center gap-3 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/5 px-5 py-4 text-left transition-colors hover:from-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15"><Compass className="h-5 w-5 text-primary" /></span>
          <span className="min-w-[160px] flex-1">
            <span className="block font-display text-lg font-semibold tracking-tight">Discover</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">Find referral partners near you.</span>
          </span>
          <span className={cn('inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold', expanded === 'network' ? 'text-primary' : 'bg-primary text-primary-foreground shadow-sm')}>
            <span>{expanded === 'network' ? 'Hide details' : 'Discover referral partners'}</span><ChevronDown className={cn('h-4 w-4 motion-safe:transition-transform', expanded === 'network' && 'rotate-180')} />
          </span>
        </button>
        )}
        <div id="referral-discover-workspace" hidden={focus ? false : expanded !== 'network'} className="space-y-4 border-t border-border/60 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3" data-coach="rp-header">
            <MasteryBar feature="referrals" className="max-w-md" />
            <Button onClick={() => setShowAddDialog(true)} className="min-h-11 gap-2"><Plus className="h-4 w-4" /> Add contact</Button>
          </div>
      {selectedIds.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary/5 p-3 text-sm"><span>{selectedIds.length} contact{selectedIds.length === 1 ? '' : 's'} selected for outreach</span>{activeTab !== 'send' && <Button variant="outline" className="min-h-11 gap-2" onClick={() => handleTabChange('send')}>Continue to Mail Outreach <ArrowRight className="h-4 w-4" /></Button>}</div>}
      <details className="group rounded-lg bg-muted/30 px-3" data-testid="referral-overview-details">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">Network overview & practice details<ChevronDown className="h-4 w-4 motion-safe:transition-transform group-open:rotate-180" /></summary>
        <div className="space-y-3 pb-3">
      {isFirstVisit && activeTab !== 'send' && <ProofForecast feature="referrals" />}
      <ProfileGapCard copy={REFERRAL_GAP_COPY} variant="banner" />
      {stats && activeTab !== 'send' && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          {stats.totalContacts > 0 && contacts.filter(c => !c.isSample).length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
              <Card className="bg-gradient-to-br from-[#23864f]/5 to-[#0a6e9a]/5 border-[#23864f]/10">
                <CardContent className="pt-3 pb-3 px-3">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Contacts</p>
                  <p className="text-xl font-bold text-[#23864f]">{stats.totalContacts}</p>
                </CardContent>
              </Card>
              <Card className={stats.needsFollowUp > 0 ? 'border-amber-200 bg-amber-50/50 dark:bg-amber-950/10 dark:border-amber-900' : ''}>
                <CardContent className="pt-3 pb-3 px-3">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Needs Follow-Up</p>
                  <p className={`text-xl font-bold ${stats.needsFollowUp > 0 ? 'text-amber-600' : 'text-muted-foreground'}`}>{stats.needsFollowUp}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-3 pb-3 px-3">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Conversion</p>
                  <p className="text-xl font-bold">{stats.conversionRate}%</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-3 pb-3 px-3">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Avg Health</p>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xl font-bold">{stats.avgHealthScore}</p>
                    <div className={`w-2.5 h-2.5 rounded-full ${getHealthColor(stats.avgHealthScore)}`} />
                  </div>
                </CardContent>
              </Card>
              <Card className="hidden lg:block">
                <CardContent className="pt-3 pb-3 px-3">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Touchpoints</p>
                  <p className="text-xl font-bold">{stats.activitiesThisMonth}<span className="text-xs font-normal text-muted-foreground">/mo</span></p>
                </CardContent>
              </Card>
              {inboxUnread > 0 && (
                <button type="button" onClick={() => { setShowAllTools(true); setActiveTab('send'); setInboxFocusId('__inbox__'); }} className="text-left rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500">
                  <Card className="h-full border-violet-200 bg-violet-50/70 dark:bg-violet-950/20 dark:border-violet-900 hover:shadow-md transition-shadow">
                    <CardContent className="pt-3 pb-3 px-3">
                      <p className="text-[10px] font-medium text-violet-700 dark:text-violet-300 uppercase tracking-wider flex items-center gap-1"><Inbox className="w-3 h-3" /> New replies</p>
                      <p className="text-xl font-bold text-violet-700 dark:text-violet-300">{inboxUnread}<span className="text-xs font-normal text-violet-600/80 ml-1">Open</span></p>
                    </CardContent>
                  </Card>
                </button>
              )}
              {(stats.totalReferralsReceived ?? 0) > 0 && (
                <Card className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 border-green-200 dark:border-green-900">
                  <CardContent className="pt-3 pb-3 px-3">
                    <p className="text-[10px] font-medium text-green-600 uppercase tracking-wider">Referrals In</p>
                    <p className="text-xl font-bold text-green-700 dark:text-green-400">{stats.totalReferralsReceived}</p>
                  </CardContent>
                </Card>
              )}
              {stats.timeSavedMinutes > 0 && (stats.totalReferralsReceived ?? 0) === 0 && (
                <Card className="hidden lg:block bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/20 dark:to-green-950/20 border-emerald-200 dark:border-emerald-900">
                  <CardContent className="pt-3 pb-3 px-3">
                    <p className="text-[10px] font-medium text-emerald-600 uppercase tracking-wider">Time Saved</p>
                    <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400">
                      {stats.timeSavedMinutes >= 60 ? `${Math.round(stats.timeSavedMinutes / 60 * 10) / 10}h` : `${stats.timeSavedMinutes}m`}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            /* Motivational zero-state: encourage building the pipeline */
            <Card className="bg-gradient-to-r from-[#23864f]/5 via-violet-50/50 to-violet-50/50 dark:from-[#23864f]/10 dark:via-violet-950/10 dark:to-violet-950/10 border-[#23864f]/15">
              <CardContent className="pt-4 pb-4">
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="relative">
                      <div className="w-12 h-12 rounded-xl bg-[#23864f]/10 flex items-center justify-center">
                        <Target className="w-6 h-6 text-[#23864f]" />
                      </div>
                      <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-400 flex items-center justify-center">
                        <Sparkles className="w-3 h-3 text-white" />
                      </div>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#23864f]">Build your referral network</p>
                      <p className="text-xs text-muted-foreground">Add 5 contacts this week to activate your pipeline analytics</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      {[1,2,3,4,5].map(i => (
                        <div key={i} className={`w-2.5 h-2.5 rounded-full transition-colors ${
                          i <= contacts.filter(c => !c.isSample).length ? 'bg-[#23864f]' : 'bg-[#23864f]/15'
                        }`} />
                      ))}
                    </div>
                    <span className="text-xs font-medium text-[#23864f]">{contacts.filter(c => !c.isSample).length}/5</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </motion.div>
      )}

        </div>
      </details>

      {/* Add Contact Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Referral Contact</DialogTitle>
            <DialogDescription>Add a local provider to your referral pipeline</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div><Label className="text-xs">Name *</Label><Input value={newContact.name} onChange={e => setNewContact({ ...newContact, name: e.target.value })} placeholder="Dr. Sarah Chen" className="mt-1" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs">Email</Label><Input value={newContact.email} onChange={e => setNewContact({ ...newContact, email: e.target.value })} placeholder="sarah@example.com" className="mt-1" /></div>
              <div><Label className="text-xs">Phone</Label><Input value={newContact.phone} onChange={e => setNewContact({ ...newContact, phone: e.target.value })} placeholder="(555) 123-4567" className="mt-1" /></div>
            </div>
            <div><Label className="text-xs">Practice Name</Label><Input value={newContact.practiceName} onChange={e => setNewContact({ ...newContact, practiceName: e.target.value })} placeholder="Sunrise Family Therapy" className="mt-1" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Provider Type</Label>
                <Select value={newContact.practiceType} onValueChange={v => setNewContact({ ...newContact, practiceType: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="therapist">Therapist</SelectItem>
                    <SelectItem value="pcp">PCP</SelectItem>
                    <SelectItem value="obgyn">OB/GYN</SelectItem>
                    <SelectItem value="pediatrician">Pediatrician</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label className="text-xs">Specialty</Label><Input value={newContact.specialty} onChange={e => setNewContact({ ...newContact, specialty: e.target.value })} placeholder="LCSW, Anxiety" className="mt-1" /></div>
            </div>
            <MailLocationFields value={newContact} onChange={v => setNewContact(f => ({ ...f, ...v }))} />
            <div><Label className="text-xs">Notes</Label><Textarea value={newContact.notes} onChange={e => setNewContact({ ...newContact, notes: e.target.value })} placeholder="How you found them, mutual connections, etc." className="mt-1 h-16" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onClick={addContact} disabled={!newContact.name.trim()}>Add to Pipeline</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Contact Detail Sheet */}
      <ReferralContactDetail
        contact={selectedContact}
        open={detailOpen}
        onClose={() => { setDetailOpen(false); setDetailTemplateId(null); }}
        onUpdate={handleContactUpdate}
        initialTemplateId={detailTemplateId}
        onMailIntro={startHandwritten}
        onEmailIntro={(c) => { setDetailOpen(false); setDetailTemplateId(null); setShowAllTools(true); setComposer({ open: true, contactIds: [c.id] }); }}
        onOpenInbox={(replyId) => { setDetailOpen(false); setDetailTemplateId(null); openInbox(replyId); }}
      />

      {/* "Send to" chooser — shown after "Add & reach out" and from Email {name} buttons */}
      <ReachOutDialog<Contact>
        contact={reachOutContact}
        onClose={() => setReachOutContact(null)}
        onPrimaryChanged={applyHandoffPatch}
        onEmail={(c) => { setReachOutContact(null); setShowAllTools(true); setComposer({ open: true, contactIds: [c.id] }); }}
        onHandwritten={(c) => startHandwritten(c)}
      />

      {/* Network tools stay inside the Discover card. */}
        <div id="referral-tabs" className="flex flex-wrap items-center gap-2 scroll-mt-24">
        {activeTab !== 'send' && !focus && <TabsList data-coach="rp-tabs" className="w-full sm:w-auto flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="discover" data-coach="rp-tab-discover" className="min-h-11 text-xs gap-1"><Compass className="w-3.5 h-3.5" /> Discover</TabsTrigger>
          <TabsTrigger value="list" data-coach="rp-tab-list" className="min-h-11 text-xs gap-1"><Users className="w-3.5 h-3.5" /> Contacts</TabsTrigger>
          <TabsTrigger value="pipeline" data-coach="rp-tab-pipeline" className="min-h-11 text-xs gap-1"><TrendingUp className="w-3.5 h-3.5" /> Pipeline</TabsTrigger>
          <TabsTrigger value="follow-ups" className="min-h-11 text-xs gap-1"><Clock className="h-3.5 w-3.5" /> Follow-ups</TabsTrigger>
        </TabsList>}
        {TAB_GUIDES[activeTab] && !focus && <GuideMeButton tourId={TAB_GUIDES[activeTab]} label="Guide me: this tab" />}
        </div>

        {/* ============ PIPELINE TAB ============ */}
        <TabsContent value="pipeline" className="mt-4" data-coach="rp-stages">
          <div className="mb-4">
            <ReferralPoolStrip onFindPartners={() => { setActiveTab('discover'); setDiscoverMode('npi'); if (npiProviders.length === 0 && !npiLoading) discoverNPI(); }} />
          </div>
          {loading ? (
            <div className="grid md:grid-cols-4 gap-4">
              {[1,2,3,4].map(i => (
                <div key={i}><div className="h-8 mb-3 animate-pulse bg-muted rounded" /><div className="h-32 animate-pulse bg-muted rounded" /></div>
              ))}
            </div>
          ) : (contacts ?? []).length === 0 ? (
            <div data-coach="rp-board" data-empty="true">
            <FirstTimeExperience
              icon={Compass}
              iconBg="bg-[#23864f]/10"
              iconColor="text-[#23864f]"
              title="Let's Find Your First Referral Partners"
              whatDescription="We'll use your practice location and specialty to suggest provider types who commonly refer to psychiatric NPs — therapists, PCPs, school counselors, and more. Each contact moves through your pipeline as relationships grow."
              communityCounter="3,200+"
              communityCounterLabel="referral contacts tracked"
              socialProofStat="7 touches to first referral"
              socialProofLabel="— the average before consistent referrals start"
              ctaLabel="Find Partners Near Me"
              onCtaClick={() => { setActiveTab('discover'); if (npiProviders.length === 0 && !npiLoading) discoverNPI(); }}
              secondaryLabel="Add Manually"
              onSecondaryClick={() => setShowAddDialog(true)}
              quickSteps={[
                { icon: Search, label: 'NPI Registry Search', description: 'Search real licensed providers near your ZIP from the federal NPI Registry' },
                { icon: Compass, label: 'Pipeline Tracking', description: 'Track each contact through 4 stages from introduction to active referrer' },
                { icon: MessageSquare, label: 'AI Follow-Up Coach', description: 'Get AI-drafted follow-up messages for every stage of the relationship' },
              ]}
              tips={[
                'Therapists are your best source — they can\'t prescribe and frequently need medication management partners',
                'Start with 3-5 local therapists. Quality relationships beat quantity every time.',
              ]}
              timeEstimate="~5 seconds to search real providers near you"
            />
            </div>
          ) : (
          <PipelineDragDrop onMove={updateStage}>
          <div data-coach="rp-board" className="grid md:grid-cols-4 gap-3">
            {stages.map((stage: any) => {
              const stageContacts = (contacts ?? []).filter((c: Contact) => c?.stage === stage?.value);
              return (
                <PipelineDropColumn key={stage.value} stage={stage.value}>
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full ${stage.dotColor}`} />
                      <span className="text-xs font-semibold">{stage?.label}</span>
                    </div>
                    <span className="text-[10px] text-muted-foreground font-medium bg-muted px-1.5 py-0.5 rounded-full">{stageContacts?.length ?? 0}</span>
                  </div>
                  <div className="space-y-2 min-h-[140px]">
                      {(stageContacts ?? []).map((contact: Contact, idx: number) => {
                        const healthScore = contact.healthScore ?? 0;
                        const isOverdue = contact.nextFollowUpAt && new Date(contact.nextFollowUpAt) < new Date();
                        return (
                          <motion.div key={contact?.id ?? idx} data-coach="rp-board-card" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                            <PipelineDraggableCard id={contact.id} stage={contact.stage} name={contact.name} disabled={savingStageIds.has(contact.id)}>
                            <Card
                              className="hover:shadow-md transition-all cursor-pointer group border-l-2"
                              style={{ borderLeftColor: healthScore >= 75 ? '#10b981' : healthScore >= 50 ? '#3b82f6' : healthScore >= 25 ? '#f59e0b' : '#ef4444' }}
                              onClick={() => openContactDetail(contact)}
                            >
                              <CardContent className="p-3">
                                <div className="flex items-start justify-between">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <p className="font-medium text-sm truncate">{contact?.name}</p>
                                      {contact?.isSample && <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 whitespace-nowrap">Sample</span>}
                                    </div>
                                    <EmailStatusChip lastEmailedAt={contact?.lastEmailedAt} lastEmailStatus={contact?.lastEmailStatus} className="mt-0.5" />
                                    {contact?.practiceName && <p className="text-xs text-muted-foreground truncate">{contact.practiceName}</p>}
                                    {contact?.specialty && <p className="text-[10px] text-muted-foreground">{contact.specialty}</p>}
                                  </div>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
                                      <Button variant="ghost" size="icon" aria-label={`Actions for ${contact.name}`} disabled={savingStageIds.has(contact.id)} className="h-7 w-7 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 transition-opacity">
                                        <MoreHorizontal className="w-3 h-3" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      {stages.filter((s: any) => s?.value !== contact?.stage).map((s: any) => (
                                        <DropdownMenuItem key={s?.value} onClick={(e) => { e.stopPropagation(); updateStage(contact?.id, s?.value); }}>
                                          Move to {s?.label}
                                        </DropdownMenuItem>
                                      ))}
                                      <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); deleteContact(contact?.id); }}>
                                        <Trash2 className="w-3 h-3 mr-2" /> Remove
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                                <div className="flex items-center gap-2 mt-2">
                                  {contact?.email && <Mail className="w-3 h-3 text-muted-foreground" />}
                                  {contact?.phone && <Phone className="w-3 h-3 text-muted-foreground" />}
                                  {contact?.city && (
                                    <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                      <MapPin className="w-3 h-3" />{contact.city}
                                    </span>
                                  )}
                                  <span className="flex-1" />
                                  {isOverdue && (
                                    <span className="text-[9px] text-red-600 font-medium flex items-center gap-0.5">
                                      <AlertTriangle className="w-3 h-3" /> Overdue
                                    </span>
                                  )}
                                  {contact.lastContactedAt && !isOverdue && (
                                    <span className="text-[9px] text-muted-foreground">
                                      {formatDaysAgo(contact.lastContactedAt)}
                                    </span>
                                  )}
                                </div>
                              </CardContent>
                            </Card>
                            </PipelineDraggableCard>
                          </motion.div>
                        );
                      })}
                    {stageContacts.length === 0 && stage.value === 'to_contact' && (
                      <button onClick={() => { setActiveTab('discover'); if (npiProviders.length === 0 && !npiLoading) discoverNPI(); }} className="w-full border border-dashed rounded-lg p-3 text-xs text-muted-foreground hover:text-primary hover:border-primary transition-colors text-center">
                        <Search className="w-3.5 h-3.5 mx-auto mb-1" />
                        Find providers to add
                      </button>
                    )}
                  </div>
                </PipelineDropColumn>
              );
            })}
          </div>
          </PipelineDragDrop>
          )}
        </TabsContent>

        {/* ============ DISCOVER TAB ============ */}
        <TabsContent value="discover" className="mt-4 space-y-4">
          <Card data-coach="rp-discover-modes" className="bg-gradient-to-r from-emerald-50 to-sky-50 dark:from-emerald-950/20 dark:to-sky-950/20 border-emerald-200 dark:border-emerald-900">
            <CardContent className="pt-4 pb-4">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Search className="w-5 h-5 text-emerald-600" />
                  <div>
                    <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">Find referral partners near you</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">One search checks the federal NPI Registry, Google Maps and partner-type advice{(discoverLoc.zip || discoverLoc.city || discoverLoc.state) ? ' for the location you choose below' : ' for your ZIP code'}. Contacts you already have are left out.</p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                <CampaignNameField value={campaignNameDraft} placeholder={campaignNamePlaceholder} onChange={setCampaignNameDraft} disabled={discoverAnyLoading} />
                <Button data-coach="rp-discover-search" onClick={discoverAll} disabled={discoverAnyLoading} size="sm" className="h-10 w-full gap-1.5 sm:h-9 sm:w-auto sm:shrink-0">
                  {discoverAnyLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Searching…</>
                  ) : discoverPopulated ? (
                    <><RefreshCw className="w-4 h-4" /> Search again</>
                  ) : (
                    <><Search className="w-4 h-4" /> Find referral partners</>
                  )}
                </Button>
              </div>

              {/* Progress bar with percentage so a running search never looks stuck. */}
              <SearchProgressBar sources={discoverProgressSources} className="mt-3" />

              {/* Location override: State → City → ZIP. Collapsed by default so the
                  default (saved profile) search stays one click away. */}
              <div className="mt-3 border-t border-emerald-200/70 dark:border-emerald-900/70 pt-3">
                <button
                  type="button"
                  onClick={() => setShowLocPicker((v) => !v)}
                  className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {(discoverLoc.state || discoverLoc.city || discoverLoc.zip)
                    ? `Searching: ${[discoverLoc.city, discoverLoc.state, discoverLoc.zip].filter(Boolean).join(', ')}`
                    : 'Search a different location'}
                  {showLocPicker ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                {showLocPicker && (
                  <div className="mt-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-white/70 dark:bg-slate-900/40 p-3">
                    <p className="text-xs text-muted-foreground mb-2">Pick a state, city and ZIP code to scour the NPI Registry, Google and nearby sources for leads there. Leave blank to use your practice location.</p>
                    <AddressCascade value={discoverLoc} onChange={(patch) => setDiscoverLoc((v) => ({ ...v, ...patch }))} />
                    {(discoverLoc.state || discoverLoc.city || discoverLoc.zip) && (
                      <button
                        type="button"
                        onClick={() => setDiscoverLoc({})}
                        className="mt-2 text-xs text-muted-foreground hover:text-foreground underline"
                      >
                        Clear location &amp; use my practice ZIP
                      </button>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {discoverPopulated ? (
            <>
              {restoredNote && (
                <p className="flex items-start gap-1.5 text-xs text-muted-foreground"><Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{restoredNote}</span></p>
              )}
              {justAddedEmailable.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm dark:border-emerald-900 dark:bg-emerald-950/30">
                  <span className="text-emerald-900 dark:text-emerald-100">{justAddedEmailable.length === 1 ? '1 new contact has' : `${justAddedEmailable.length} new contacts have`} an email address and {justAddedEmailable.length === 1 ? 'has' : 'have'} not been emailed yet.</span>
                  <Button size="sm" className="h-8 gap-1.5 rounded-full bg-[#23864f] hover:bg-brand-700" onClick={() => { setShowAllTools(true); setComposer({ open: true, contactIds: justAddedEmailable.map((c) => c.id) }); }}>
                    <Send className="w-3.5 h-3.5" /> Email everyone I just added ({justAddedEmailable.length})
                  </Button>
                </div>
              )}
              <CampaignBar
                campaigns={campaigns}
                activeId={activeCampaignId}
                onSelect={(id) => void openCampaign(id)}
                dateWindow={campaignDateWindow}
                onDateWindow={setCampaignDateWindow}
                loadingCampaign={campaignLoading}
                onManage={() => setManageOpen(true)}
                downloadZip={discoverLoc.zip}
                filters={(
                  <>
                    <div role="group" aria-label="Filter referral partner results" className="-mx-1 flex max-w-full items-center gap-2 overflow-x-auto px-1 pb-0.5 md:flex-wrap md:overflow-visible">
                      {discoverFilters.map((filter) => {
                        const FilterIcon = filter.icon;
                        return (
                          <Button key={filter.id} type="button" variant={discoverMode === filter.id ? 'default' : 'outline'} size="sm" aria-pressed={discoverMode === filter.id} onClick={() => selectDiscoverFilter(filter)} className="h-8 shrink-0 gap-1.5 text-xs">
                            <FilterIcon className="w-3.5 h-3.5" /> {filter.label}
                            {filter.loading ? <Loader2 className="w-3 h-3 animate-spin" /> : discoverSearched[filter.id] ? <span className="tabular-nums opacity-80">{filter.count}</span> : null}
                          </Button>
                        );
                      })}
                    </div>
                    {discoverMode !== 'ai' && (
                      <div className="flex items-center gap-2 text-xs">
                        <Button type="button" size="sm" variant={qualityFilter === 'all' ? 'default' : 'outline'} aria-pressed={qualityFilter === 'all'} onClick={() => setQualityFilter('all')} className="h-8 gap-1.5 text-xs">
                          Everything
                        </Button>
                        <Button type="button" size="sm" variant={qualityFilter === 'verified' ? 'default' : 'outline'} aria-pressed={qualityFilter === 'verified'} onClick={() => setQualityFilter('verified')} className="h-8 gap-1.5 text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified only
                        </Button>
                      </div>
                    )}
                  </>
                )}
              />
              {discoverMode !== 'ai' && <p className="hidden text-[11px] text-muted-foreground/80 md:block">Results are ranked by how well each contact is backed by sources.</p>}
          {discoverMode === 'npi' ? (
            <>
              <p className="text-xs text-muted-foreground">Licensed clinicians from the federal NPI Registry, matched with Google where possible and ranked by fit.</p>

              {npiError && (
                <Card>
                  <CardContent className="pt-6 pb-6 text-center">
                    <p className="text-sm text-amber-600 mb-3">{npiError}</p>
                    {npiError.includes('ZIP') && (
                      <Link href="/settings">
                        <Button size="sm" variant="outline" className="gap-1.5">
                          <MapPin className="w-3.5 h-3.5" /> Go to Settings
                        </Button>
                      </Link>
                    )}
                  </CardContent>
                </Card>
              )}

              {npiLoading && verifiedProviders.length === 0 && (
                <LeadSkeletonGrid />
              )}

              {verifiedProviders.length > 0 && shownVerified.length === 0 && (
                <p className="text-xs text-muted-foreground">No source-verified contacts in this list yet. <button type="button" onClick={() => setQualityFilter('all')} className="underline hover:text-foreground">Show everything</button> to see all {verifiedProviders.length} matches.</p>
              )}
              {shownVerified.length > 0 && (
                <div className="grid md:grid-cols-2 gap-3">
                  {shownVerified.map((p: any, i: number) => (
                    <motion.div key={`${p.key || p.npi}-${i}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                      <Card className="hover:shadow-md transition-shadow h-full">
                        <CardContent className="pt-4 pb-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-medium text-sm">{p.name}</p>
                                <ProviderQualityBadge provider={p} />
                              </div>
                              <p className="text-xs text-primary/70 mt-0.5">{p.specialty}</p>
                              <div className="mt-1"><ProvenancePill source="npi" campaign={p._campaignName ?? activeCampaign?.name} inContacts={inContacts(p)} /></div>
                              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[11px] text-muted-foreground">
                                {(p.address || p.city) && <span className="flex items-center gap-0.5"><MapPin className="w-3 h-3 flex-shrink-0" />{[p.address, [p.city, p.state].filter(Boolean).join(', ')].filter(Boolean).join(', ')}{p.zip ? ` ${p.zip}` : ''}</span>}
                                {typeof p.rating === 'number' && (
                                  <span className="flex items-center gap-0.5" title={p.practiceName ? `Google rating for ${p.practiceName}` : 'Google rating'}>
                                    <Star className="w-3 h-3 text-amber-500 fill-amber-500" />{p.rating} ({p.reviewCount || 0}){p.practiceName ? ' practice' : ''}
                                  </span>
                                )}
                                {p.website && <a href={p.website} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">Website</a>}
                              </div>
                              <ProviderContactLines emails={p.emails} email={p.email} emailStatus={p.emailStatus} phone={p.phone} phoneConfidence={p.phoneConfidence} phoneSources={p.phoneSources} phoneFacts={p.phoneFacts} />
                              {p.practiceName && <p className="text-[11px] text-muted-foreground mt-1">Practices at {p.practiceName}</p>}
                              {Array.isArray(p.sources) && p.sources.length > 1 && (
                                <p className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 mt-1">
                                  Matched in {[...new Set((p.sources as string[]).map((s) => DISCOVERY_SOURCE_LABEL[s] ?? s))].join(' + ')}
                                </p>
                              )}
                              <p className="text-[10px] text-muted-foreground/60 mt-1">
                                {p.npi ? `NPI: ${p.npi}` : 'Google Places listing'}
                                {typeof p.fitScore === 'number' && <span className="ml-2 text-emerald-700 dark:text-emerald-400">Fit {p.fitScore}</span>}
                                {p.partnerType && <span className="ml-2">{p.partnerType}</span>}
                              </p>
                            </div>
                            {inContacts(p) && contactFor(p) ? renderInContactActions(p) : (
                            <div className="flex flex-col gap-1.5 flex-shrink-0">
                              <Button
                                size="sm"
                                className="gap-1 bg-[#23864f] hover:bg-[#063a5a]"
                                disabled={addingReferral === (p.npi || p.name)}
                                onClick={() => addNpiProvider(p, true)}
                              >
                                {addingReferral === (p.npi || p.name) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                Add &amp; reach out
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1"
                                data-coach={i === 0 ? 'rp-discover-add' : undefined}
                                disabled={addingReferral === (p.npi || p.name)}
                                onClick={() => addNpiProvider(p)}
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                Just add
                              </Button>
                              {(p.emailStatus !== 'found' || !p.phone) && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="gap-1 text-sky-700 dark:text-sky-400 hover:text-sky-800 hover:bg-sky-50 dark:hover:bg-sky-950/30"
                                  disabled={enrichingCard === (p.npi || p.placeId || p.key || p.name)}
                                  onClick={() => enrichProviderCard(p)}
                                >
                                  {enrichingCard === (p.npi || p.placeId || p.key || p.name)
                                    ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching…</>
                                    : <><Wand2 className="w-3.5 h-3.5" /> Find email &amp; phone</>}
                                </Button>
                              )}
                            </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}

              {!npiLoading && verifiedProviders.length === 0 && !npiError && (
                <Card className="border-dashed">
                  <CardContent className="pt-8 pb-8 text-center">
                    <Shield className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-medium mb-1">No verified providers yet</p>
                    <p className="text-xs text-muted-foreground max-w-sm mx-auto mb-3">Check the NPI Registry again for licensed clinicians near your ZIP code.</p>
                    <Button size="sm" variant="outline" onClick={discoverNPI} className="gap-1.5"><Search className="w-3.5 h-3.5" /> Search verified providers</Button>
                  </CardContent>
                </Card>
              )}
            </>
          ) : discoverMode === 'google' ? (
            <>
              <p className="text-xs text-muted-foreground">Local practices from Google Maps with phone numbers, websites and review ratings.</p>

              {googleError && nearbyPractices.length === 0 && (
                <Card>
                  <CardContent className="pt-6 pb-6 text-center">
                    <p className="text-sm text-amber-600 mb-3">{googleError}</p>
                    {googleError.includes('ZIP') && (
                      <Link href="/settings">
                        <Button size="sm" variant="outline" className="gap-1.5">
                          <MapPin className="w-3.5 h-3.5" /> Go to Settings
                        </Button>
                      </Link>
                    )}
                  </CardContent>
                </Card>
              )}

              {googleLoading && nearbyPractices.length === 0 && (
                <LeadSkeletonGrid />
              )}

              {nearbyPractices.length > 0 && shownNearby.length === 0 && (
                <p className="text-xs text-muted-foreground">No source-verified contacts in this list yet. <button type="button" onClick={() => setQualityFilter('all')} className="underline hover:text-foreground">Show everything</button> to see all {nearbyPractices.length} matches.</p>
              )}
              {shownNearby.length > 0 && (
                <div className="grid md:grid-cols-2 gap-3">
                  {shownNearby.map((p: any, i: number) => (
                    <motion.div key={`${p.placeId || p.name}-${i}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                      <Card className="hover:shadow-md transition-shadow h-full">
                        <CardContent className="pt-4 pb-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-medium text-sm">{p.name}</p>
                                <ProviderQualityBadge provider={p} />
                              </div>
                              {p.specialty && <p className="text-xs text-primary/70 mt-0.5 capitalize">{p.specialty}</p>}
                              <div className="mt-1"><ProvenancePill source="google" campaign={p._campaignName ?? activeCampaign?.name} inContacts={inContacts(p)} /></div>
                              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[11px] text-muted-foreground">
                                {(p.address || p.city) && <span className="flex items-center gap-0.5"><MapPin className="w-3 h-3 flex-shrink-0" />{[p.address, [p.city, p.state].filter(Boolean).join(', ')].filter(Boolean).join(', ')}{p.zip ? ` ${p.zip}` : ''}</span>}
                                {typeof p.rating === 'number' && <span className="flex items-center gap-0.5"><Star className="w-3 h-3 text-amber-500 fill-amber-500" />{p.rating} ({p.reviewCount || 0})</span>}
                              </div>
                              <ProviderContactLines emails={p.emails} email={p.email} emailStatus={p.emailStatus} phone={p.phone} phoneConfidence={p.phoneConfidence} phoneSources={p.phoneSources} phoneFacts={p.phoneFacts} />
                              {p.website && (
                                <a href={p.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-0.5 mt-1 text-[11px] text-sky-600 hover:underline truncate">
                                  <Globe className="w-3 h-3 flex-shrink-0" /> <span className="truncate">{p.website.replace(/^https?:\/\//, '')}</span>
                                </a>
                              )}
                              <p className="text-[10px] text-muted-foreground/60 mt-1">
                                {p.npi ? `NPI: ${p.npi}` : 'Google Places listing'}
                                {Array.isArray(p.sources) && p.sources.length > 1 && <span className="ml-2 text-emerald-700 dark:text-emerald-400">Matched across {p.sources.length} sources</span>}
                              </p>
                            </div>
                            {inContacts(p) && contactFor(p) ? renderInContactActions(p) : (
                            <div className="flex flex-col gap-1.5 flex-shrink-0">
                              <Button
                                size="sm"
                                className="gap-1 bg-[#23864f] hover:bg-[#063a5a]"
                                disabled={addingReferral === (p.placeId || p.name)}
                                onClick={() => addGoogleProvider(p, true)}
                              >
                                {addingReferral === (p.placeId || p.name) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                Add &amp; reach out
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1"
                                disabled={addingReferral === (p.placeId || p.name)}
                                onClick={() => addGoogleProvider(p)}
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                Just add
                              </Button>
                              {(p.emailStatus !== 'found' || !p.phone) && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="gap-1 text-sky-700 dark:text-sky-400 hover:text-sky-800 hover:bg-sky-50 dark:hover:bg-sky-950/30"
                                  disabled={enrichingCard === (p.npi || p.placeId || p.key || p.name)}
                                  onClick={() => enrichProviderCard(p)}
                                >
                                  {enrichingCard === (p.npi || p.placeId || p.key || p.name)
                                    ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching…</>
                                    : <><Wand2 className="w-3.5 h-3.5" /> Find email &amp; phone</>}
                                </Button>
                              )}
                            </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}

              {!googleLoading && nearbyPractices.length === 0 && !googleError && (
                <Card className="border-dashed">
                  <CardContent className="pt-8 pb-8 text-center">
                    <MapPin className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-medium mb-1">No nearby practices yet</p>
                    <p className="text-xs text-muted-foreground max-w-sm mx-auto mb-3">Check Google Maps again for practices near your ZIP code.</p>
                    <Button size="sm" variant="outline" onClick={discoverGoogle} className="gap-1.5"><Search className="w-3.5 h-3.5" /> Search nearby practices</Button>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">Advice only &mdash; which provider types refer to psychiatric NPs and how to approach them. Nothing here is added to your pipeline.</p>

              {discoverError && (
                <Card>
                  <CardContent className="pt-6 pb-6 text-center">
                    <p className="text-sm text-amber-600 mb-3">{discoverError}</p>
                    {discoverError.includes('ZIP') && (
                      <Link href="/settings">
                        <Button size="sm" variant="outline" className="gap-1.5">
                          <MapPin className="w-3.5 h-3.5" /> Go to Settings
                        </Button>
                      </Link>
                    )}
                  </CardContent>
                </Card>
              )}

              {discoverLoading && discoveredReferrals.length === 0 && (
                <LeadSkeletonGrid />
              )}

              {discoveredReferrals.length > 0 && (
                <div className="grid md:grid-cols-2 gap-3">
                  {discoveredReferrals.map((s: any, i: number) => (
                    <motion.div key={`${s.name}-${i}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                      <Card className="hover:shadow-md transition-shadow h-full">
                        <CardContent className="pt-4 pb-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm">{s.name}</p>
                              <div className="mt-1"><ProvenancePill source="ai" campaign={s._campaignName ?? activeCampaign?.name} /></div>
                              <p className="text-xs text-muted-foreground mt-0.5">{s.specialty}</p>
                              <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{s.reason}</p>
                              {s.outreach_tip && (
                                <div className="mt-2 p-2 rounded-md bg-muted/50 border border-border/30">
                                  <p className="text-[11px] text-muted-foreground"><strong>Outreach tip:</strong> {s.outreach_tip}</p>
                                </div>
                              )}
                            </div>
                            <div className="flex flex-col gap-1.5 flex-shrink-0">
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1"
                                onClick={() => { setDiscoverMode('npi'); if (npiProviders.length === 0 && !npiLoading) discoverNPI(); }}
                              >
                                <Shield className="w-3.5 h-3.5" />
                                See verified providers
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}

              {!discoverLoading && discoveredReferrals.length === 0 && !discoverError && (
                <Card className="border-dashed">
                  <CardContent className="pt-8 pb-8 text-center">
                    <Compass className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-medium mb-1">No partner-type advice yet</p>
                    <p className="text-xs text-muted-foreground max-w-sm mx-auto mb-3">Get advice on which provider types to prioritize for your specialty and existing contacts.</p>
                    <Button size="sm" variant="outline" onClick={discoverReferrals} className="gap-1.5"><Sparkles className="w-3.5 h-3.5" /> Get partner-type advice</Button>
                  </CardContent>
                </Card>
              )}
            </>
          )}
            </>
          ) : (
            <Card className="border-dashed">
              <CardContent className="pt-10 pb-10 text-center">
                {discoverAnyLoading ? (
                  <>
                    <Search className="w-8 h-8 text-primary/70 animate-pulse mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">Searching for referral partners near you — follow the progress bar above. Results will appear here as soon as they are ready.</p>
                  </>
                ) : (
                  <>
                    <Search className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-medium mb-1">Ready to find referral partners</p>
                    <p className="text-xs text-muted-foreground max-w-sm mx-auto">Click &ldquo;Find referral partners&rdquo; above. When results appear, filter them by verified providers, nearby practices or partner types.</p>
                  </>
                )}
              </CardContent>
            </Card>
          )}
          <details className="group rounded-lg bg-muted/30 px-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">Local referral opportunities<ChevronDown className="h-4 w-4 motion-safe:transition-transform group-open:rotate-180" /></summary>
            <div className="space-y-3 pb-3">
          {/* First visit bridge message */}
          {isFirstVisit && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="bg-gradient-to-r from-emerald-50 to-violet-50 dark:from-emerald-950/20 dark:to-violet-950/20 border-emerald-200 dark:border-emerald-900">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Welcome to your Referral Builder!</p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5 leading-relaxed">
                        We&apos;re scanning for providers near your practice who commonly refer to psychiatric NPs. Add a few to your pipeline, then use the <strong>AI Coach</strong> tab to get personalized follow-up messages for each one.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          <ReferralPoolCard
            canAct={true}
            isPro={plan === 'pro'}
            onFindPartners={() => { setDiscoverMode('npi'); if (npiProviders.length === 0 && !npiLoading) discoverNPI(); }}
            onUseInEmail={() => { setActiveTab('send'); setComposer({ open: true, contactIds: [], autoInsertStat: true }); }}
          />

            </div>
          </details>

          <DuplicateCampaignDialog existing={duplicateOf} onCancel={() => setDuplicateOf(null)} onRefresh={() => void startCampaignSearch('refresh', duplicateOf)} onNew={() => void startCampaignSearch('new')} />
          <ManageCampaignsDialog open={manageOpen} onOpenChange={setManageOpen} campaigns={campaigns} activeId={activeCampaignId} onOpenCampaign={(id) => void openCampaign(id)} onRename={renameCampaign} onDelete={deleteCampaign} />
        </TabsContent>

        {/* ============ LIST VIEW TAB ============ */}
        <TabsContent value="list" className="mt-4">
          <div data-coach="rp-list" data-empty={!loading && (contacts ?? []).length === 0 ? 'true' : undefined} className="space-y-2">
            {!loading && (contacts ?? []).some(c => !c.isSample) && (
              <div className="pb-1">
                <BulkFindDetails
                  selectMode={selectMode}
                  onToggleSelectMode={() => { setSelectMode(v => !v); setSelectedIds([]); }}
                  selectedIds={selectedIds}
                  onSelectMissingEmail={() => setSelectedIds((contacts ?? []).filter(c => !c.isSample && !c.email).map(c => c.id).slice(0, MAX_BULK))}
                  onClearSelection={() => setSelectedIds([])}
                  onProgress={() => { fetchContacts(); }}
                />
              </div>
            )}
            {!loading && (contacts ?? []).some(c => c.lastEmailedAt) && (
              <div className="flex flex-wrap items-center gap-1.5 pb-1" role="group" aria-label="Filter contacts by email outcome">
                {([
                  ['all', 'All'],
                  ['opened', `Opened (${(contacts ?? []).filter(c => ['opened', 'clicked', 'replied'].includes(c.lastEmailStatus ?? '')).length})`],
                  ['replied', `Replied (${(contacts ?? []).filter(c => c.lastEmailStatus === 'replied').length})`],
                  ['bounced', `Bounced (${(contacts ?? []).filter(c => c.lastEmailStatus === 'bounced').length})`],
                  ['no_email', `No email (${(contacts ?? []).filter(c => !c.isSample && !c.email).length})`],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setListFilter(key)}
                    aria-pressed={listFilter === key}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${listFilter === key ? 'border-[#23864f] bg-[#23864f] text-white' : 'border-line bg-white text-muted-foreground hover:text-foreground dark:bg-card'}`}
                  >{label}</button>
                ))}
              </div>
            )}
            {loading ? (
              [1, 2, 3].map((i: number) => (
                <Card key={i}><CardContent className="pt-4 pb-4"><div className="h-12 animate-pulse bg-muted rounded" /></CardContent></Card>
              ))
            ) : !loading && (contacts ?? []).length > 0 && listFilter !== 'all' && !(contacts ?? []).some(matchesListFilter) ? (
              <p className="rounded-[20px] border border-line bg-white p-6 text-center text-sm text-muted-foreground dark:bg-card">No contacts match this filter yet.</p>
            ) : (contacts ?? []).length === 0 ? (
              <FirstTimeExperience
                icon={Users}
                iconBg="bg-violet-100"
                iconColor="text-violet-700"
                title="Build Your Referral Network"
                whatDescription="Track referral partners from first contact to active referrer. Therapists, PCPs, and other providers move through your pipeline as relationships grow \u2014 from 'To Contact' through 'Warm' to 'Referring.'"
                communityCounter="3,200+"
                communityCounterLabel="referral contacts tracked"
                socialProofStat="7 touches to first referral"
                socialProofLabel="\u2014 the average before consistent referrals start"
                ctaLabel="Find Partners Near You"
                onCtaClick={() => { setActiveTab('discover'); if (npiProviders.length === 0 && !npiLoading) discoverNPI(); }}
                secondaryLabel="Add Manually"
                onSecondaryClick={() => setShowAddDialog(true)}
                quickSteps={[
                  { icon: Search, label: 'NPI Registry Search', description: 'Search real licensed providers near your ZIP from the federal NPI Registry' },
                  { icon: Compass, label: 'Pipeline Tracking', description: 'Track each contact through 4 stages from introduction to active referrer' },
                  { icon: MessageSquare, label: 'AI Follow-Up Coach', description: 'Get AI-drafted follow-up messages for every stage of the relationship' },
                ]}
                tips={[
                  'Therapists are your best source \u2014 they can\'t prescribe and frequently need medication management partners',
                  'Start with 3-5 local therapists. Quality relationships beat quantity every time.',
                ]}
                timeEstimate="~5 seconds to search real providers near you"
              />
            ) : (
              (contacts ?? []).filter(matchesListFilter).map((contact: Contact, idx: number) => {
                const stageInfo = stages.find((s: any) => s?.value === contact?.stage) ?? stages[0];
                const healthScore = contact.healthScore ?? 0;
                const isOverdue = contact.nextFollowUpAt && new Date(contact.nextFollowUpAt) < new Date();
                return (
                  <motion.div key={contact?.id ?? idx} data-coach={idx === 0 ? 'rp-list-first' : undefined} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}>
                    <Card
                      className={`hover:shadow-md transition-all cursor-pointer ${selectMode && selectedIds.includes(contact.id) ? 'ring-2 ring-[#23864f]/50' : ''}`}
                      onClick={() => {
                        if (selectMode) {
                          if (contact.isSample) return;
                          setSelectedIds(prev => prev.includes(contact.id) ? prev.filter(id => id !== contact.id) : [...prev, contact.id]);
                          return;
                        }
                        openContactDetail(contact);
                      }}
                    >
                      <CardContent className="pt-3 pb-3">
                        <div className="flex items-center gap-3">
                          {selectMode && (
                            <Checkbox
                              checked={selectedIds.includes(contact.id)}
                              disabled={contact.isSample}
                              aria-label={`Select ${contact?.name}`}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(v) => setSelectedIds(prev => v === true ? (prev.includes(contact.id) ? prev : [...prev, contact.id]) : prev.filter(id => id !== contact.id))}
                            />
                          )}
                          {/* Health Score Indicator */}
                          <div className="relative flex-shrink-0">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <Building2 className="w-4 h-4 text-primary" />
                            </div>
                            <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-background ${getHealthColor(healthScore)}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium text-sm">{contact?.name}</p>
                              <Badge className={`text-[10px] ${stageInfo?.color}`}>{stageInfo?.label}</Badge>
                              {isOverdue && <Badge className="text-[9px] bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400">Overdue</Badge>}
                              <EmailStatusChip lastEmailedAt={contact?.lastEmailedAt} lastEmailStatus={contact?.lastEmailStatus} />
                              {typeof contact.leadGrade === 'number' && (() => {
                                const g = gradeLabel(contact.leadGrade);
                                const tone = g.tone === 'verified' ? 'bg-emerald-100 text-emerald-800' : g.tone === 'try' ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-700';
                                return <Badge className={`text-[9px] ${tone}`} title={`Lead grade ${contact.leadGrade}: ${g.label}`}>Lead {contact.leadGrade}</Badge>;
                              })()}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {[contact?.practiceName, contact?.specialty, contact?.city].filter(Boolean).join(' \u00b7 ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {contact?.rating && (
                              <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                                <Star className="w-3 h-3 text-yellow-500" />{contact.rating}
                              </span>
                            )}
                            {contact.lastContactedAt && (
                              <span className="text-[10px] text-muted-foreground hidden sm:block">
                                {formatDaysAgo(contact.lastContactedAt)}
                              </span>
                            )}
                            <ChevronRight className="w-4 h-4 text-muted-foreground" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })
            )}
          </div>
        </TabsContent>

        <TabsContent value="follow-ups" className="mt-4"><GatedPage feature="follow-up-sequences"><FollowUpSequencesClient /></GatedPage></TabsContent>

        </div>
      </section>
      )}
      {(!focus || focus === 'send') && (
      <section className="overflow-hidden rounded-xl bg-card text-card-foreground shadow-sm ring-1 ring-border/60">
        {!focus && (
        <button type="button" data-coach="tl-cards" onClick={() => toggleSection('mail')} aria-expanded={expanded === 'mail'} aria-controls="referral-mail-workspace" className="flex w-full flex-wrap items-center gap-3 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/5 px-5 py-4 text-left transition-colors hover:from-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15"><Send className="h-5 w-5 text-primary" /></span>
          <span className="min-w-[160px] flex-1"><span className="block font-display text-lg font-semibold tracking-tight">Mail Outreach</span><span className="mt-0.5 block text-sm text-muted-foreground">Send an email or a personal, handwritten note.</span></span>
          <span className={cn('inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold', expanded === 'mail' ? 'text-primary' : 'bg-primary text-primary-foreground shadow-sm')}>{expanded === 'mail' ? 'Hide details' : 'View options'}<ChevronDown className={cn('h-4 w-4 motion-safe:transition-transform', expanded === 'mail' && 'rotate-180')} /></span>
        </button>
        )}
        <div id="referral-mail-workspace" hidden={focus ? false : expanded !== 'mail'} className="border-t border-border/60 p-4 sm:p-5">
        <TabsContent value="send" forceMount className="mt-0">
          <SendMailHub
            contacts={contacts}
            selectedIds={selectedIds}
            mailFocusId={mailFocusId}
            sub={mailSub}
            onSubChange={setMailSub}
            onFocusHandled={() => setMailFocusId(null)}
            onSent={() => fetchContacts()}
            outreachRefresh={outreachRefresh}
            onCompose={(ids) => setComposer({ open: true, contactIds: ids ?? selectedIds })}
            inboxFocusId={inboxFocusId}
            onInboxFocusHandled={() => setInboxFocusId(null)}
            onReply={startReply}
            onOpenContact={(id) => { const c = contacts.find(x => x.id === id); if (c) openContactDetail(c); }}
            inboxUnread={inboxUnread}
            onInboxUnreadChange={setInboxUnread}
            focus={focus}
          />
        </TabsContent>
        </div>
      </section>
      )}
      </Tabs>

      <EmailComposer
        open={composer.open}
        onClose={() => setComposer({ open: false, contactIds: [] })}
        contacts={contacts}
        initialContactIds={composer.contactIds}
        initialSubject={composer.initialSubject}
        initialBody={composer.initialBody}
        replyContext={composer.replyContext ?? null}
        autoInsertLocalDemand={composer.autoInsertStat}
        onSent={() => { fetchContacts(); setOutreachRefresh(n => n + 1); }}
      />

      {/* Email Send Dialog */}
      <Dialog open={emailDialog.open} onOpenChange={(open) => { if (!open) setEmailDialog({ open: false, nudge: null }); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Mail className="w-5 h-5" /> Send Outreach Email</DialogTitle>
            <DialogDescription>
              Send this message directly to {emailDialog.nudge?.contactName}. You can edit before sending.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Recipient Email</Label>
              <Input
                type="email"
                placeholder="provider@example.com"
                value={emailForm.recipientEmail}
                onChange={(e) => setEmailForm(f => ({ ...f, recipientEmail: e.target.value }))}
              />
              {!emailForm.recipientEmail && (
                <p className="text-xs text-amber-600 mt-1">No email on file. Enter the provider&apos;s email address.</p>
              )}
            </div>
            <div>
              <Label>Subject</Label>
              <Input
                value={emailForm.subject}
                onChange={(e) => setEmailForm(f => ({ ...f, subject: e.target.value }))}
              />
            </div>
            <div>
              <Label>Message</Label>
              <Textarea
                value={emailForm.message}
                onChange={(e) => setEmailForm(f => ({ ...f, message: e.target.value }))}
                rows={8}
                className="text-sm"
              />
            </div>
            <label className="flex items-start gap-2.5 rounded-lg border border-violet-200 bg-violet-50/60 dark:border-violet-900 dark:bg-violet-950/30 p-3 cursor-pointer">
              <Checkbox checked={emailBranded} onCheckedChange={(v) => setEmailBranded(v === true)} className="mt-0.5" />
              <span className="text-xs leading-relaxed">
                <span className="font-medium flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-violet-600" /> Send as a branded HTML email <Badge variant="outline" className="text-[10px] px-1.5 py-0">Pro</Badge></span>
                <span className="block text-muted-foreground">Wraps your message in a polished design using your practice name, brand color, photo, specialty and contact details. Plain text is the default and is what most doctors reply to. Free includes 10 branded recipient sends per month. Pro includes branded sends within its daily email allowance.</span>
                <button type="button" onClick={(e) => { e.preventDefault(); previewEmail(); }} disabled={previewingEmail} className="inline-flex items-center gap-1 mt-1.5 font-medium text-violet-700 dark:text-violet-300 hover:underline disabled:opacity-60">
                  {previewingEmail ? <><Loader2 className="w-3 h-3 animate-spin" /> Loading preview…</> : <><Search className="w-3 h-3" /> Preview this email</>}
                </button>
              </span>
            </label>
            <label className="flex items-start gap-2.5 rounded-lg border bg-muted/40 p-3 cursor-pointer">
              <Checkbox checked={coachAutoFollowUp} onCheckedChange={(v) => setCoachAutoFollowUp(v === true)} className="mt-0.5" />
              <span className="text-xs leading-relaxed">
                <span className="font-medium">Follow up automatically if no reply</span>
                <span className="block text-muted-foreground">We&apos;ll schedule a short, polite follow-up sequence for you. Cancel any time from Follow-Ups.</span>
              </span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailDialog({ open: false, nudge: null })}>Cancel</Button>
            <Button
              data-agent-send
              onClick={sendOutreachEmail}
              disabled={!emailForm.recipientEmail || !emailForm.message || !!sendingEmail}
              className="gap-1.5"
            >
              {sendingEmail ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</> : <><Send className="w-4 h-4" /> Send Email</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
   SEND MAIL HUB — unified sub-tab surface for Handwritten + Email
   ============================================================ */
function SendMailHub({
  contacts,
  selectedIds,
  mailFocusId,
  sub,
  onSubChange: setSub,
  onFocusHandled,
  onSent,
  outreachRefresh,
  onCompose,
  inboxFocusId,
  onInboxFocusHandled,
  onReply,
  onOpenContact,
  inboxUnread,
  onInboxUnreadChange,
  focus,
}: {
  focus?: 'discover' | 'send' | 'pipeline' | null;
  contacts: Contact[];
  selectedIds: string[];
  mailFocusId: string | null;
  sub: 'handwritten' | 'email' | null;
  onSubChange: (sub: 'handwritten' | 'email' | null) => void;
  onFocusHandled: () => void;
  onSent: () => void;
  outreachRefresh: number;
  onCompose: (ids?: string[]) => void;
  inboxFocusId: string | null;
  onInboxFocusHandled: () => void;
  onReply: (r: ReplyRequest) => void;
  onOpenContact: (contactId: string) => void;
  inboxUnread: number;
  onInboxUnreadChange: (n: number) => void;
}) {
  // Keep opened tools mounted so collapsing a channel does not discard its draft.
  const [visited, setVisited] = useState({ handwritten: sub === 'handwritten', email: sub === 'email' });
  useEffect(() => { if (sub) setVisited(current => current[sub] ? current : { ...current, [sub]: true }); }, [sub]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (inboxFocusId) setSub('email'); }, [inboxFocusId]);

  return (
    <div className="space-y-4">
      <div><h2 className="font-display text-lg font-semibold">Reach out to referral partners</h2><p className="mt-1 text-sm text-muted-foreground">Pick how you want to introduce your practice.</p></div>
      {selectedIds.length > 0 && <p className="text-sm text-primary">{selectedIds.length} contact{selectedIds.length === 1 ? '' : 's'} selected for outreach</p>}
      {!focus && <div data-coach="sm-guides"><GuideMeButton tourId="referrals-send-tab" label="Guide me: mail options" /></div>}
      <div className="space-y-3" aria-label="Mail channels">
        {([
          { id: 'handwritten' as const, title: 'Handwritten mail', icon: PenTool, description: 'A note card written in real pen and ink, then mailed for you.' },
          { id: 'email' as const, title: 'Email', icon: Mail, description: 'Write or AI-draft an introduction email, add follow-ups and read replies.' },
        ]).map(({ id, title, icon: Icon, description }) => (
          <section key={id} className="overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-border/60">
            <button type="button" data-coach={`sm-sub-${id}`} onClick={() => setSub(sub === id ? null : id)} aria-expanded={sub === id} aria-controls={`referral-${id}-tools`}
              className="flex min-h-16 w-full items-center gap-3 bg-primary/5 px-4 py-3 text-left hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
              <Icon className="h-5 w-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 font-semibold">{title}{id === 'email' && inboxUnread > 0 && <Badge>{inboxUnread} unread</Badge>}</span></span>
              <ChevronDown className={cn('h-5 w-5 shrink-0 text-primary motion-safe:transition-transform', sub === id && 'rotate-180')} />
            </button>
            <div id={`referral-${id}-tools`} hidden={sub !== id} className="space-y-4 border-t border-border/60 p-3 sm:p-5">
              <p className="text-sm text-muted-foreground">{description}</p>
              <GuideMeButton tourId={id === 'handwritten' ? 'referrals-handwritten-card' : 'referrals-send-email'} label={`Guide me: ${title.toLowerCase()}`} />
              {id === 'handwritten' && (visited.handwritten || sub === id) && <PostcardStudio contacts={contacts} initialContactIds={selectedIds} focusContactId={mailFocusId} onFocusHandled={onFocusHandled} onSent={onSent} />}
              {id === 'email' && (visited.email || sub === id) && <OutreachStatsStrip refreshKey={outreachRefresh} />}
              {id === 'email' && (visited.email || sub === id) && <OutreachTab contacts={contacts} refreshKey={outreachRefresh} onCompose={onCompose} focusReplyId={inboxFocusId} onFocusHandled={onInboxFocusHandled} onReply={onReply} onOpenContact={onOpenContact} inboxUnread={inboxUnread} onInboxUnreadChange={onInboxUnreadChange} />}
            </div>
          </section>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">Nothing is sent until you review and confirm.</p>
    </div>
  );
}
