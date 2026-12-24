'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useFeatureAccess, refreshJourney } from '@/hooks/use-feature-access';
import { useMobileScreen } from '@/hooks/use-mobile-screen';
import { primeUnlockCelebration } from '@/components/unlock-celebration';
import { liveSiteUrl, pendingDomain, copyText } from '@/components/site-link-share';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PhoneInput } from '@/components/phone-input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Globe, Eye, Save, Palette, Layout, FileText, Phone,
  Mail, Loader2, CheckCircle2, ExternalLink, Sparkles, Wand2,
  Monitor, Smartphone, Plus, Trash2, GripVertical, Star,
  MessageSquare, Shield, ChevronUp, ChevronDown,
  Quote, Settings, Users, HelpCircle, Calendar, BookOpen, LayoutTemplate, X,
  MousePointerClick, SlidersHorizontal, Rocket, AlertCircle, Lock, Link2, Copy
} from 'lucide-react';
import Link from 'next/link';
import { websitePlanAllows, normalizeWebsitePlan, WEBSITE_TIER_SUMMARY } from '@/lib/website-plan';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { WebsiteLaunchReview, evaluateLaunchReadiness } from '@/components/website-launch-review';
import { WebsitePublishGenerate, type ApplyPayload } from '@/components/website-publish-generate';
import { WebsiteNextSteps } from '@/components/website-next-steps';
import { ConversationalWebsiteEditor } from '@/components/conversational-website-editor';
import { GuidedLaunchWizard, WEBSITE_JOURNEY_KEY } from '@/components/guided-launch-wizard';
import { WebsiteEditableCanvas } from '@/components/website-editable-canvas';
import { BookingEmbedPreview } from '@/components/website-booking-embed';
import { WebsiteStartScreen } from '@/components/website-start-screen';
import { WebsiteBannerLinks } from '@/components/website-banner-links';
import { PracticeAssetsHub } from '@/components/practice-assets-hub';
import { CoachTour, emitCoachEvent, GuideMeButton } from '@/components/coach-tour';
import { WebsiteAiReview, type WebsiteSuggestion } from '@/components/website-ai-review';
import { WebsiteDraftPreview } from '@/components/website-draft-preview';
import { WebsitePagesPanel } from '@/components/website-pages-panel';
import { buildWebsiteArchitecture, parseArchitecture, type WebsiteArchitecture } from '@/lib/website-architecture';
import { publicationSnapshot } from '@/lib/website-experience';
import { WebsiteVersions } from '@/components/website-versions';
import { WebsiteStylePanel } from '@/components/website-style-panel';
import { WebsiteVoicePanel } from '@/components/website-voice-panel';
import { WebsiteSectionLibrary } from '@/components/website-section-library';
import { WebsiteResults } from '@/components/website-results';
import { WebsiteHealthPanel } from '@/components/website-health-panel';
import { CustomDomainPanel } from '@/components/custom-domain-panel';
import { TONES, websiteChecks } from '@/lib/website-experience';
import type { VideoBlock } from '@/lib/video-embed';
import { WebsiteSectionPanel } from '@/components/website-section-panel';
import { WebsiteSortableSections } from '@/components/website-sortable-sections';
import { Columns2, HeartPulse, Undo2, Redo2, ArrowLeft, Search, Hammer, RefreshCw, ArrowRight, Zap, MoreHorizontal, RotateCcw, Info } from 'lucide-react';
import { WebsiteRedesignWizard, type RedesignPatch } from '@/components/website-redesign-wizard';
import { useBuilderFocus } from '@/components/dashboard-shell';
import { WebsiteHealthDialog } from '@/components/website-health-dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { WebsiteCommandPalette, PALETTE_SHORTCUT_LABEL } from '@/components/website-command-palette';
import { DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { GALLERY_TEMPLATES, type GalleryTemplate } from '@/lib/website-template-gallery';
import { TemplatePreviewFrame } from '@/components/template-preview-frame';
import { TemplatePreviewModal } from '@/components/template-preview-modal';
import { ShareMoment } from '@/components/share-moment';
import { SiteSharePanel } from '@/components/site-share-panel';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog';

interface Testimonial {
  name: string;
  quote: string;
  condition?: string;
}

interface ServicePage {
  id: string;
  title: string;
  slug: string;
  heroHeadline: string | null;
  content: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  sortOrder: number;
  published: boolean;
}

interface WebsiteSettings {
  id: string;
  slug: string;
  published: boolean;
  theme: string;
  tone: string;
  enabledSections: string[];
  heroTitle: string | null;
  heroSubtitle: string | null;
  aboutContent: string | null;
  servicesContent: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  primaryColor: string | null;
  bookingUrl: string | null;
  bookingType?: string | null;
  bookingEmbedUrl?: string | null;
  testimonials: Testimonial[] | null;
  faqItems: any[] | null;
  servicePages?: ServicePage[];
  hideBuiltWith?: boolean | null;
  ctaLabel?: string | null;
  copySource?: string | null;
  aiDraftFields?: Record<string, boolean> | null;
  user?: any;
}

const ALL_SECTIONS = [
  { id: 'hero', label: 'Introduction', icon: Layout, required: true },
  { id: 'whatToExpect', label: 'What to expect', icon: Calendar },
  { id: 'credentials', label: 'Credentials', icon: Shield },
  { id: 'about', label: 'About', icon: FileText },
  { id: 'services', label: 'Services & Specialties', icon: Users },
  { id: 'testimonials', label: 'Testimonials', icon: Quote },
  { id: 'insurance', label: 'Insurance & Payment', icon: HelpCircle },
  { id: 'faq', label: 'FAQ', icon: MessageSquare },
  { id: 'booking', label: 'Book Appointment', icon: Calendar },
  { id: 'contact', label: 'Contact Form', icon: Mail, required: true },
];

const DEFAULT_SECTIONS = ['hero', 'credentials', 'about', 'services', 'testimonials', 'insurance', 'faq', 'contact'];

/** Compact "this is part of the Starter website" notice used for locked features. */
function StarterLock({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-dashed border-[#23864f]/25 bg-[#23864f]/[0.03] p-4">
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white border border-[#23864f]/15 text-[#23864f]">
        <Lock className="w-3.5 h-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#181e25]">{title}</p>
        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{body}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button asChild size="sm" variant="outline" className="h-7 text-xs border-[#23864f]/30 text-[#23864f] hover:bg-[#23864f]/5">
            <Link href="/settings?tab=subscription">Explore Expanded</Link>
          </Button>
          <span className="text-[11px] text-muted-foreground">{WEBSITE_TIER_SUMMARY.starter.items.join(' · ')}</span>
        </div>
      </div>
    </div>
  );
}

export function WebsiteBuilderClient({ sectionBuilderEnabled = false, domainStartSite }: { sectionBuilderEnabled?: boolean; domainStartSite?: { sharedUrl: string | null; published: boolean; hasLegacyDomain: boolean } }) {
  const [websitePlan, setWebsitePlan] = useState<ReturnType<typeof normalizeWebsitePlan>>('free');
  const [planLoading, setPlanLoading] = useState(true);
  const [planError, setPlanError] = useState(false);

  // Account entitlements can change without issuing a new sign-in token.
  // Refresh only access, never reload the user's unsaved website draft.
  const refreshPlan = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch('/api/subscription', { cache: 'no-store', signal });
      if (!response.ok) throw new Error(`Unable to check website access (${response.status})`);
      const data = await response.json();
      if (!['free', 'starter', 'pro'].includes(data.plan)) throw new Error('Invalid account plan response');
      if (signal?.aborted) return;
      setWebsitePlan(normalizeWebsitePlan(data.plan));
      setPlanError(false);
    } catch (error) {
      if (signal?.aborted) return;
      console.error('Website access check:', error);
      setPlanError(true);
    } finally {
      if (!signal?.aborted) setPlanLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => { void refreshPlan(controller.signal); };
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      controller.abort();
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshPlan]);
  const canUseAiEditing = websitePlanAllows(websitePlan, 'ai-editing');
  const canAddServicePages = websitePlanAllows(websitePlan, 'service-pages');
  const canRemoveBadge = websitePlanAllows(websitePlan, 'remove-badge');
  const canEmbedBooking = websitePlanAllows(websitePlan, 'embedded-booking');
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile' | 'split'>('desktop');
  // Phones get the mobile view only; tablets and desktops keep desktop, mobile and split.
  const isMobileScreen = useMobileScreen();
  const viewMode: 'desktop' | 'mobile' | 'split' = isMobileScreen ? 'mobile' : previewMode;
  const canvasMode: 'desktop' | 'mobile' = viewMode === 'mobile' ? 'mobile' : 'desktop';
  const [activeEditorTab, setActiveEditorTab] = useState('content');
  const [builderMode, setBuilderMode] = useState<'canvas' | 'advanced'>('canvas');
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [form, setForm] = useState({
    slug: '',
    published: false,
    theme: 'professional',
    tone: 'warm',
    heroTitle: '',
    heroSubtitle: '',
    aboutContent: '',
    servicesContent: '',
    contactEmail: '',
    contactPhone: '',
    primaryColor: '#23864f',
    bookingUrl: '',
    bookingType: 'link',
    bookingEmbedUrl: '',
    enabledSections: DEFAULT_SECTIONS as string[],
    testimonials: [] as Testimonial[],
    faqItems: [] as any[],
    whatToExpect: [] as Array<{ title: string; description?: string }>,
    sectionVariants: {} as Record<string, string>,
    fontPairing: 'system-clean',
    designStyle: 'neutral',
    heroImageUrl: null as string | null,
    providerPhotoUrl: null as string | null,
    hideBuiltWith: false,
    ctaLabel: '' as string,
    brandStyle: {} as Record<string,string>,
    seoTitle: '', seoDescription: '', stickyBooking: false,
    videoBlocks: [] as VideoBlock[],
    sectionStyles: {} as Record<string, any>,
    imageMeta: {} as Record<string, any>,
    siteArchitecture: null as WebsiteArchitecture | null,
    // Signature of the Practice Information this draft was last built/synced from.
    // Travels with autosave so the "update from my info" nudge has a baseline.
    profileSyncSignature: '' as string,
  });
  const [previewPageSlug, setPreviewPageSlug] = useState('');
  const formRef = useRef(form);
  const savePromise = useRef<Promise<void> | null>(null);
  // Live public URL captured on the most recent successful publish, so the
  // Publish button can redirect the owner straight to their live site.
  const lastPublishedUrl = useRef<string>('');
  const lastSaved = useRef('');
  const savedRevision = useRef('');
  const history = useRef<typeof form[]>([]);
  const previousForm = useRef(form);
  const skipHistory = useRef(false);
  const [historySize, setHistorySize] = useState(0);
  const future = useRef<typeof form[]>([]);
  const [futureSize, setFutureSize] = useState(0);
  const [saveState, setSaveState] = useState<'saved' | 'unsaved' | 'saving' | 'error'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [, setClockTick] = useState(0);
  // Another tab/device saved a newer draft; the user chooses which copy wins.
  const [conflict, setConflict] = useState<{ updatedAt: string } | null>(null);
  const [healthOpen, setHealthOpen] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<'edit' | 'style' | 'preview' | 'results' | 'domain'>('edit');
  // Overview landing: built sites open on a calm summary (preview + essentials + one major
  // CTA) instead of dropping straight into the editing canvas. Any navigation into a builder
  // area exits the overview; the "Overview" button brings it back.
  const [showOverview, setShowOverview] = useState(true);
  // Full-page focus: while editing (not on the overview) hide the app sidebar +
  // header so the builder fills the width, like the Rebuild wizard.
  const { setFocus: setShellFocus } = useBuilderFocus();
  useEffect(() => {
    setShellFocus(!showOverview);
    return () => setShellFocus(false);
  }, [showOverview, setShellFocus]);
  // Editor declutter: the full "publish & checks" panel (publish, essentials, checks,
  // brand kit) stays collapsed by default so the edit view is clean and full-width like
  // the Rebuild wizard. Reveal it from the header's "Publish & checks" toggle.
  const [editorStatusOpen, setEditorStatusOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingSite, setDeletingSite] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Builder areas (left rail). Pages & Reviews and Settings open the details drawer over the canvas.
  type BuilderArea = 'build' | 'design' | 'pages' | 'settings' | 'preview' | 'results' | 'domain';
  const area: BuilderArea = workspaceView === 'style' ? 'design'
    : workspaceView === 'edit' ? (builderMode === 'advanced' ? (['pages', 'testimonials'].includes(activeEditorTab) ? 'pages' : 'settings') : 'build')
      : workspaceView;
  const previousArea = useRef<BuilderArea>('build');
  const areaRef = useRef<BuilderArea>(area);
  useEffect(() => { if (areaRef.current !== area) { previousArea.current = areaRef.current; areaRef.current = area; } }, [area]);
  const goArea = useCallback((next: BuilderArea, tab?: string) => {
    setShowOverview(false);
    if (next === 'build') { setBuilderMode('canvas'); setWorkspaceView('edit'); return; }
    if (next === 'design') { setWorkspaceView('style'); return; }
    if (next === 'pages') { setWorkspaceView('edit'); setBuilderMode('advanced'); setActiveEditorTab(tab && ['pages', 'testimonials'].includes(tab) ? tab : 'pages'); return; }
    if (next === 'settings') { setWorkspaceView('edit'); setBuilderMode('advanced'); setActiveEditorTab(tab && ['settings', 'content', 'design'].includes(tab) ? tab : 'settings'); return; }
    if (next === 'preview') setBuilderMode('canvas');
    setWorkspaceView(next);
  }, []);
  const goOverview = () => {
    setWorkspaceView('edit');
    setBuilderMode('canvas');
    setShowOverview(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const goBack = () => { const target = previousArea.current; goArea(['pages', 'settings'].includes(target) ? 'build' : target); };
  const [selectedSection, setSelectedSection] = useState('hero');
  const [suggestion, setSuggestion] = useState<WebsiteSuggestion | null>(null);
  // Practice Information sync state (from GET /api/website-settings).
  const [profileSync, setProfileSync] = useState<{ changed: boolean; summary: string; current: string }>({ changed: false, summary: '', current: '' });
  const [syncing, setSyncing] = useState(false);
  // Field keys the last applied AI suggestion changed (drives the editor's "Changed" glow).
  const [appliedKeys, setAppliedKeys] = useState<{ keys: string[]; n: number }>({ keys: [], n: 0 });
  const [templatePreview, setTemplatePreview] = useState<GalleryTemplate | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [rewriting, setRewriting] = useState(false);
  // Setup ladder (null for Pro / admin / Academy = no gating).
  const { journey } = useFeatureAccess();
  const [showNextSteps, setShowNextSteps] = useState(false);
  const [publishNudgeDismissed, setPublishNudgeDismissed] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const requestPublish = () => { setPublishError(null); setShowPublishConfirm(true); };
  // Publish bar visibility drives the sticky toolbar's Publish shortcut.
  const [reviewInView, setReviewInView] = useState(true);
  const reviewNode = useRef<HTMLDivElement | null>(null);
  const reviewObserver = useRef<IntersectionObserver | null>(null);
  const reviewRef = useCallback((node: HTMLDivElement | null) => {
    reviewObserver.current?.disconnect();
    reviewObserver.current = null;
    reviewNode.current = node;
    if (!node) { setReviewInView(false); return; }
    setReviewInView(true);
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setReviewInView(entry.isIntersecting), { rootMargin: '-72px 0px 0px 0px' });
    observer.observe(node);
    reviewObserver.current = observer;
  }, []);
  useEffect(() => () => reviewObserver.current?.disconnect(), []);
  // Below xl the "Your page" panel folds so the canvas comes first.
  const [pagePanelOpen, setPagePanelOpen] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [servicePages, setServicePages] = useState<ServicePage[]>([]);
  const [editingPage, setEditingPage] = useState<ServicePage | null>(null);
  const [newPageTitle, setNewPageTitle] = useState('');

  // Testimonial editing
  const [newTestimonial, setNewTestimonial] = useState<Testimonial>({ name: '', quote: '', condition: '' });

  const [wizardDismissed, setWizardDismissed] = useState(false);
  const [startBuilding, setStartBuilding] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | undefined>(undefined);
  const [showShareMoment, setShowShareMoment] = useState(false);
  const [liveLink, setLiveLink] = useState<{ url: string; pending: string | null }>({ url: '', pending: null });
  const [forceWizard, setForceWizard] = useState(false);
  const [redesignOpen, setRedesignOpen] = useState(false);
  // Hide the floating Ava concierge bubble while the member is focused on a single
  // builder task — brand Rebuild (wizard open) or customizing the site (editing, not
  // the overview) — so they focus one task at a time. The widget lives in the root
  // layout (outside this tree), so we signal it via a window event + body flag.
  const conciergeHidden = redesignOpen || !showOverview;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (conciergeHidden) document.body.dataset.builderFocus = '1';
    else delete document.body.dataset.builderFocus;
    window.dispatchEvent(new CustomEvent('np:builder-focus', { detail: conciergeHidden }));
    return () => {
      if (typeof window === 'undefined') return;
      delete document.body.dataset.builderFocus;
      window.dispatchEvent(new CustomEvent('np:builder-focus', { detail: false }));
    };
  }, [conciergeHidden]);
  // Guided Rebuild → "Edit content & sections": drops into the real content editor while keeping the rebuild's 1‑2‑3 context bar visible.
  const [rebuildContentMode, setRebuildContentMode] = useState(false);
  const [rebuildInitialStep, setRebuildInitialStep] = useState(0);
  const enterEditor = useCallback((area?: BuilderArea, tab?: string) => {
    goArea(area ?? 'build', tab); // goArea clears the overview
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }, [goArea]);
  // "How do you want to edit?" chooser shown when the primary Edit website CTA is
  // clicked: a guided quick rebuild (opens the Rebuild wizard) or custom editing
  // (drops straight into the full builder).
  const [editChoiceOpen, setEditChoiceOpen] = useState(false);

  // Rebuild flow: apply a DESIGN-ONLY patch. Practice content (copy, services,
  // contact, reviews, hero image) is intentionally left untouched.
  const applyRedesign = (patch: RedesignPatch) => {
    setForm(prev => ({ ...prev,
      theme: patch.theme, tone: patch.tone, primaryColor: patch.primaryColor,
      fontPairing: patch.fontPairing, designStyle: patch.designStyle,
      sectionVariants: patch.sectionVariants,
    }));
    setBuilderMode('canvas'); setWorkspaceView('preview');
    toast.success('New design applied. Your words and details are unchanged — preview it, then publish.');
  };

  const deleteWebsite = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    setDeletingSite(true);
    try {
      const res = await fetch('/api/website-settings/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || 'Could not delete the website.');
      }
      setDeleteOpen(false);
      setDeleteConfirmText('');
      toast.success('Website deleted and archived. You can restore it later from the admin archive.');
      await fetchSettings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the website.');
    } finally {
      setDeletingSite(false);
    }
  };

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/website-settings');
      if (res.ok) {
        const data = await res.json();
        if (data) {
          setSettings(data);
          savedRevision.current = data.updatedAt;
          setSaveState('saved');
          if (data.published) {
            const url = liveSiteUrl(window.location.origin, data);
            setLiveLink({ url, pending: pendingDomain(data) });
          }
          skipHistory.current = true;
          const hydrated = {
            slug: data?.slug ?? '',
            published: data?.published ?? false,
            theme: data?.theme ?? 'professional',
            tone: data?.tone ?? 'warm',
            heroTitle: data?.heroTitle ?? '',
            heroSubtitle: data?.heroSubtitle ?? '',
            aboutContent: data?.aboutContent ?? '',
            servicesContent: data?.servicesContent ?? '',
            contactEmail: data?.contactEmail ?? '',
            contactPhone: data?.contactPhone ?? '',
            primaryColor: data?.primaryColor ?? '#23864f',
            bookingUrl: data?.bookingUrl ?? '',
            bookingType: data?.bookingType ?? 'link',
            bookingEmbedUrl: data?.bookingEmbedUrl ?? '',
            enabledSections: data?.enabledSections?.length > 0 ? data.enabledSections : DEFAULT_SECTIONS,
            testimonials: Array.isArray(data?.testimonials) ? data.testimonials : [],
            faqItems: Array.isArray(data?.faqItems) ? data.faqItems : [],
            whatToExpect: Array.isArray(data?.whatToExpect) ? data.whatToExpect : [],
            sectionVariants: (data?.sectionVariants && typeof data.sectionVariants === 'object') ? data.sectionVariants : {},
            fontPairing: data?.fontPairing ?? 'system-clean',
            designStyle: data?.designStyle ?? 'neutral',
            heroImageUrl: data?.heroImageUrl ?? null,
            providerPhotoUrl: data?.providerPhotoUrl ?? null,
            hideBuiltWith: data?.hideBuiltWith ?? false,
            ctaLabel: data?.ctaLabel ?? '',
            brandStyle: data?.brandStyle ?? {},
            seoTitle: data?.seoTitle ?? '', seoDescription: data?.seoDescription ?? '', stickyBooking: data?.stickyBooking ?? false,
            videoBlocks: Array.isArray(data?.videoBlocks) ? data.videoBlocks : [],
            sectionStyles: (data?.sectionStyles && typeof data.sectionStyles === 'object' && !Array.isArray(data.sectionStyles)) ? data.sectionStyles : {},
            imageMeta: (data?.imageMeta && typeof data.imageMeta === 'object' && !Array.isArray(data.imageMeta)) ? data.imageMeta : {},
            siteArchitecture: parseArchitecture(data.siteArchitecture),
            profileSyncSignature: data?.profileSyncSignature ?? '',
          };
          setForm(hydrated);
          // Practice-Information nudge: whether the profile changed since this
          // site was last built, plus a one-line summary of what's on file.
          setProfileSync({
            changed: !!data?.profileChanged,
            summary: typeof data?.profileSummary === 'string' ? data.profileSummary : '',
            current: typeof data?.profileSignatureCurrent === 'string' ? data.profileSignatureCurrent : '',
          });
          // Persistent undo: restore the saved stacks so ⌘Z still works after a refresh.
          const eh = data?.editHistory;
          const okEntry = (e: any) => !!e && typeof e === 'object' && !Array.isArray(e) && typeof e.heroTitle === 'string';
          if (eh && typeof eh === 'object' && Array.isArray(eh.past) && Array.isArray(eh.future)) {
            history.current = eh.past.filter(okEntry).slice(-30).map((e: any) => ({ ...hydrated, ...e }));
            future.current = eh.future.filter(okEntry).slice(0, 30).map((e: any) => ({ ...hydrated, ...e }));
          } else { history.current = []; future.current = []; }
          setHistorySize(history.current.length); setFutureSize(future.current.length);
          if (data?.updatedAt) setLastSavedAt(new Date(data.updatedAt).getTime());
          if (Array.isArray(data?.servicePages)) setServicePages(data.servicePages);
        }
        return true;
      }
      throw new Error('Could not load the saved draft.');
    } catch (err) {
      console.error('Failed to load settings:', err);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSettings(); }, [fetchSettings]);

  const aiDraftFieldKeys = useMemo(() => {
    const v = settings?.aiDraftFields;
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).filter(k => (v as any)[k]) : [];
  }, [settings?.aiDraftFields]);
  // Persist content accepted from the publish-checklist "Generate for me" helper.
  // Website copy + the AI-draft markers save together; name/credentials save via
  // their own endpoints. Everything stays fully editable afterward.
  const applyGeneratedFix = useCallback(async (payload: ApplyPayload): Promise<boolean> => {
    try {
      if (payload.website || payload.aiDraftFields?.length) {
        const existing = (settings?.aiDraftFields && typeof settings.aiDraftFields === 'object' && !Array.isArray(settings.aiDraftFields))
          ? { ...(settings.aiDraftFields as Record<string, boolean>) } : {};
        (payload.aiDraftFields || []).forEach(k => { existing[k] = true; });
        const res = await fetch('/api/website-settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(payload.website || {}),
            ...(payload.aiDraftFields?.length ? { aiDraftFields: existing } : {}),
          }),
        });
        if (!res.ok) throw new Error('save-website');
      }
      if (payload.saveName?.name) {
        const r1 = await fetch('/api/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: payload.saveName.name }),
        });
        if (!r1.ok) throw new Error('save-name');
        if (payload.saveName.credentials) {
          const r2 = await fetch('/api/practice-assets', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credentials: payload.saveName.credentials }),
          });
          if (!r2.ok) throw new Error('save-credentials');
        }
      }
      await fetchSettings();
      toast.success('Saved — you can edit it anytime.');
      return true;
    } catch {
      toast.error('Could not save that. Please try again.');
      return false;
    }
  }, [settings?.aiDraftFields, fetchSettings]);

  useEffect(() => {
    // Continuity: once someone reaches the builder they are never a "first visit" again
    try { localStorage.setItem('website_builder_visited', '1'); } catch { /* ignore */ }
    // Remember the last theme as a default, but always show the start screen so the
    // template the member picks now wins over a stale saved one.
    try {
      const journeyTheme = localStorage.getItem(WEBSITE_JOURNEY_KEY);
      if (journeyTheme) { setSelectedTemplateId(journeyTheme); }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { formRef.current = form; }, [form]);

  // Undo/redo stacks travel with every autosave (≤30 each, ≤250 KB) so they
  // survive a refresh. Oldest entries are dropped first if the payload is large.
  const packHistory = () => {
    let past = history.current.slice(-30);
    const fut = future.current.slice(0, 30);
    while (past.length && JSON.stringify({ past, future: fut }).length > 250_000) past = past.slice(1);
    return { past, future: fut };
  };

  const saveSettings = async (): Promise<void> => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    if (savePromise.current) { await savePromise.current; return saveSettings(); }
    const snapshot = formRef.current;
    const serialized = JSON.stringify(snapshot);
    if (serialized === lastSaved.current) return;
    setSaving(true); setSaveState('saving');
    const run = async () => {
      try {
        const res = await fetch('/api/website-settings', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...snapshot,
            testimonials: snapshot.testimonials.length ? snapshot.testimonials : null,
            faqItems: snapshot.faqItems.length ? snapshot.faqItems : null,
            ...(savedRevision.current ? { expectedUpdatedAt: savedRevision.current } : {}),
            editHistory: packHistory(),
          }),
        });
        const data = await res.json();
        if (res.status === 409 && data?.error === 'draft_conflict') { setConflict({ updatedAt: String(data.updatedAt || '') }); throw new Error('draft_conflict'); }
        if (!res.ok) throw new Error(data.error || 'Could not save your draft');
        lastSaved.current = serialized;
        savedRevision.current = data.updatedAt;
        setLastSavedAt(Date.now());
        setSettings(data);
        setSaveState(JSON.stringify(formRef.current) === serialized ? 'saved' : 'unsaved');
      } catch (error) {
        console.error('Website draft save:', error);
        setSaveState('error');
      } finally { setSaving(false); }
    };
    savePromise.current = run();
    await savePromise.current;
    savePromise.current = null;
  };

  // Track all editing paths, not only canvas blur. Each save reads the latest draft.
  useEffect(() => {
    if (loading) { previousForm.current = form; lastSaved.current = JSON.stringify(form); return; }
    if (skipHistory.current) {
      skipHistory.current = false;
      previousForm.current = form;
      lastSaved.current = JSON.stringify(form);
      return;
    }
    if (JSON.stringify(previousForm.current) === JSON.stringify(form)) return;
    history.current = [...history.current.slice(-29), previousForm.current];
    previousForm.current = form;
    setHistorySize(history.current.length);
    // A fresh edit invalidates anything that could be redone.
    if (future.current.length) { future.current = []; setFutureSize(0); }
    setSaveState('unsaved');
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => { void saveSettings(); }, 1200);
    return () => { if (autosaveTimer.current) clearTimeout(autosaveTimer.current); };
  }, [form, loading]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (JSON.stringify(formRef.current) !== lastSaved.current) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const prepareVersion = async (): Promise<string> => {
    await saveSettings();
    if (lastSaved.current !== JSON.stringify(formRef.current)) throw new Error('Your draft has not finished saving. Retry save before continuing.');
    if (!savedRevision.current) throw new Error('Save your first draft before continuing.');
    return savedRevision.current;
  };

  const undo = () => {
    const prior = history.current.pop();
    if (!prior) return;
    future.current = [...future.current.slice(-29), formRef.current];
    previousForm.current = prior;
    setForm(prior); setHistorySize(history.current.length); setFutureSize(future.current.length); setSaveState('unsaved');
    setTimeout(() => { void saveSettings(); }, 0);
  };

  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    history.current = [...history.current.slice(-29), formRef.current];
    previousForm.current = next;
    setForm(next); setHistorySize(history.current.length); setFutureSize(future.current.length); setSaveState('unsaved');
    setTimeout(() => { void saveSettings(); }, 0);
  };

  const clearHistory = () => {
    history.current = []; future.current = [];
    setHistorySize(0); setFutureSize(0);
    lastSaved.current = '';
    void saveSettings();
    toast.success('Undo history cleared.');
  };

  // Keyboard shortcuts: ⌘/Ctrl+Z undo, ⌘/Ctrl+Shift+Z or ⌘/Ctrl+Y redo, ⌘/Ctrl+S save.
  // Undo/redo stay out of the way while typing (the field's own undo applies there).
  const shortcutActions = useRef({ undo, redo, save: saveSettings });
  shortcutActions.current = { undo, redo, save: saveSettings };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (k === 's') { e.preventDefault(); void shortcutActions.current.save(); return; }
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (typing) return;
      if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); shortcutActions.current.redo(); }
      else if (k === 'z') { e.preventDefault(); shortcutActions.current.undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Re-render the "Saved · 2 min ago" label every 30 s.
  useEffect(() => { const id = setInterval(() => setClockTick(t => t + 1), 30_000); return () => clearInterval(id); }, []);
  const savedAgo = (ts: number | null) => {
    if (!ts) return '';
    const sec = Math.round((Date.now() - ts) / 1000);
    if (sec < 45) return 'just now';
    if (sec < 3600) return `${Math.max(1, Math.round(sec / 60))} min ago`;
    return new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  const keepMine = () => {
    if (conflict?.updatedAt) savedRevision.current = conflict.updatedAt;
    setConflict(null);
    lastSaved.current = '';
    void saveSettings();
  };
  const reloadLatest = async () => {
    setConflict(null);
    if (await fetchSettings()) toast.success('Loaded the latest draft.');
    else toast.error('Could not reload. Refresh the page.');
  };

  // ---- Publish diffing: compare draft content against the live snapshot ----
  const CONTENT_SUBSET = [
    'theme', 'tone', 'enabledSections', 'heroTitle', 'heroSubtitle',
    'aboutContent', 'servicesContent', 'heroImageUrl', 'providerPhotoUrl',
    'faqItems', 'whatToExpect', 'testimonials', 'contactEmail', 'contactPhone',
    'primaryColor', 'bookingUrl', 'sectionVariants', 'fontPairing', 'designStyle', 'ctaLabel', 'hideBuiltWith',
    'brandStyle', 'seoTitle', 'seoDescription', 'stickyBooking', 'bookingType', 'bookingEmbedUrl',
    'videoBlocks', 'sectionStyles', 'imageMeta', 'siteArchitecture',
  ];
  const serializeContent = (src: any) => {
    const o: any = {};
    for (const k of CONTENT_SUBSET) {
      const v = k === 'siteArchitecture' ? publicationSnapshot(src).siteArchitecture : src?.[k];
      // Empty lists are sent to the server as null on publish, so treat them as equal here.
      const emptyObj = !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0;
      o[k] = v === undefined || v === '' || emptyObj || (Array.isArray(v) && v.length === 0) ? null : v;
    }
    return JSON.stringify(o);
  };
  const publishedSnapshot = (settings as any)?.publishedContent || null;
  const hasSnapshot = !!publishedSnapshot;
  const isDirty = !!settings?.published && hasSnapshot
    && serializeContent(form) !== serializeContent(publishedSnapshot);

  const publishSite = async (): Promise<boolean> => {
    if (publishing) return false;
    // No readiness gate: owners may publish with items still open. The server
    // keeps the live page safe (publicationSnapshot strips anything broken) and
    // the remaining items are shown afterward as a side reminder.
    setPublishError(null);
    const wasPublished = !!settings?.published;
    const ladderActive = !!journey;
    const ladderStage = journey?.stage ?? null;
    setPublishing(true);
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    if (savePromise.current) await savePromise.current;
    const snapshot = formRef.current;
    try {
      const res = await fetch('/api/website-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...snapshot,
          testimonials: snapshot.testimonials.length > 0 ? snapshot.testimonials : null,
          faqItems: snapshot.faqItems.length > 0 ? snapshot.faqItems : null,
          publish: true,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
        savedRevision.current = data.updatedAt;
        lastSaved.current = JSON.stringify(snapshot);
        setSaveState(JSON.stringify(formRef.current) === lastSaved.current ? 'saved' : 'unsaved');
        const url = liveSiteUrl(window.location.origin, { ...data, slug: data?.slug || form.slug });
        lastPublishedUrl.current = url;
        setLiveLink({ url, pending: pendingDomain(data) });
        toast.success(wasPublished ? 'Your changes are now live!' : 'Your website is now published!', url ? {
          description: url.replace(/^https?:\/\//, ''),
          duration: 8000,
          action: {
            label: 'Copy link',
            onClick: () => {
              void copyText(url).then((ok) => (ok ? toast.success('Link copied') : toast.message(`Your link: ${url}`)));
            },
          },
        } : undefined);
        emitCoachEvent('website-published');
        if (ladderActive && ladderStage === 2) {
          // Setup ladder: any publish (first publish OR a republish of a site that
          // is already live) completes stage 2. Re-read the journey right away so
          // the sidebar unlocks Directory Listings and the confetti + achievement
          // prompt (<UnlockCelebration/> in the shell) fires now.
          primeUnlockCelebration(ladderStage);
          void refreshJourney(0, 'published');
        } else if (!wasPublished && (data?.slug || form.slug)) {
          // D1: celebrate + share on the very first publish (no ladder)
          setShowShareMoment(true);
          setShowNextSteps(true);
        }
        return true;
      }
      const failure = await res.json().catch(() => ({}));
      const details = Array.isArray(failure.issues)
        ? failure.issues.filter((issue: any) => issue.severity === 'error' && typeof issue.message === 'string').map((issue: any) => issue.message).join(' ')
        : '';
      const message = res.status === 401
        ? 'Your session expired. Sign in again before publishing.'
        : failure.error === 'draft_conflict'
          ? 'Your draft changed in another tab. Reload the latest draft before publishing.'
          : details || (typeof failure.error === 'string' ? failure.error : 'Could not publish. Your draft is unchanged. Please try again.');
      console.error('Website publish rejected:', res.status, message);
      setPublishError(message);
      setShowPublishConfirm(true);
      toast.error(message);
      return false;
    } catch (error) {
      console.error('Website publish failed:', error);
      const message = 'Could not reach the publishing service. Your draft is unchanged. Check your connection and try again.';
      setPublishError(message);
      setShowPublishConfirm(true);
      toast.error(message);
      return false;
    } finally {
      setPublishing(false);
    }
  };

  const unpublishSite = async (): Promise<boolean> => {
    setPublishing(true);
    try {
      const res = await fetch('/api/website-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, unpublish: true }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
        setForm((prev) => ({ ...prev, published: false }));
        toast.success('Your website has been taken offline.');
        return true;
      }
      toast.error('Could not update. Please try again.');
      return false;
    } finally {
      setPublishing(false);
    }
  };

  // ---- Site Agent bridges: free navigation + publish (one confirmation) ----
  const handleAgentNavigate = (to: string) => {
    if (to.startsWith('section:')) { scrollToSection(to.slice('section:'.length)); return; }
    if (to.startsWith('view:')) {
      const v = to.slice('view:'.length);
      if (['edit', 'style', 'preview', 'results', 'domain'].includes(v)) {
        if (v === 'edit' || v === 'preview') setBuilderMode('canvas');
        setWorkspaceView(v as typeof workspaceView);
      }
      return;
    }
    if (to.startsWith('video:')) { setBuilderMode('canvas'); setWorkspaceView('edit'); return; }
    if (to.startsWith('panel:')) {
      const p = to.slice('panel:'.length);
      setWorkspaceView('edit');
      if (p === 'design') { setWorkspaceView('style'); return; }
      setBuilderMode('advanced');
      if (p === 'pages') setActiveEditorTab('pages');
      else if (p === 'reviews') setActiveEditorTab('testimonials');
      else if (p === 'content' || p === 'settings.booking') setActiveEditorTab('content');
      else setActiveEditorTab('settings');
      const anchor = p === 'settings.search' ? 'search-title'
        : p === 'settings.mobile' ? 'mobile-booking'
          : p === 'settings.booking' ? 'booking-embed' : null;
      if (anchor) setTimeout(() => { document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 160);
    }
  };

  const handleAgentPublish = async (op: 'publish' | 'unpublish'): Promise<{ ok: boolean; note: string }> => {
    if (op === 'publish') {
      const blocking = websiteChecks(form, settings?.user?.practiceProfile).some((i) => i.severity === 'error');
      if (blocking) return { ok: false, note: 'A few required details are still missing. Open “Launch review” to see what to fix before publishing.' };
      if (!window.confirm('Publish your website now? Your latest changes will go live.')) return { ok: false, note: 'Publishing cancelled — nothing went live.' };
      const ok = await publishSite();
      return ok ? { ok: true, note: 'Your website is live.' } : { ok: false, note: 'Could not publish. Please try again.' };
    }
    if (!window.confirm('Take your website offline?')) return { ok: false, note: 'Cancelled — your website stays online.' };
    const ok = await unpublishSite();
    return ok ? { ok: true, note: 'Your website has been taken offline.' } : { ok: false, note: 'Could not update. Please try again.' };
  };

  // Debounced autosave used by the on-page editable canvas
  const scheduleAutosave = () => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => { saveSettings(); }, 1200);
  };
  const pendingUrlView = useRef<string | null>(null);
  // Restore the workspace view on mount. A `?view=` URL param wins over the last-used
  // value saved in localStorage, so deep links (e.g. ?view=results) open the right tab.
  useEffect(() => {
    const valid = ['edit', 'style', 'preview', 'results', 'domain'];
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('view');
      if (fromUrl && valid.includes(fromUrl)) {
        pendingUrlView.current = fromUrl;
        setWorkspaceView(fromUrl as typeof workspaceView);
        // Only a non-default view is a real deep link worth skipping the overview for.
        // 'edit' is the persisted default, so it should still land on the overview.
        if (fromUrl !== 'edit') setShowOverview(false);
        return;
      }
      const stored = window.localStorage.getItem('wb_workspace_view');
      if (stored && valid.includes(stored)) {
        setWorkspaceView(stored as typeof workspaceView);
      }
    } catch { /* localStorage / URL unavailable */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Persist the view to localStorage and reflect it in the URL (shareable deep link).
  // A `?view=` deep link must not be overwritten by the initial default before the
  // restore effect's state update has landed (dev double-invoked effects exposed this).
  useEffect(() => {
    if (pendingUrlView.current) {
      if (workspaceView !== pendingUrlView.current) return;
      pendingUrlView.current = null;
    }
    try { window.localStorage.setItem('wb_workspace_view', workspaceView); } catch { /* ignore */ }
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('view') !== workspaceView) {
        url.searchParams.set('view', workspaceView);
        window.history.replaceState(null, '', url.toString());
      }
    } catch { /* URL API unavailable */ }
  }, [workspaceView]);
  useEffect(() => () => { if (autosaveTimer.current) clearTimeout(autosaveTimer.current); }, []);

  // Launch Review: scroll to a section on the canvas (checklist deep-link)
  const scrollToSection = (sectionId: string) => {
    setShowOverview(false);
    if (sectionId === 'pages') { goArea('pages'); return; }
    setWorkspaceView('edit');
    if (sectionId === 'search') { setBuilderMode('advanced'); setActiveEditorTab('settings'); return; }
    setSelectedSection(sectionId);
    if (sectionId === 'profile') { window.location.href = '/practice-info'; return; }
    if (!form.enabledSections.includes(sectionId)) {
      // Optional sections (booking, insurance) may be hidden — turn them on, then scroll
      setForm((prev) => ({ ...prev, enabledSections: [...prev.enabledSections, sectionId] }));
      scheduleAutosave();
    }
    setBuilderMode('canvas');
    setTimeout(() => {
      document.getElementById(`site-section-${sectionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  // Launch Review: AI copywriter (playbook-driven) rewrites the whole draft
  const rewriteWithAi = async () => {
    if (!canUseAiEditing || rewriting) return;
    const before = { ...formRef.current };
    setRewriting(true);
    try {
      const res = await fetch('/api/website-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'rewrite', tone: formRef.current.tone }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok && data?.source === 'ai') {
        setSuggestion({ changes: data.changes, before, summary: 'A fresh draft based on your practice details.', notes: data.notes, warnings: data.warnings });
      } else {
        toast.error(data?.message || 'The AI writer is busy right now — your current draft is untouched. Try again in a moment.');
      }
    } catch {
      toast.error('The AI writer is unavailable right now — your current draft is untouched.');
    } finally {
      setRewriting(false);
    }
  };

  // "Update from my Practice Information": deterministic refresh of the draft copy
  // from the current profile. No AI, no allowance spend, available on every plan.
  // The result is shown in the same review dialog so nothing is overwritten
  // silently — the user applies it explicitly.
  const syncFromProfile = async () => {
    if (syncing) return;
    const before = { ...formRef.current };
    setSyncing(true);
    try {
      const res = await fetch('/api/website-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'sync' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok && data?.source === 'sync') {
        setSuggestion({
          changes: data.changes,
          before,
          summary: 'Refreshed from your Practice Information.',
          notes: data.notes,
          warnings: data.warnings,
          syncSignature: data.signature || profileSync.current || '',
          kind: 'sync',
        });
      } else {
        toast.error(data?.error || data?.message || 'Could not read your Practice Information right now. Try again in a moment.');
      }
    } catch {
      toast.error('Could not reach your Practice Information right now. Your draft is untouched.');
    } finally {
      setSyncing(false);
    }
  };

  // Tucked-away: return to the guided wizard (keeps the saved site until a new draft is built)
  const startOver = () => {
    try { localStorage.removeItem(WEBSITE_JOURNEY_KEY); } catch { /* ignore */ }
    setStartBuilding(false);
    setWizardDismissed(false);
    setForceWizard(true);
  };

  // Everything the Site assistant may read/change (kept in one place for both AI calls).
  const aiCurrent = () => {
    const f: any = formRef.current;
    return {
      heroTitle: f.heroTitle,
      heroSubtitle: f.heroSubtitle,
      aboutContent: f.aboutContent,
      servicesContent: f.servicesContent,
      contactEmail: f.contactEmail,
      contactPhone: f.contactPhone,
      bookingUrl: f.bookingUrl,
      tone: f.tone,
      primaryColor: f.primaryColor,
      enabledSections: f.enabledSections,
      ctaLabel: f.ctaLabel,
      faqItems: f.faqItems,
      whatToExpect: f.whatToExpect,
      sectionVariants: f.sectionVariants,
      fontPairing: f.fontPairing,
      sectionStyles: f.sectionStyles,
    };
  };

  // Natural-language AI editing used by the assistant bar and "Regenerate section".
  // `audit` = "Find what to improve" (only runs when the user asks).
  const applyAiEdit = async (
    instruction: string,
    opts: { audit?: boolean } = {},
  ): Promise<{ changes: any; summary: string; notes: string; intent?: any } | null> => {
    if (!canUseAiEditing || rewriting) return null;
    const before = { ...formRef.current };
    setRewriting(true);
    try {
      const res = await fetch('/api/website-edit-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction, audit: !!opts.audit, current: aiCurrent() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || 'The assistant had trouble with that.');
        return null;
      }
      if (data?.changes && Object.keys(data.changes).length > 0) {
        setSuggestion({ changes: data.changes, before, summary: data.summary || 'Suggested changes', notes: data.notes, warnings: data.warnings, instruction });
      }
      return { changes: data?.changes || {}, summary: data?.summary || '', notes: data?.notes || '', intent: data?.intent || null };
    } catch {
      toast.error('The assistant is unavailable right now. Please try again.');
      return null;
    } finally { setRewriting(false); }
  };

  // Scoped "Mark & edit": restrict the AI to the marked field(s) and return the raw
  // result WITHOUT opening the review dialog, so the canvas can show a bubble preview.
  const requestScopedEdit = async (
    instruction: string,
    scope: string[],
  ): Promise<{ changes: any; summary: string; notes: string; warnings: string[]; intent?: any } | null> => {
    if (!canUseAiEditing || rewriting) return null;
    setRewriting(true);
    try {
      const res = await fetch('/api/website-edit-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction, scope, current: aiCurrent() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || 'The assistant had trouble with that.');
        return null;
      }
      return { changes: data?.changes || {}, summary: data?.summary || '', notes: data?.notes || '', warnings: data?.warnings || [], intent: data?.intent || null };
    } catch {
      toast.error('The assistant is unavailable right now. Please try again.');
      return null;
    } finally { setRewriting(false); }
  };

  // Open the full review dialog for a scoped suggestion that needs fact confirmation.
  const openReview = (args: { changes: any; summary: string; notes: string; warnings: string[]; instruction: string }) => {
    setSuggestion({ changes: args.changes, before: { ...formRef.current }, summary: args.summary || 'Suggested changes', notes: args.notes, warnings: args.warnings, instruction: args.instruction });
  };


  // Section management
  const toggleSection = (sectionId: string) => {
    const section = ALL_SECTIONS.find(s => s.id === sectionId);
    if (section?.required) return;
    setForm(prev => {
      const enabled = prev.enabledSections.includes(sectionId)
        ? prev.enabledSections.filter(s => s !== sectionId)
        : [...prev.enabledSections, sectionId];
      return { ...prev, enabledSections: enabled };
    });
  };

  const moveSectionUp = (sectionId: string) => {
    setForm(prev => {
      const arr = [...prev.enabledSections];
      const idx = arr.indexOf(sectionId);
      if (idx <= 0) return prev;
      [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
      return { ...prev, enabledSections: arr };
    });
  };

  const moveSectionDown = (sectionId: string) => {
    setForm(prev => {
      const arr = [...prev.enabledSections];
      const idx = arr.indexOf(sectionId);
      if (idx < 0 || idx >= arr.length - 1) return prev;
      [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
      return { ...prev, enabledSections: arr };
    });
  };

  // Testimonial management
  const addTestimonial = () => {
    if (!newTestimonial.name.trim() || !newTestimonial.quote.trim()) {
      toast.error('Name and quote are required');
      return;
    }
    setForm(prev => ({
      ...prev,
      testimonials: [...prev.testimonials, { ...newTestimonial }],
    }));
    setNewTestimonial({ name: '', quote: '', condition: '' });
    toast.success('Testimonial added — save to publish');
  };

  const removeTestimonial = (index: number) => {
    setForm(prev => ({
      ...prev,
      testimonials: prev.testimonials.filter((_, i) => i !== index),
    }));
  };

  const applyGalleryTemplate = (template: GalleryTemplate) => {
    if (template.premium && !canUseAiEditing) return;
    setForm(prev => ({ ...prev, theme: template.theme, tone: template.tone,
      primaryColor: template.primaryColor, fontPairing: template.fontPairing,
      designStyle: template.designStyle, sectionVariants: template.sectionVariants,
      heroImageUrl: prev.heroImageUrl || template.demo.heroImageUrl,
      siteArchitecture: prev.siteArchitecture || buildWebsiteArchitecture(prev, settings?.user?.practiceProfile || {}, template.id === 'vantage' ? 'Admissions' : 'New Patients'),
    }));
    setTemplatePreview(null); setShowTemplates(false);
    setSelectedTemplateId(template.id); setBuilderMode('canvas'); setWorkspaceView('preview');
    toast.success('Template applied. Previewing your website now.');
  };

  // Service page CRUD
  const createServicePage = async () => {
    if (!newPageTitle.trim()) return;
    try {
      const res = await fetch('/api/service-pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newPageTitle.trim() }),
      });
      if (res.ok) {
        const page = await res.json();
        setServicePages(prev => [...prev, page]);
        setNewPageTitle('');
        setEditingPage(page);
        toast.success('Service page created');
      } else {
        const err = await res.json();
        toast.error(err.error || 'Failed to create');
      }
    } catch { toast.error('Failed to create page'); }
  };

  const updateServicePage = async (page: ServicePage) => {
    try {
      const res = await fetch('/api/service-pages', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(page),
      });
      if (res.ok) {
        const updated = await res.json();
        setServicePages(prev => prev.map(p => p.id === updated.id ? updated : p));
        setEditingPage(null);
        toast.success('Service page updated');
      } else toast.error('Failed to update');
    } catch { toast.error('Failed to update page'); }
  };

  const deleteServicePage = async (id: string) => {
    try {
      await fetch(`/api/service-pages?id=${id}`, { method: 'DELETE' });
      setServicePages(prev => prev.filter(p => p.id !== id));
      if (editingPage?.id === id) setEditingPage(null);
      toast.success('Service page deleted');
    } catch { toast.error('Failed to delete'); }
  };

  if (loading || planLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // First-run Guided Launch: shown until the provider has a built (heroTitle) or published site,
  // unless they choose to skip straight to the advanced editor.
  const needsGuidedLaunch = forceWizard || (!settings?.published && !settings?.heroTitle);
  if (needsGuidedLaunch && !wizardDismissed) {
    // Activation start screen (the cinematic sell) comes first; "Build my website"
    // opens the guided wizard, and "start blank" jumps to the advanced editor.
    if (!startBuilding) {
      return (
        <div className="space-y-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Website Builder</h1>
            <p className="text-muted-foreground mt-1 text-sm">Let&apos;s get your practice online</p>
          </div>
          <WebsiteStartScreen
            canUsePremium={canUseAiEditing}
            onBuild={(templateId?: string) => { setSelectedTemplateId(prev => templateId ?? prev); setStartBuilding(true); }}
            onStartBlank={() => { setForm(prev => ({ ...prev, siteArchitecture: prev.siteArchitecture || buildWebsiteArchitecture(prev, settings?.user?.practiceProfile || {}) })); setBuilderMode('advanced'); setWizardDismissed(true); }}
            afterHero={<PracticeAssetsHub mode="website" />}
          />
        </div>
      );
    }
    // The wizard renders as a full-page portal (its own header/steps/preview),
    // so no surrounding page chrome is needed here.
    return (
      <GuidedLaunchWizard
        initialTemplateId={selectedTemplateId}
        canUseAi={canUseAiEditing}
        onComplete={() => { fetchSettings(); setWizardDismissed(true); setForceWizard(false); }}
        onSkip={() => { setBuilderMode('advanced'); setWizardDismissed(true); setForceWizard(false); }}
        onExit={() => { setStartBuilding(false); }}
      />
    );
  }

  const launch = evaluateLaunchReadiness(form as any, settings);
  const isLive = !!settings?.published;
  // A site counts as "built" once it has a hero or has been published — only then
  // do we offer Rebuild (first-timers get the guided launch flow above instead).
  const siteBuilt = !!(settings?.heroTitle || settings?.published || form.heroTitle);
  // Publishing is never hard-blocked anymore: owners can go live with items
  // still open and finish them afterward (surfaced as a side reminder).
  const publishBlockers = [
    ...launch.blockingIssues,
    ...launch.required.filter(({ rule, done }) => !done && !launch.blockingIssues.some(issue => issue.section === rule.section)).map(({ rule }) => ({
      id: `required-${rule.id}`,
      section: rule.id === 'name' ? 'profile' : rule.section,
      message: rule.id === 'about' ? 'Add an About introduction of at least 80 characters.' : rule.id === 'hero' ? 'Add a headline of at least 8 characters.' : `${rule.label}: ${rule.why}`,
    })),
  ];
  const hasOutstanding = publishBlockers.length > 0;
  const fixPublishBlocker = (section: string) => {
    setShowPublishConfirm(false);
    scrollToSection(section);
  };
  return (
    <div className={showOverview ? 'space-y-4' : 'wb-focused-editor'}>
      <CoachTour tourId="website-publish" />
      <CoachTour tourId="website-details-drawer" />
      <AlertDialog open={deleteOpen} onOpenChange={open => { if (!deletingSite) { setDeleteOpen(open); if (!open) setDeleteConfirmText(''); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600"><Trash2 className="h-5 w-5" />Delete this website?</AlertDialogTitle>
            <AlertDialogDescription>
              This takes your current website offline and clears the editor. A full copy is archived first, so an admin can restore it later. To confirm, type <span className="font-semibold text-foreground">DELETE</span> below.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-1">
            <Label htmlFor="delete-confirm" className="sr-only">Type DELETE to confirm</Label>
            <Input id="delete-confirm" autoComplete="off" value={deleteConfirmText} onChange={e => setDeleteConfirmText(e.target.value)} placeholder="Type DELETE" disabled={deletingSite} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingSite}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={deleteConfirmText !== 'DELETE' || deletingSite}
              onClick={(e) => { e.preventDefault(); void deleteWebsite(); }}
            >
              {deletingSite ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1.5 h-4 w-4" />}Delete website
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <WebsiteVersions open={versionsOpen} onClose={() => setVersionsOpen(false)} settings={{ ...settings, ...form, servicePages }} onPrepare={prepareVersion} onRestored={async () => { if (!await fetchSettings()) throw new Error('The version was restored, but the editor could not reload. Refresh this page before editing.'); }} onClearHistory={historySize || futureSize ? clearHistory : undefined} />
      <AlertDialog open={!!conflict} onOpenChange={open => { if (!open) setConflict(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2"><AlertCircle className="w-4 h-4 text-amber-600" />This draft was changed somewhere else</AlertDialogTitle>
            <AlertDialogDescription>A newer version of your draft was saved from another tab or device. Load that version, or keep the edits you made here and overwrite it.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 sm:min-h-10" onClick={() => void reloadLatest()}>Reload latest</AlertDialogCancel>
            <AlertDialogAction className="min-h-11 sm:min-h-10" onClick={keepMine}>Keep mine</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <WebsiteSectionLibrary open={libraryOpen} onClose={() => setLibraryOpen(false)} form={form} onChange={patch => setForm(prev => ({ ...prev, ...patch }))} onSelect={id => { setSelectedSection(id); setWorkspaceView('edit'); setBuilderMode('canvas'); }} />
      <WebsiteAiReview suggestion={suggestion} onDismiss={() => setSuggestion(null)} onRetry={() => { const kind = suggestion?.kind; const instruction = suggestion?.instruction; setSuggestion(null); if (kind === 'sync') void syncFromProfile(); else if (instruction) void applyAiEdit(instruction); else void rewriteWithAi(); }} onApply={() => {
        if (!suggestion) return;
        const conflict = Object.keys(suggestion.changes).some(key => JSON.stringify((formRef.current as any)[key]) !== JSON.stringify(suggestion.before[key]));
        if (conflict) { toast.error('You edited this content while AI was writing. Keep your changes and request a new suggestion.'); return; }
        const stamp = suggestion.syncSignature;
        setForm(prev => ({ ...prev, ...suggestion.changes, ...(stamp ? { profileSyncSignature: stamp } : {}) }));
        setAppliedKeys(prev => ({ keys: Object.keys(suggestion.changes), n: prev.n + 1 }));
        // A profile sync clears the "update from my info" nudge once applied.
        if (stamp) setProfileSync(prev => ({ ...prev, changed: false }));
        setSuggestion(null);
      }} />
      <WebsiteHealthDialog open={healthOpen} onOpenChange={setHealthOpen} canUseAi={canUseAiEditing} onFix={() => { setHealthOpen(false); setWorkspaceView('edit'); setBuilderMode('canvas'); }} />
      <TemplatePreviewModal template={templatePreview} open={!!templatePreview} onOpenChange={open => { if (!open) setTemplatePreview(null); }} onSelect={applyGalleryTemplate} canUsePremium={canUseAiEditing} />
      <WebsiteRedesignWizard
        open={redesignOpen}
        onOpenChange={(o) => { setRedesignOpen(o); if (!o) setRebuildInitialStep(0); }}
        canUsePremium={canUseAiEditing}
        currentPrimaryColor={form.primaryColor}
        settings={{ ...settings, ...form, servicePages }}
        onApply={applyRedesign}
        initialStep={rebuildInitialStep}
        onEditContent={() => {
          setRedesignOpen(false);
          goArea('build');
          setPagePanelOpen(true);
          setRebuildContentMode(true);
          if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* "How would you like to edit?" chooser — minimal guide shown before entering the
          builder. Guided = Rebuild wizard (quick/easy); Custom = full builder. */}
      <AlertDialog open={editChoiceOpen} onOpenChange={setEditChoiceOpen}>
        <AlertDialogContent className="max-w-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl">How would you like to edit?</AlertDialogTitle>
            <AlertDialogDescription>Pick the path that suits you. Either way, your words, services, contact details and reviews stay safe — you can switch anytime.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-3 py-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => { setEditChoiceOpen(false); setRedesignOpen(true); }}
              className="group flex flex-col rounded-2xl border-2 border-[#23864f]/30 bg-[#23864f]/[0.03] p-4 text-left transition-all hover:border-[#23864f] hover:bg-[#23864f]/[0.06] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]"
              data-testid="wb-edit-choice-guided"
            >
              <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#23864f]/10 text-[#23864f]"><Zap className="h-5 w-5" /></span>
              <span className="flex items-center gap-2 text-sm font-semibold text-foreground">Guided rebuild <Badge className="border-[#23864f]/20 bg-[#23864f]/10 text-[10px] text-[#23864f] hover:bg-[#23864f]/10">Quick &amp; easy</Badge></span>
              <span className="mt-1 text-xs leading-relaxed text-muted-foreground">A few simple questions pick a fresh look for you. Best if you just want a great-looking site fast.</span>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#23864f]">Start the wizard <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></span>
            </button>
            <button
              type="button"
              onClick={() => { setEditChoiceOpen(false); if (sectionBuilderEnabled && settings?.id) window.location.href = `/website-builder/${settings.id}/stage`; else enterEditor('build'); }}
              className="group flex flex-col rounded-2xl border-2 border-border bg-background p-4 text-left transition-all hover:border-foreground/30 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-foreground/30"
              data-testid="wb-edit-choice-custom"
              data-agent-navigation={sectionBuilderEnabled && settings?.id ? `/website-builder/${settings.id}/stage` : undefined}
            >
              <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-foreground"><SlidersHorizontal className="h-5 w-5" /></span>
              <span className="flex items-center gap-2 text-sm font-semibold text-foreground">Custom editing</span>
              <span className="mt-1 text-xs leading-relaxed text-muted-foreground">Open the full website builder to edit every section, text, colour and layout yourself.</span>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground">Open the builder <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></span>
            </button>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* OVERVIEW LANDING — calm summary shown first for built sites. Status + major actions
          in the top header, essentials on the left and the live preview above the fold on the
          right. The full editing layout stays hidden until "Edit website". */}
      {showOverview && (
        <div className="space-y-5" data-testid="wb-overview">
          {/* TOP — status + the major actions (moved up here from the old bottom bar). */}
          <div className="rounded-2xl border bg-background p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-display text-2xl font-bold tracking-tight">{isLive ? 'Your website is live' : 'Your website draft'}</h1>
                  {isLive
                    ? (isDirty
                      ? <Badge className="gap-1 border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-100"><FileText className="h-3.5 w-3.5" />Draft saved</Badge>
                      : <Badge className="gap-1 border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50"><CheckCircle2 className="h-3.5 w-3.5" />Live &amp; up to date</Badge>)
                    : <Badge variant="secondary" className="gap-1">Draft</Badge>}
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">{isLive ? (isDirty ? 'Your site is live. Recent edits are saved as a draft — visitors still see the published version.' : 'Everything visitors see is up to date.') : 'Finish the essentials, then publish to go live.'}</p>
                {form.slug && (
                  <div className="mt-3 flex items-center gap-1.5">
                    <span className="inline-block rounded-md bg-muted px-2 py-1 font-mono text-xs text-foreground">/practice/{form.slug}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1.5 px-2 text-[#23864f] hover:bg-[#23864f]/10 hover:text-[#1c6d41]"
                      data-testid="wb-overview-open-preview"
                      title={isLive ? 'Open your live site in a new tab' : 'Open full-page preview in a new tab'}
                      onClick={() => window.open(isLive ? (liveLink.url || `/practice/${form.slug}`) : '/website-builder?view=preview', '_blank', 'noopener,noreferrer')}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      View site
                    </Button>
                  </div>
                )}
              </div>
              {/* Major actions — fit into the header's right side. */}
              <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
                <Button variant="outline" onClick={() => goArea('domain')} data-testid="wb-overview-domain"><Globe className="mr-2 h-4 w-4" />Domain</Button>
                <Button variant="outline" onClick={() => setEditChoiceOpen(true)} data-testid="wb-overview-edit"><Hammer className="mr-2 h-4 w-4" />Edit website</Button>
                {sectionBuilderEnabled && settings?.id && (
                  <Button variant="outline" asChild><Link href={`/website-builder/${settings.id}/stage`} data-testid="wb-stage-builder">Visual website builder</Link></Button>
                )}
                <Button
                  className="bg-[#23864f] text-white hover:bg-[#1c6d41] sm:px-6"
                  onClick={requestPublish}
                  disabled={publishing || saving || (isLive && !isDirty)}
                  data-testid="wb-overview-publish"
                  title={isLive && !isDirty ? 'Your live site is up to date — nothing to republish' : undefined}
                >
                  {publishing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Rocket className="mr-2 h-4 w-4" />}
                  {isLive ? (isDirty ? 'Publish changes' : 'Republish') : 'Publish'}
                </Button>
              </div>
            </div>
          </div>

          {/* Practice Information changed since this site was built → gentle, dismissible nudge. */}
          {profileSync.changed && (
            <div className="flex flex-col gap-3 rounded-2xl border border-[#23864f]/30 bg-[#23864f]/5 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-[#1c6d41]" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">Your Practice Information has changed</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{profileSync.summary ? `Now on file: ${profileSync.summary}. ` : ''}Refresh your website copy from it — you review every change before it is applied.</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setProfileSync(prev => ({ ...prev, changed: false }))}>Dismiss</Button>
                <Button size="sm" className="bg-[#23864f] text-white hover:bg-[#1c6d41]" onClick={() => void syncFromProfile()} disabled={syncing} data-testid="wb-nudge-sync">{syncing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Update from my info</Button>
              </div>
            </div>
          )}

          {/* MIDDLE — essentials (left) + live preview (right, above the fold) */}
          <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
            <div className="space-y-4">
              {/* Post-publish reminder: the site is live but a few items still need polishing. */}
              {isLive && hasOutstanding && !publishNudgeDismissed && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10" data-testid="wb-publish-nudge">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200"><AlertCircle className="h-4 w-4" /></span>
                      <div>
                        <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-100">Your site is live — {publishBlockers.length} to polish</h2>
                        <p className="text-xs text-amber-800/80 dark:text-amber-200/70">Finish these when you can. Visitors see your site now.</p>
                      </div>
                    </div>
                    <button type="button" aria-label="Dismiss reminder" onClick={() => setPublishNudgeDismissed(true)} className="shrink-0 rounded-md p-1 text-amber-700/70 hover:bg-amber-100 hover:text-amber-900 dark:text-amber-200/70 dark:hover:bg-amber-500/20"><X className="h-4 w-4" /></button>
                  </div>
                  <ul className="mt-3 space-y-1">
                    {publishBlockers.map(issue => (
                      <li key={issue.id}>
                        <button type="button" onClick={() => fixPublishBlocker(issue.section)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 dark:text-amber-100 dark:hover:bg-amber-500/20">
                        <span className="flex-1">{issue.message}</span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#1c6d41] dark:text-[#a7dfc1]">Fix <ArrowRight className="h-3 w-3" /></span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {/* Reminder that some fields were AI-drafted via "Generate for me" so the owner reviews them. */}
              {aiDraftFieldKeys.length > 0 && (
                <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100" data-testid="wb-ai-draft-note">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  <span>AI draft — review anytime. Some of your content was drafted for you to save time; open any section to edit it in your own words.</span>
                </div>
              )}
              <div className="rounded-2xl border bg-background p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Your essentials</h2>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${launch.requiredLeft ? 'text-[#1c6d41]' : 'text-emerald-700'}`}>
                    {launch.requiredLeft ? <AlertCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    {launch.requiredDone}/{launch.required.length} done
                  </span>
                </div>
                <ul className="mt-3 space-y-1">
                  {launch.items.filter(i => i.rule.required).map(i => (
                    <li key={i.rule.id}>
                      <button type="button" onClick={() => enterEditor('build')} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted">
                        {i.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <span className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40" />}
                        <span className={i.done ? 'text-muted-foreground' : 'font-medium'}>{i.rule.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {launch.safetyIssues.length > 0 && (
                  <button type="button" onClick={() => enterEditor('build')} className="mt-2 flex w-full items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-left text-xs font-medium text-amber-900 hover:bg-amber-100">
                    <AlertCircle className="h-3.5 w-3.5" />{launch.safetyIssues.length} {launch.safetyIssues.length === 1 ? 'check' : 'checks'} to review
                  </button>
                )}
              </div>
              <div className="rounded-2xl border bg-background p-4 shadow-sm">
                <h2 className="text-sm font-semibold">Quick actions</h2>
                <div className="mt-3 grid gap-2">
                  <Button variant="outline" className="justify-start" onClick={() => enterEditor('build')}><Hammer className="mr-2 h-4 w-4" />Edit content &amp; sections</Button>
                  <Button variant="outline" className="justify-start" onClick={() => enterEditor('design')}><Palette className="mr-2 h-4 w-4" />Design &amp; colours</Button>
                  <Button variant="outline" className="justify-start" onClick={() => void syncFromProfile()} disabled={syncing} data-testid="wb-sync-from-profile" title="Pull your latest Practice Information into this draft. You review every change before it is applied.">{syncing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}Update from my info</Button>
                  <Button variant="outline" className="justify-start" onClick={() => setRedesignOpen(true)}><RefreshCw className="mr-2 h-4 w-4" />Rebuild website</Button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Live preview</p>
                {!isMobileScreen && (
                  <div className="flex items-center gap-1 rounded-lg bg-muted p-0.5">
                    <Button aria-label="Desktop preview" variant={previewMode === 'desktop' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => setPreviewMode('desktop')}><Monitor className="h-3.5 w-3.5" /></Button>
                    <Button aria-label="Mobile preview" variant={previewMode === 'mobile' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => setPreviewMode('mobile')}><Smartphone className="h-3.5 w-3.5" /></Button>
                  </div>
                )}
              </div>
              <div className="overflow-hidden rounded-2xl border shadow-sm">
                <WebsiteDraftPreview settings={{ ...settings, ...form, servicePages }} mobile={viewMode === 'mobile'} />
              </div>
            </div>
          </div>
        </div>
      )}

      {!showOverview && editorStatusOpen && !['results', 'domain'].includes(workspaceView) && <div ref={reviewRef} className="wb-review-panel scroll-mt-4"><WebsiteLaunchReview
        canUseAi={canUseAiEditing}
        form={form as any}
        settings={settings}
        published={!!settings?.published}
        isDirty={isDirty}
        saving={saving}
        publishing={publishing}
        rewriting={rewriting}
        onPublish={requestPublish}
        onSave={saveSettings}
        onRewrite={rewriteWithAi}
        onScrollTo={scrollToSection}
        onToggleTemplates={() => setShowTemplates(!showTemplates)}
        onStartOver={startOver}
        hideHeader
        publishedSnapshot={publishedSnapshot}
        onRevertField={key => setForm(prev => ({ ...prev, [key]: publishedSnapshot?.[key] ?? (Array.isArray((prev as any)[key]) ? [] : typeof (prev as any)[key] === 'object' && (prev as any)[key] !== null ? {} : '') }))}
        bannerExtra={<WebsiteBannerLinks compact />}
        brandKit={<PracticeAssetsHub mode="website" embedded />}
      /></div>}

      {!showOverview && editorStatusOpen && showNextSteps && settings?.published && (
        <WebsiteNextSteps onDismiss={() => setShowNextSteps(false)} />
      )}

      <AlertDialog open={showPublishConfirm} onOpenChange={open => { if (!publishing) setShowPublishConfirm(open); }}>
        <AlertDialogContent className="max-h-[85dvh] overflow-y-auto" data-testid="wb-publish-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Rocket className="w-4 h-4 text-primary" />
              {settings?.published ? (isDirty ? 'Publish your changes?' : 'Republish your website?') : 'Publish your website?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {hasOutstanding
                ? `You can publish now — ${publishBlockers.length === 1 ? 'there is 1 item' : `there are ${publishBlockers.length} items`} still to finish. Your site goes live and we'll keep a reminder in the sidebar so you can polish the rest anytime.`
                : settings?.published
                ? (isDirty
                    ? 'Your latest edits will replace what visitors currently see. The live site updates immediately.'
                    : 'Your website is already live and up to date. Republishing will refresh the live version with the current content.')
                : 'Your website will become publicly accessible at your practice link. You can take it offline or update it anytime.'}
              {liveLink.url ? (
                <span className="mt-2 flex items-center gap-1.5 rounded-md bg-muted px-2 py-1.5">
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">{liveLink.url.replace(/^https?:\/\//, '')}</span>
                  <button type="button" onClick={(e) => { e.stopPropagation(); void copyText(liveLink.url).then((ok) => ok && toast.success('Link copied')); }} className="inline-flex shrink-0 items-center gap-1 rounded bg-background px-1.5 py-0.5 text-[11px] font-semibold text-[#23864f] ring-1 ring-[#23864f]/20 hover:bg-[#23864f]/5 transition"><Copy className="h-3 w-3" />Copy</button>
                </span>
              ) : form.slug ? (
                <span className="mt-2 block rounded-md bg-muted px-2 py-1 text-xs font-mono text-foreground">/practice/{form.slug}</span>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {hasOutstanding && <WebsitePublishGenerate blockers={publishBlockers} onApply={applyGeneratedFix} onFix={fixPublishBlocker} />}
          {publishError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{publishError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={publishing}>{hasOutstanding ? 'Keep editing' : 'Cancel'}</AlertDialogCancel>
            <AlertDialogAction data-coach="wb-publish-confirm" disabled={publishing || saving} onClick={async event => {
              event.preventDefault();
              // Open the tab synchronously inside the click so popup blockers allow it,
              // then point it at the live website once publishing succeeds. The builder
              // tab itself never navigates away.
              const liveTab = typeof window !== 'undefined' ? window.open('about:blank', '_blank') : null;
              if (liveTab) { try { liveTab.opener = null; liveTab.document.title = 'Opening your website…'; } catch { /* cross-origin guard */ } }
              if (await publishSite()) {
                setShowPublishConfirm(false);
                const dest = lastPublishedUrl.current || (form.slug ? `${window.location.origin}/practice/${form.slug}` : '');
                if (dest) {
                  if (liveTab && !liveTab.closed) liveTab.location.href = dest;
                  else window.open(dest, '_blank', 'noopener,noreferrer');
                } else if (liveTab && !liveTab.closed) liveTab.close();
              } else if (liveTab && !liveTab.closed) liveTab.close();
            }} className="gap-1.5">
              {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
              {publishing ? 'Publishing...' : hasOutstanding ? 'Publish anyway' : settings?.published ? (isDirty ? 'Publish changes' : 'Republish') : 'Publish now'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* D1: first-publish celebration + share moment */}
      <ShareMoment
        open={showShareMoment}
        onOpenChange={setShowShareMoment}
        headline="Your website is live! 🎉"
        subline="Share it with patients, referrers, and your network — every link is a new front door to your practice."
        shareUrl={liveLink.url}
        showLink
        linkPending={liveLink.pending}
        messages={{
          facebook: 'My psychiatric practice website is now live. Take a look:',
          linkedin: 'Excited to share the new website for my psychiatric practice:',
          twitter: 'My psychiatric practice website is now live 🎉',
        }}
        shareType="site_launch"
      />

      {planError && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border bg-background p-3 text-sm"><span>We could not refresh your plan access. Your draft is unchanged.</span><Button size="sm" variant="outline" onClick={() => void refreshPlan()}>Retry access check</Button></div>}
      {!showOverview && !rebuildContentMode && <div className="wb-editor-toolbar relative z-30 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border border-border/70 bg-background/80 px-3 py-2.5 shadow-sm backdrop-blur-md supports-[backdrop-filter]:bg-background/70 sm:px-4">
        {/* LEFT — wizard-style header: back to My Website, then the current context. */}
        <div className="flex min-w-0 items-center gap-2.5">
          <Button size="sm" variant="ghost" className="min-h-9 shrink-0 gap-1.5 rounded-lg px-2.5 font-medium text-muted-foreground hover:text-foreground" onClick={goOverview}><ArrowLeft className="h-4 w-4" />My Website</Button>
          <span className="hidden h-6 w-px shrink-0 bg-border sm:inline-block" />
          <span className="hidden min-w-0 items-center gap-2.5 md:flex">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#23864f]/10 text-[#23864f]"><Hammer className="h-4 w-4" /></span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-sm font-semibold text-foreground">Edit your website</span>
              {form.slug && <span className="hidden truncate font-mono text-[11px] text-muted-foreground lg:inline">/practice/{form.slug}</span>}
            </span>
          </span>
        </div>
        {/* RIGHT — status + editing tools. */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <p role="status" aria-live="polite" className="hidden min-w-0 max-w-[160px] truncate text-xs text-muted-foreground xl:block">{saveState === 'saving' ? <span className="inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />Saving draft...</span> : saveState === 'error' ? <span className="text-red-600">{conflict ? 'Not saved — changed elsewhere.' : 'Could not save.'}</span> : saveState === 'unsaved' ? 'Unsaved changes' : <>{lastSavedAt ? `Saved · ${savedAgo(lastSavedAt)}` : 'Draft saved'}</>}</p>
          <span className="hidden h-6 w-px shrink-0 bg-border xl:inline-block" />
          {saveState === 'error' && <Button size="sm" variant="outline" className="min-h-9 rounded-lg border-red-300 text-red-700 hover:bg-red-50" onClick={() => { if (conflict) return; lastSaved.current = ''; void saveSettings(); }}>Retry save</Button>}
          {['design', 'preview', 'results', 'domain'].includes(area) && <Button size="sm" variant="ghost" className="min-h-11 rounded-lg sm:min-h-9" onClick={goBack}><ArrowLeft className="mr-1.5 h-4 w-4" />Back</Button>}
          <Button size="sm" variant="outline" className="min-h-11 rounded-lg sm:min-h-9" onClick={() => setPaletteOpen(true)} aria-label="Jump to" aria-keyshortcuts="Meta+/ Control+/"><Search className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Jump to…</span><kbd className="ml-2 hidden rounded border bg-muted px-1 text-[10px] text-muted-foreground sm:inline">{PALETTE_SHORTCUT_LABEL}</kbd></Button>
          <div className="flex items-center gap-0.5 rounded-lg bg-muted p-0.5">
            <Button aria-label="Undo last change" title="Undo (⌘Z)" variant="ghost" size="icon" className="h-9 w-9 rounded-md sm:h-8 sm:w-8" onClick={undo} disabled={!historySize || saving || publishing}><Undo2 className="h-4 w-4" /></Button>
            <Button aria-label="Redo" title="Redo (⇧⌘Z)" variant="ghost" size="icon" className="h-9 w-9 rounded-md sm:h-8 sm:w-8" onClick={redo} disabled={!futureSize || saving || publishing}><Redo2 className="h-4 w-4" /></Button>
          </div>
          {!canUseAiEditing && <Button size="sm" variant="outline" className="min-h-11 rounded-lg sm:min-h-9" asChild><Link href="/settings?tab=subscription">Explore Expanded</Link></Button>}
          <Button size="sm" className="min-h-11 rounded-lg bg-[#23864f] text-white hover:bg-[#1c6d41] sm:min-h-9" onClick={requestPublish} disabled={publishing || saving} data-testid="wb-editor-publish">{publishing ? <Loader2 className="h-4 w-4 animate-spin sm:mr-1.5" /> : <Rocket className="h-4 w-4 sm:mr-1.5" />}<span className="hidden sm:inline">{isLive ? (isDirty ? 'Publish changes' : 'Republish') : 'Publish'}</span></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="outline" className="h-11 w-11 rounded-lg sm:h-9 sm:w-9" aria-label="More options"><MoreHorizontal className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem className="gap-2" onClick={() => void saveSettings()} disabled={saving}><Save className="h-4 w-4" />Save draft now</DropdownMenuItem>
              <DropdownMenuItem className="gap-2" onClick={() => setShowTemplates(!showTemplates)}><LayoutTemplate className="h-4 w-4" />Change template</DropdownMenuItem>
              {canUseAiEditing && <DropdownMenuItem className="gap-2" onClick={() => void rewriteWithAi()} disabled={rewriting}><Sparkles className="h-4 w-4" />Rewrite all copy with AI</DropdownMenuItem>}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2" onClick={() => setEditorStatusOpen(true)}><Rocket className="h-4 w-4" />Review checks</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-muted-foreground" onClick={startOver}><RotateCcw className="h-4 w-4" />Start over from the wizard</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-red-600 focus:text-red-600" onClick={() => { setDeleteConfirmText(''); setDeleteOpen(true); }}><Trash2 className="h-4 w-4" />Delete this website</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>}
      {/* Publish stays one tap away once the publish bar scrolls out of view (fixed: page wrappers clip overflow, so sticky can't pin). */}
      {!showOverview && !reviewInView && !rebuildContentMode && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-20" data-testid="wb-floating-publish">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border bg-background/95 p-1.5 shadow-lg backdrop-blur sm:pl-4">
            <span role="status" className="hidden text-xs text-muted-foreground sm:inline">{saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Not saved' : saveState === 'unsaved' ? 'Unsaved changes' : 'Draft saved'}</span>
            <Button size="sm" className="min-h-10 rounded-full bg-[#23864f] text-white hover:bg-[#1c6d41]" onClick={requestPublish} disabled={publishing || saving} data-testid="wb-toolbar-publish">
              {publishing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Rocket className="mr-1.5 h-4 w-4" />}{isLive ? (isDirty ? 'Publish changes' : 'Republish') : 'Publish'}
              {hasOutstanding && <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/25 px-1.5 text-[11px] font-semibold" title={`${publishBlockers.length} item${publishBlockers.length > 1 ? 's' : ''} still to finish`}>{publishBlockers.length}</span>}
            </Button>
          </div>
        </div>
      )}
      <WebsiteCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        plan={websitePlan}
        canUseAi={canUseAiEditing}
        sections={form.enabledSections.map(id => ({ id, label: ALL_SECTIONS.find(s => s.id === id)?.label || id }))}
        onNavigate={handleAgentNavigate}
        places={[
          { id: 'build', label: 'Build', hint: 'Edit your page on the canvas', run: () => goArea('build') },
          { id: 'design', label: 'Design', hint: 'Colours, fonts, templates, voice', run: () => goArea('design') },
          { id: 'pages', label: 'Pages & Reviews', hint: 'Service pages and testimonials', run: () => goArea('pages') },
          { id: 'settings', label: 'Settings', hint: 'Address, booking, search, mobile', run: () => goArea('settings') },
          { id: 'preview', label: 'Preview', hint: 'See the draft as visitors will', run: () => goArea('preview') },
          { id: 'results', label: 'Results', hint: 'Visits, bookings, health', run: () => goArea('results') },
          { id: 'domain', label: 'Domain', hint: 'Connect your own web address', run: () => goArea('domain') },
          { id: 'health', label: 'Health check', hint: 'Score and fixes for your page', run: () => setHealthOpen(true) },
          { id: 'versions', label: 'Saved versions', hint: 'Restore an earlier draft', run: () => setVersionsOpen(true) },
          { id: 'layouts', label: 'Section layouts', hint: 'Add or restyle a section', run: () => setLibraryOpen(true) },
          { id: 'templates', label: 'Templates', hint: 'Start from a different look', run: () => { goArea('design'); setShowTemplates(true); } },
          { id: 'rebuild', label: 'Rebuild website', hint: 'New design, keep your info', run: () => setRedesignOpen(true) },
          { id: 'publish', label: 'Publish', hint: 'Put your latest draft live', run: requestPublish },
        ]}
      />

      {!showOverview && (<div className="wb-editor-workspace">
      {!rebuildContentMode && (<nav aria-label="Website builder areas" className="mb-4 flex items-center gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-background p-1.5 shadow-sm">
        {([
          { id: 'build', label: 'Build', Icon: Hammer },
          { id: 'design', label: 'Design', Icon: Palette },
          { id: 'pages', label: 'Pages & Reviews', Icon: BookOpen },
          { id: 'settings', label: 'Settings', Icon: Settings },
          { id: 'domain', label: 'Domain', Icon: Globe },
        ] as { id: BuilderArea; label: string; Icon: typeof Palette }[]).map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-current={area === id ? 'page' : undefined} onClick={() => goArea(id)} className={`flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors sm:min-h-10 sm:px-4 sm:text-sm ${area === id ? 'bg-[#23864f] text-white shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
            <Icon className="h-4 w-4 shrink-0" /><span>{label}</span>
          </button>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-current={['preview', 'results'].includes(area) ? 'page' : undefined} className={`flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors sm:ml-auto sm:min-h-10 sm:px-4 sm:text-sm ${['preview', 'results'].includes(area) ? 'bg-[#23864f] text-white shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
              <Globe className="h-4 w-4 shrink-0" /><span>Site</span><ChevronDown className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="bottom" className="w-56">
            <DropdownMenuItem className="min-h-10" onClick={() => goArea('preview')}><Eye className="mr-2 h-4 w-4" />Preview draft</DropdownMenuItem>
            <DropdownMenuItem className="min-h-10" onClick={() => goArea('results')}>Results</DropdownMenuItem>
            <DropdownMenuItem className="min-h-10" onClick={() => goArea('domain')}><Link2 className="mr-2 h-4 w-4" />Domain</DropdownMenuItem>
            <DropdownMenuItem className="min-h-10" onClick={() => setHealthOpen(true)}><HeartPulse className="mr-2 h-4 w-4" />Health check</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="min-h-10" onClick={() => setVersionsOpen(true)} disabled={publishing}>Saved versions</DropdownMenuItem>
            <DropdownMenuItem className="min-h-10" asChild><Link href="/website-builder/premium"><Sparkles className="mr-2 h-4 w-4" />Premium site (beta)</Link></DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>)}
      <div className={`wb-workspace-content min-w-0 space-y-4 ${['edit', 'preview'].includes(workspaceView) ? 'wb-workspace-canvas' : ''}`}>

      {workspaceView === 'style' && (
        <div className="space-y-5">
          {/* Page header — tells the member what this tab is for. */}
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight">Design</h2>
            <p className="mt-1 text-sm text-muted-foreground">Set the look and feel of your site. Your words, content and template stay in place.</p>
          </div>

          {/* 1 — Brand kit: the foundation every design draws from. */}
          <section className="rounded-xl border bg-background p-5">
            <PracticeAssetsHub mode="website" embedded />
          </section>

          {/* 2 — Choose a look + fine-tune. Features 8 templates inline; the rest open in the bottom drawer. */}
          <WebsiteStylePanel
            form={form}
            onChange={patch => setForm(prev => ({ ...prev, ...patch }))}
            featuredTemplates={GALLERY_TEMPLATES.slice(0, 8)}
            onApplyTemplate={applyGalleryTemplate}
            onPreviewTemplate={setTemplatePreview}
            onBrowseAll={() => setShowTemplates(true)}
            canUseAi={canUseAiEditing}
          />

          {/* 3 — Writing voice. */}
          {canUseAiEditing && <WebsiteVoicePanel onRewrite={() => { setWorkspaceView('edit'); setBuilderMode('canvas'); }} />}

          {/* 4 — More ways to design: organized tiles instead of a flat button row. */}
          <section className="rounded-xl border bg-background p-5 space-y-4">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#23864f]/10" aria-hidden>
                <SlidersHorizontal className="h-4 w-4" style={{ color: '#23864f' }} />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#14362a]">More ways to design</h3>
                <p className="text-xs text-muted-foreground">Switch templates, swap section layouts, or start a guided rebuild.</p>
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {siteBuilt && (
                <button type="button" onClick={() => setRedesignOpen(true)}
                  className="flex items-start gap-3 rounded-xl border bg-background p-3.5 text-left transition hover:border-[#23864f]/40 hover:bg-[#23864f]/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]">
                  <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" />
                  <span className="min-w-0"><span className="block text-sm font-semibold text-[#14362a]">Guided rebuild</span><span className="block text-xs text-muted-foreground">Try a whole new look — your content stays</span></span>
                </button>
              )}
              <button type="button" onClick={() => setShowTemplates(true)}
                className="flex items-start gap-3 rounded-xl border bg-background p-3.5 text-left transition hover:border-[#23864f]/40 hover:bg-[#23864f]/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]">
                <LayoutTemplate className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" />
                <span className="min-w-0"><span className="block text-sm font-semibold text-[#14362a]">Browse templates</span><span className="block text-xs text-muted-foreground">Pick a different full-site design</span></span>
              </button>
              <button type="button" onClick={() => setLibraryOpen(true)}
                className="flex items-start gap-3 rounded-xl border bg-background p-3.5 text-left transition hover:border-[#23864f]/40 hover:bg-[#23864f]/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]">
                <Columns2 className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" />
                <span className="min-w-0"><span className="block text-sm font-semibold text-[#14362a]">Section layouts</span><span className="block text-xs text-muted-foreground">Change how individual sections look</span></span>
              </button>
              <button type="button" onClick={() => goArea('settings', 'design')}
                className="flex items-start gap-3 rounded-xl border bg-background p-3.5 text-left transition hover:border-[#23864f]/40 hover:bg-[#23864f]/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]">
                <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" />
                <span className="min-w-0"><span className="block text-sm font-semibold text-[#14362a]">More design options</span><span className="block text-xs text-muted-foreground">Advanced spacing, SEO &amp; page settings</span></span>
              </button>
            </div>
          </section>

          {/* Primary action — review the result. */}
          <div className="flex justify-end">
            <Button className="bg-[#23864f] text-white hover:bg-[#1c6d41] sm:px-6" onClick={() => { setWorkspaceView('preview'); setBuilderMode('canvas'); }}><Eye className="mr-2 h-4 w-4" />Preview my changes</Button>
          </div>
        </div>
      )}
      {workspaceView === 'results' && <><WebsiteResults published={!!settings?.published} /><WebsiteHealthPanel published={!!settings?.published} /></>}
      {workspaceView === 'domain' && <CustomDomainPanel plan={websitePlan} slug={settings?.slug || ''} published={!!settings?.published} domainStartSite={domainStartSite} onBack={goOverview} />}

      {/* Template Gallery — bottom drawer so the page stays put and the full list scrolls inside it */}
      <Sheet open={showTemplates} onOpenChange={setShowTemplates}>
        <SheetContent side="bottom" className="flex max-h-[88vh] flex-col gap-0 p-0 sm:max-h-[85vh]">
          <SheetHeader className="space-y-1 border-b px-4 py-3 text-left sm:px-6">
            <SheetTitle className="flex items-center gap-2 text-base"><LayoutTemplate className="h-4 w-4 text-[#23864f]" /> Choose a template</SheetTitle>
            <SheetDescription className="text-xs">Changes your palette, tone, and section layout. Copy you already have stays; empty sections get specialty starter text you can edit.</SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {GALLERY_TEMPLATES.map(t => (
                <div
                  key={t.id}
                  className="text-left p-3 rounded-xl border-2 border-transparent hover:border-primary/30 bg-muted/40 hover:bg-muted/70 transition-all group"
                >
                  <div className="mb-3 h-36 overflow-hidden rounded-lg bg-muted"><TemplatePreviewFrame template={t} mode="thumb" className="h-full" /></div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="h-8 w-8 rounded-lg" style={{ backgroundColor: t.primaryColor }} />
                    <span className="text-sm font-semibold group-hover:text-primary transition-colors">{t.name}</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{t.tagline}</p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <Badge variant="secondary" className="text-[9px] h-4">{t.premium ? 'Expanded · Premium' : 'Essential'}</Badge>
                    <Badge variant="outline" className="text-[9px] h-4">{t.theme}</Badge>
                  </div>
                  <Button className="mt-3 w-full" size="sm" onClick={() => (t.premium && !canUseAiEditing) ? setTemplatePreview(t) : applyGalleryTemplate(t)}>Choose this template</Button>
                  <Button className="mt-2 w-full" variant="ghost" size="sm" onClick={() => setTemplatePreview(t)}>Preview {t.name}</Button>
                </div>
              ))}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Editor + Preview Layout */}
      {/* ON-PAGE CANVAS (Edit on Page) */}
      {['edit', 'preview'].includes(workspaceView) && (
        <div className="wb-build-view space-y-2">
          {/* Guided Rebuild top nav — replaces the builder chrome while editing content so the look matches the wizard.
              The 1‑2‑3 step pills navigate: Content (here), Style and Design reopen the wizard at that step.
              No save/publish controls here — saving completes at the final Publish step. */}
          {rebuildContentMode && workspaceView === 'edit' && (
            <div className="-mt-1 mb-2 flex items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2.5 shadow-sm">
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label="Exit Guided Rebuild" onClick={() => setRebuildContentMode(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"><X className="h-4 w-4" /></button>
                <span className="flex items-center gap-2 text-sm font-semibold text-[#14362a]">
                  <RefreshCw className="h-4 w-4" style={{ color: '#23864f' }} /> Guided Rebuild
                </span>
              </div>
              <div className="flex items-center">
                {['Content', 'Style', 'Design'].map((label, i) => {
                  const active = i === 0;
                  return (
                    <span key={label} className="flex items-center">
                      <button type="button" disabled={active}
                        onClick={() => { if (active) return; setRebuildContentMode(false); setRebuildInitialStep(i); setRedesignOpen(true); }}
                        className={`flex items-center gap-1.5 rounded-full px-2 py-1 transition ${active ? 'cursor-default' : 'cursor-pointer hover:bg-muted'}`}
                        title={active ? undefined : `Go to ${label}`}>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold"
                          style={{ backgroundColor: active ? '#23864f' : 'rgba(0,0,0,0.06)', color: active ? '#fff' : '#6b7280' }}>{i + 1}</span>
                        <span className={`hidden text-xs font-semibold sm:inline ${active ? 'text-[#14362a]' : 'text-muted-foreground'}`}>{label}</span>
                      </button>
                      {i < 2 && <span className="mx-0.5 h-px w-3 bg-muted sm:w-4" />}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MousePointerClick className="w-3.5 h-3.5" /> {workspaceView === 'preview' ? 'Draft preview. Not published yet.' : 'Select a section or click text to edit.'}
            </div>
            {isMobileScreen ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground" data-testid="wb-mobile-only-view"><Smartphone className="h-3.5 w-3.5" />Mobile view</span>
            ) : (
            <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5">
              <Button aria-label="Desktop preview" variant={previewMode === 'desktop' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => setPreviewMode('desktop')}>
                <Monitor className="w-3.5 h-3.5" />
              </Button>
              <Button aria-label="Mobile preview" variant={previewMode === 'mobile' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => setPreviewMode('mobile')}>
                <Smartphone className="w-3.5 h-3.5" />
              </Button>
              <Button aria-label="Split preview: desktop and mobile" title="Desktop + mobile side by side" variant={previewMode === 'split' ? 'secondary' : 'ghost'} size="icon" className="hidden h-7 w-7 lg:inline-flex" onClick={() => setPreviewMode('split')}>
                <Columns2 className="w-3.5 h-3.5" />
              </Button>
            </div>
            )}
          </div>
          <div className={`wb-canvas-grid ${workspaceView === 'edit' ? 'grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]' : ''}`}>
          {workspaceView === 'edit' && <aside className="wb-page-sidebar self-start rounded-xl border bg-background xl:p-4" data-testid="wb-page-panel">
            {/* Below xl the panel folds into one row so the canvas comes first on tablets and phones. */}
            <button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left xl:hidden" aria-expanded={pagePanelOpen} aria-controls="wb-page-panel-body" onClick={() => setPagePanelOpen(open => !open)}>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">Your page · {form.enabledSections.length} sections</span>
                <span className="block truncate text-xs text-muted-foreground">{selectedSection ? `Editing ${ALL_SECTIONS.find(section => section.id === selectedSection)?.label || selectedSection} · reorder, hide or add sections` : 'Reorder, hide or add sections'}</span>
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${pagePanelOpen ? 'rotate-180' : ''}`} />
            </button>
            <div id="wb-page-panel-body" className={`${pagePanelOpen ? 'block' : 'hidden'} border-t p-4 xl:block xl:border-0 xl:p-0`}>
            <div className="mb-3 flex items-center justify-end gap-2 xl:justify-between"><h2 className="hidden text-sm font-semibold xl:block">Your page</h2><Button variant="outline" size="sm" onClick={() => setLibraryOpen(true)}>Layouts</Button></div>
            <WebsiteSortableSections ids={form.enabledSections} labelFor={id => ALL_SECTIONS.find(section => section.id === id)?.label || id} selected={selectedSection} onSelect={id => { setSelectedSection(id); document.getElementById(`site-section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: window.innerWidth >= 1280 ? 'center' : 'start' }); }} onReorder={next => setForm(prev => ({ ...prev, enabledSections: next }))} className="mb-1" />
            {(() => {
              const remaining = ALL_SECTIONS.filter(section => !form.enabledSections.includes(section.id));
              const addSection = (id: string, label: string) => {
                toggleSection(id);
                setSelectedSection(id);
                scheduleAutosave();
                toast.success(`Added the ${label} section`, { description: 'Click any text in it to edit, or use Layouts to change its style.' });
                setTimeout(() => document.getElementById(`site-section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
              };
              if (!remaining.length) {
                return <Button variant="outline" size="sm" className="mb-4 min-h-10 w-full justify-start border-dashed text-xs text-muted-foreground" data-testid="wb-add-section" onClick={() => { toast.info('All available sections are already on your page.', { description: 'Use Layouts to restyle a section, or hide one to swap it out.' }); setLibraryOpen(true); }}><Plus className="mr-1.5 h-3.5 w-3.5" />All sections added</Button>;
              }
              return <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="mb-4 min-h-10 w-full justify-between border-dashed text-xs" data-testid="wb-add-section"><span className="flex items-center"><Plus className="mr-1.5 h-3.5 w-3.5" />Add a section</span><ChevronDown className="h-3.5 w-3.5 opacity-60" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-56">
                  <p className="px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Choose a section to add</p>
                  {remaining.map(section => { const Icon = section.icon; return (
                    <DropdownMenuItem key={section.id} className="min-h-10 gap-2" onClick={() => addSection(section.id, section.label)}>
                      <Icon className="h-4 w-4 text-[#23864f]" />{section.label}
                    </DropdownMenuItem>
                  ); })}
                </DropdownMenuContent>
              </DropdownMenu>;
            })()}
            <WebsiteSectionPanel selected={selectedSection} form={form} onChange={patch => setForm(prev => ({ ...prev, ...patch }))} onUp={() => moveSectionUp(selectedSection)} onDown={() => moveSectionDown(selectedSection)} onHide={() => toggleSection(selectedSection)} canAi={canUseAiEditing && !rewriting && !rebuildContentMode} onAi={instruction => { void applyAiEdit(instruction); }} onAdvanced={() => { setBuilderMode('advanced'); setActiveEditorTab(selectedSection === 'testimonials' ? 'testimonials' : 'content'); }} />
            </div>
          </aside>}
          <div className={`wb-canvas-column min-w-0 ${viewMode === 'split' ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-4' : ''}`}>
          {workspaceView === 'preview' ? <WebsiteDraftPreview settings={{ ...settings, ...form, servicePages }} mobile={viewMode === 'mobile'} pageSlug={previewPageSlug} /> : <WebsiteEditableCanvas
            canUseAi={canUseAiEditing}
            canEmbedBooking={canEmbedBooking}
            onPreviewPage={slug => { setPreviewPageSlug(slug); goArea('preview'); }}
            onSelectSection={setSelectedSection}
            form={form as any}
            setForm={setForm as any}
            settings={settings}
            allSections={ALL_SECTIONS as any}
            previewMode={canvasMode}
            onAutosave={scheduleAutosave}
            moveSectionUp={moveSectionUp}
            moveSectionDown={moveSectionDown}
            toggleSection={toggleSection}
            applyAiEdit={applyAiEdit}
            requestScopedEdit={requestScopedEdit}
            onReviewSuggestion={openReview}
            onUndo={undo}
            onRedo={redo}
            canUndo={historySize > 0}
            canRedo={futureSize > 0}
            appliedKeys={appliedKeys}
            onNavigate={handleAgentNavigate}
            onPublish={handleAgentPublish}
            servicePages={servicePages.map((p) => ({ id: p.id, title: p.title }))}
            onPagesChanged={() => { void fetchSettings(); }}
          />}
          {viewMode === 'split' && <div className="wb-split-preview hidden lg:flex lg:flex-col"><p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Mobile · live view of your edits</p><WebsiteDraftPreview settings={{ ...settings, ...form, servicePages }} mobile /></div>}
          </div></div>
          {/* Guided Rebuild bottom nav — Back / Next to keep the wizard flow consistent while editing content. */}
          {rebuildContentMode && workspaceView === 'edit' && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 shadow-sm">
              <Button variant="ghost" className="gap-1.5 text-muted-foreground" onClick={() => { setRebuildContentMode(false); setRebuildInitialStep(0); setRedesignOpen(true); }}><ArrowLeft className="h-4 w-4" /> Back</Button>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground" title="All changes are auto-saved. Nothing goes live until you publish at the end of the flow.">
                <Info className="h-3.5 w-3.5" /> Changes auto-save &amp; publish at the end
              </span>
              <Button className="gap-1.5" style={{ backgroundColor: '#23864f' }} onClick={() => { setRebuildContentMode(false); setRebuildInitialStep(1); setRedesignOpen(true); }}>Next <ArrowRight className="h-4 w-4" /></Button>
            </div>
          )}
        </div>
      )}

      {/* DETAILS DRAWER (former advanced editor) — opens over the canvas so the user keeps their place */}
      {/* Non-modal + no backdrop: the Site Assistant and Help bubble stay clickable while this is open. */}
      <Sheet modal={false} open={builderMode === 'advanced' && workspaceView === 'edit'} onOpenChange={open => { if (!open) setBuilderMode('canvas'); }}>
        <SheetContent
          side="right"
          hideOverlay
          className="flex w-full flex-col gap-0 p-0 shadow-2xl sm:max-w-2xl"
          onInteractOutside={e => { if ((e.target as Element | null)?.closest?.('[data-coach-tour-root],[data-floating-widget],[data-concierge-widget]')) e.preventDefault(); }}
          onEscapeKeyDown={e => { if ((document.activeElement as Element | null)?.closest?.('[data-floating-widget],[data-concierge-widget]')) e.preventDefault(); }}
        >
        <SheetHeader className="border-b px-5 py-4 pr-12 text-left">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1.5">
              <SheetTitle className="text-base">{area === 'pages' ? 'Pages & Reviews' : 'Settings & details'}</SheetTitle>
              <SheetDescription>Changes here show on the canvas behind this panel. Close to go back to editing.</SheetDescription>
            </div>
            {area !== 'pages' && <GuideMeButton tourId="website-details-drawer" label="Guide me: this panel" className="shrink-0" />}
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <Tabs value={activeEditorTab} onValueChange={setActiveEditorTab}>
            <TabsList className={`w-full grid ${area === 'pages' ? 'grid-cols-3' : 'grid-cols-5'}`} data-coach="wb-details-tabs">
              {area === 'pages' ? (
                <>
                  <TabsTrigger value="pages" className="text-xs gap-1" data-coach="wb-tab-pages"><BookOpen className="w-3.5 h-3.5 hidden sm:block" /> Pages</TabsTrigger>
                  <TabsTrigger value="testimonials" className="text-xs gap-1" data-coach="wb-tab-testimonials"><Star className="w-3.5 h-3.5 hidden sm:block" /> Reviews</TabsTrigger>
                  <TabsTrigger value="settings" className="text-xs gap-1" data-coach="wb-tab-settings"><Settings className="w-3.5 h-3.5 hidden sm:block" /> Settings</TabsTrigger>
                </>
              ) : (
                <>
                  <TabsTrigger value="content" className="text-xs gap-1" data-coach="wb-tab-content"><FileText className="w-3.5 h-3.5 hidden sm:block" /> Content</TabsTrigger>
                  <TabsTrigger value="testimonials" className="text-xs gap-1" data-coach="wb-tab-testimonials"><Star className="w-3.5 h-3.5 hidden sm:block" /> Reviews</TabsTrigger>
                  <TabsTrigger value="pages" className="text-xs gap-1" data-coach="wb-tab-pages"><BookOpen className="w-3.5 h-3.5 hidden sm:block" /> Pages</TabsTrigger>
                  <TabsTrigger value="design" className="text-xs gap-1" data-coach="wb-tab-design"><Palette className="w-3.5 h-3.5 hidden sm:block" /> Design</TabsTrigger>
                  <TabsTrigger value="settings" className="text-xs gap-1" data-coach="wb-tab-settings"><Settings className="w-3.5 h-3.5 hidden sm:block" /> Settings</TabsTrigger>
                </>
              )}
            </TabsList>

            {/* CONTENT TAB */}
            <TabsContent value="content" className="mt-3 space-y-3">
              {canUseAiEditing && <div className="rounded-xl border bg-background p-4 space-y-2"><Label htmlFor="writing-tone">How should your practice sound?</Label><select id="writing-tone" value={form.tone} onChange={e => setForm(prev => ({ ...prev, tone:e.target.value }))} className="h-11 w-full rounded-lg border bg-background px-3 text-sm">{TONES.map(tone => <option key={tone.id} value={tone.id}>{tone.name}</option>)}</select><p className="text-sm text-muted-foreground">{TONES.find(tone => tone.id === form.tone)?.hint} This guides future suggestions. Nothing is rewritten automatically.</p><p className="text-xs text-muted-foreground">AI uses your practice profile for facts. Confirm qualifications, availability and insurance before applying.</p></div>}
              {canUseAiEditing ? (
                <ConversationalWebsiteEditor
                  current={form}
                  onApply={(changes) => setForm((prev) => ({ ...prev, ...changes }))}
                />
              ) : (
                <StarterLock
                  title="Write with AI is part of the Starter website"
                  body="Describe a change in plain English and it rewrites the copy for you. On the Basic site, every field below is still yours to edit by hand."
                />
              )}

              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><Layout className="w-4 h-4 text-primary" /> Hero Section</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 px-4 pb-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Title</Label>
                    <Input placeholder="Compassionate Psychiatric Care" value={form.heroTitle} onChange={(e: any) => setForm({ ...form, heroTitle: e?.target?.value ?? '' })} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Subtitle</Label>
                    <Input placeholder="Expert mental health treatment tailored to you" value={form.heroSubtitle} onChange={(e: any) => setForm({ ...form, heroSubtitle: e?.target?.value ?? '' })} />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> About</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  <Textarea
                    placeholder="Tell potential patients about yourself and your practice..."
                    value={form.aboutContent}
                    onChange={(e: any) => setForm({ ...form, aboutContent: e?.target?.value ?? '' })}
                    rows={4}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> Services</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  <Textarea
                    placeholder="List the services you offer..."
                    value={form.servicesContent}
                    onChange={(e: any) => setForm({ ...form, servicesContent: e?.target?.value ?? '' })}
                    rows={3}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><Phone className="w-4 h-4 text-primary" /> Contact Info</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Email</Label>
                      <Input placeholder="contact@practice.com" value={form.contactEmail} onChange={(e: any) => setForm({ ...form, contactEmail: e?.target?.value ?? '' })} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Phone</Label>
                      <PhoneInput value={form.contactPhone} label="Contact phone" onValueChange={contactPhone => setForm(prev => ({ ...prev, contactPhone }))} />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card id="booking-embed">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><Calendar className="w-4 h-4 text-primary" /> Booking</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  <p className="text-xs text-muted-foreground">Enable the &ldquo;Book Appointment&rdquo; section in Design → Page Sections, then choose how visitors book.</p>

                  {/* How booking works: link out (all plans) vs embed calendar (Expanded) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, bookingType: 'link' })}
                      className={`text-left rounded-lg border p-3 transition-colors ${(form.bookingType ?? 'link') === 'link' ? 'border-primary bg-primary/5' : 'border-input hover:bg-muted/50'}`}
                    >
                      <span className="flex items-center gap-2 text-sm font-medium"><ExternalLink className="w-4 h-4" /> Booking button</span>
                      <span className="block text-xs text-muted-foreground mt-1">A button that opens your scheduler in a new tab.</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { if (canEmbedBooking) setForm({ ...form, bookingType: 'embed' }); }}
                      aria-disabled={!canEmbedBooking}
                      className={`text-left rounded-lg border p-3 transition-colors ${form.bookingType === 'embed' ? 'border-primary bg-primary/5' : 'border-input hover:bg-muted/50'} ${!canEmbedBooking ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                      <span className="flex items-center gap-2 text-sm font-medium">{canEmbedBooking ? <Calendar className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />} Embedded calendar</span>
                      <span className="block text-xs text-muted-foreground mt-1">Patients pick a time without leaving your site &mdash; higher conversion. {canEmbedBooking ? '' : '(Expanded)'}</span>
                    </button>
                  </div>

                  {/* Off-page booking URL — used by the button and as the embed fallback */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Scheduler link</Label>
                    <Input
                      placeholder="https://calendly.com/your-practice"
                      value={form.bookingUrl}
                      onChange={(e: any) => setForm({ ...form, bookingUrl: e?.target?.value ?? '' })}
                    />
                    <p className="text-[11px] text-muted-foreground">Paste your Calendly, Acuity, SimplePractice, or other booking URL.</p>
                  </div>

                  {/* Embed URL — Expanded only */}
                  {form.bookingType === 'embed' && (
                    canEmbedBooking ? (
                      <div className="space-y-1.5">
                        <Label className="text-xs">Calendar embed link (https)</Label>
                        <Input
                          placeholder="https://your-ehr.com/booking-widget"
                          value={form.bookingEmbedUrl ?? ''}
                          onChange={(e: any) => setForm({ ...form, bookingEmbedUrl: e?.target?.value ?? '' })}
                        />
                        <p className="text-[11px] text-muted-foreground">Use the embed/booking-widget link from your EHR or scheduler (Calendly, Acuity, SimplePractice, IntakeQ, Jane, etc.). It appears as a live calendar inside your booking section. If it can&rsquo;t load, visitors get your scheduler button as a backup.</p>
                        <BookingEmbedPreview embedUrl={form.bookingEmbedUrl} color={form.primaryColor || '#23864f'} />
                      </div>
                    ) : (
                      <StarterLock title="Embedded calendar is part of Expanded" body="On the Essential site, booking uses a button that opens your scheduler in a new tab. Upgrade to embed a live calendar so patients book without leaving your page." />
                    )
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TESTIMONIALS TAB */}
            <TabsContent value="testimonials" className="mt-3 space-y-3">
              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><Star className="w-4 h-4 text-yellow-500" /> Patient Testimonials</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  <p className="text-xs text-muted-foreground">Add patient testimonials to build trust. These appear on your public site.</p>
                  
                  {/* Existing testimonials */}
                  {form.testimonials.length > 0 && (
                    <div className="space-y-2">
                      {form.testimonials.map((t, i) => (
                        <div key={i} className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 border">
                          <Quote className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs italic leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                            <p className="text-xs font-medium mt-1">— {t.name}{t.condition ? ` · ${t.condition}` : ''}</p>
                          </div>
                          <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0 text-muted-foreground hover:text-destructive" onClick={() => removeTestimonial(i)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add new testimonial */}
                  <div className="border rounded-lg p-3 space-y-2 bg-background">
                    <p className="text-xs font-medium">Add Testimonial</p>
                    <Input
                      placeholder="Patient name (e.g., Sarah M.)"
                      value={newTestimonial.name}
                      onChange={(e: any) => setNewTestimonial(prev => ({ ...prev, name: e?.target?.value ?? '' }))}
                      className="text-sm"
                    />
                    <Textarea
                      placeholder="Their quote about your care..."
                      value={newTestimonial.quote}
                      onChange={(e: any) => setNewTestimonial(prev => ({ ...prev, quote: e?.target?.value ?? '' }))}
                      rows={2}
                      className="text-sm"
                    />
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="Condition (optional, e.g., Anxiety)"
                        value={newTestimonial.condition || ''}
                        onChange={(e: any) => setNewTestimonial(prev => ({ ...prev, condition: e?.target?.value ?? '' }))}
                        className="text-sm flex-1"
                      />
                      <Button size="sm" onClick={addTestimonial} className="gap-1">
                        <Plus className="w-3.5 h-3.5" /> Add
                      </Button>
                    </div>
                  </div>

                  {form.testimonials.length === 0 && (
                    <div className="text-center py-4">
                      <Quote className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground">No testimonials yet. Add patient reviews to build social proof.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* SERVICE PAGES TAB */}
            <TabsContent value="pages" className="mt-3 space-y-3">
              <WebsitePagesPanel value={form.siteArchitecture} settings={{ ...settings, ...form }} onChange={siteArchitecture => setForm(prev => ({ ...prev, siteArchitecture }))} onPreview={slug => { setPreviewPageSlug(slug); goArea('preview'); }} />
              {servicePages.length > 0 && <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><BookOpen className="w-4 h-4 text-primary" /> Existing service pages</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  <p className="text-xs text-muted-foreground">Create dedicated pages for each service. Each gets its own URL for better SEO (e.g., /practice/your-slug/anxiety-treatment).</p>

                  {/* Create new page */}
                  {canAddServicePages ? (
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="e.g. Anxiety Treatment"
                        value={newPageTitle}
                        onChange={(e: any) => setNewPageTitle(e?.target?.value ?? '')}
                        className="text-sm"
                        onKeyDown={(e: any) => e.key === 'Enter' && createServicePage()}
                      />
                      <Button size="sm" onClick={createServicePage} disabled={!newPageTitle.trim()} className="gap-1 whitespace-nowrap">
                        <Plus className="w-3.5 h-3.5" /> Add Page
                      </Button>
                    </div>
                  ) : (
                    <StarterLock
                      title="Service pages are part of the Starter website"
                      body="Your website page map is above. This separate legacy service-page tool remains available for existing pages on eligible plans."
                    />
                  )}

                  {/* Existing pages list */}
                  {servicePages.length > 0 ? (
                    <div className="space-y-2">
                      {servicePages.map(page => (
                        <div key={page.id} className="border rounded-lg p-3 space-y-2">
                          {editingPage?.id === page.id ? (
                            <div className="space-y-2">
                              <div className="space-y-1">
                                <Label className="text-xs">Page Title</Label>
                                <Input value={editingPage.title} onChange={(e: any) => setEditingPage({ ...editingPage, title: e?.target?.value ?? '' })} className="text-sm" />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Hero Headline</Label>
                                <Input value={editingPage.heroHeadline || ''} onChange={(e: any) => setEditingPage({ ...editingPage, heroHeadline: e?.target?.value ?? '' })} placeholder="Compassionate Anxiety Treatment" className="text-sm" />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Page Content</Label>
                                <Textarea value={editingPage.content || ''} onChange={(e: any) => setEditingPage({ ...editingPage, content: e?.target?.value ?? '' })} rows={5} placeholder="Detailed description of this service..." className="text-sm" />
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <Label className="text-xs">SEO Title</Label>
                                  <Input value={editingPage.seoTitle || ''} onChange={(e: any) => setEditingPage({ ...editingPage, seoTitle: e?.target?.value ?? '' })} placeholder="Anxiety Treatment | Practice Name" className="text-sm" />
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-xs">SEO Description</Label>
                                  <Input value={editingPage.seoDescription || ''} onChange={(e: any) => setEditingPage({ ...editingPage, seoDescription: e?.target?.value ?? '' })} placeholder="160 char description..." className="text-sm" />
                                </div>
                              </div>
                              <div className="flex items-center justify-between pt-1">
                                <div className="flex items-center gap-2">
                                  <Switch checked={editingPage.published} onCheckedChange={(v: boolean) => setEditingPage({ ...editingPage, published: v })} className="scale-75" />
                                  <Label className="text-xs">{editingPage.published ? 'Published' : 'Draft'}</Label>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Button variant="ghost" size="sm" onClick={() => setEditingPage(null)}>Cancel</Button>
                                  <Button size="sm" onClick={() => updateServicePage(editingPage)}>Save Page</Button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-medium truncate">{page.title}</p>
                                  {page.published ? (
                                    <Badge variant="secondary" className="text-[9px] h-4 bg-green-100 text-green-700">Live</Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-[9px] h-4">Draft</Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground">/practice/{form.slug}/{page.slug}</p>
                              </div>
                              <div className="flex items-center gap-1">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingPage(page)}>
                                  <FileText className="w-3.5 h-3.5" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => deleteServicePage(page.id)}>
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6">
                      <BookOpen className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground">No service pages yet. Each service page gets its own URL for better search engine visibility.</p>
                    </div>
                  )}
                </CardContent>
              </Card>}
            </TabsContent>

            {/* DESIGN TAB */}
            <TabsContent value="design" className="mt-3 space-y-3">
              {/* Color & Theme */}
              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><Palette className="w-4 h-4 text-primary" /> Appearance</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Theme</Label>
                      <Select value={form.theme} onValueChange={(v: string) => setForm({ ...form, theme: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="professional">Professional</SelectItem>
                          <SelectItem value="modern">Modern</SelectItem>
                          <SelectItem value="warm">Warm</SelectItem>
                          <SelectItem value="minimal">Minimal</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Tone</Label>
                      <Select value={form.tone} onValueChange={(v: string) => setForm({ ...form, tone: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="warm">Warm</SelectItem>
                          <SelectItem value="professional">Professional</SelectItem>
                          <SelectItem value="clinical">Clinical</SelectItem>
                          <SelectItem value="friendly">Friendly</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Primary Color</Label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={form.primaryColor}
                        onChange={(e: any) => setForm({ ...form, primaryColor: e?.target?.value ?? '#23864f' })}
                        className="w-9 h-9 rounded cursor-pointer border-0"
                      />
                      <Input value={form.primaryColor} onChange={(e: any) => setForm({ ...form, primaryColor: e?.target?.value ?? '#23864f' })} className="w-28 text-sm" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Section Manager */}
              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><Layout className="w-4 h-4 text-primary" /> Page Sections</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  <p className="text-xs text-muted-foreground mb-3">Toggle sections on/off and reorder them. Hero and Contact are always shown.</p>
                  <div className="space-y-1.5">
                    {/* Show enabled sections in order, then disabled ones */}
                    {[
                      ...form.enabledSections.map(id => ALL_SECTIONS.find(s => s.id === id)).filter(Boolean),
                      ...ALL_SECTIONS.filter(s => !form.enabledSections.includes(s.id)),
                    ].map((section) => {
                      if (!section) return null;
                      const isEnabled = form.enabledSections.includes(section.id);
                      const Icon = section.icon;
                      const idx = form.enabledSections.indexOf(section.id);
                      return (
                        <div
                          key={section.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border transition-colors ${
                            isEnabled ? 'bg-background border-border' : 'bg-muted/30 border-transparent opacity-60'
                          }`}
                        >
                          <GripVertical className="w-3.5 h-3.5 text-muted-foreground/50" />
                          <Icon className="w-4 h-4 text-muted-foreground" />
                          <span className="text-xs font-medium flex-1">{section.label}</span>
                          {isEnabled && !section.required && (
                            <div className="flex items-center gap-0.5">
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveSectionUp(section.id)} disabled={idx <= 0}>
                                <ChevronUp className="w-3 h-3" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveSectionDown(section.id)} disabled={idx >= form.enabledSections.length - 1}>
                                <ChevronDown className="w-3 h-3" />
                              </Button>
                            </div>
                          )}
                          {section.required ? (
                            <Badge variant="secondary" className="text-[9px] h-5">Required</Badge>
                          ) : (
                            <Switch
                              checked={isEnabled}
                              onCheckedChange={() => toggleSection(section.id)}
                              className="scale-75"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* SETTINGS TAB */}
            <TabsContent value="settings" className="mt-3 space-y-3">
              <Card><CardHeader><CardTitle className="text-base">Search appearance</CardTitle><p className="text-sm text-muted-foreground">Help people recognize your practice before they open the website.</p></CardHeader><CardContent className="space-y-4"><div className="space-y-2"><Label htmlFor="search-title">Search title</Label><Input id="search-title" maxLength={100} value={form.seoTitle} onChange={e => setForm(prev => ({ ...prev, seoTitle:e.target.value }))} placeholder="Your practice name and specialty" /></div><div className="space-y-2"><Label htmlFor="search-description">Search description</Label><Textarea id="search-description" maxLength={300} rows={3} value={form.seoDescription} onChange={e => setForm(prev => ({ ...prev, seoDescription:e.target.value }))} /><p className="text-xs text-muted-foreground">{form.seoDescription.length} characters. Aim for a concise summary; search engines may show different text.</p></div><div className="rounded-lg border bg-background p-4"><p className="text-xs text-muted-foreground">Search preview</p><p className="mt-2 text-lg font-medium text-primary">{form.seoTitle || form.heroTitle || 'Your practice title'}</p><p className="mt-1 text-sm text-muted-foreground">{form.seoDescription || form.heroSubtitle || 'Your practice description will appear here.'}</p></div></CardContent></Card>
              <Card><CardContent className="space-y-3 pt-5"><div className="flex items-center justify-between gap-4"><Label htmlFor="mobile-booking">Keep booking within reach on mobile</Label><Switch id="mobile-booking" checked={form.stickyBooking} onCheckedChange={value => setForm(prev => ({ ...prev, stickyBooking:value }))} /></div><p className="text-sm text-muted-foreground">Adds a bottom booking button beside, not over, the chat launcher. Uses your existing appointment link. Review it in mobile Preview.</p><Label htmlFor="mobile-booking-url">Appointment link</Label><Input id="mobile-booking-url" value={form.bookingUrl} onChange={e => setForm(prev => ({ ...prev, bookingUrl:e.target.value }))} placeholder="https://your-scheduling-provider.com" /></CardContent></Card>
              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2"><Globe className="w-4 h-4 text-primary" /> Publishing</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Website URL Slug</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground whitespace-nowrap">site/</span>
                      <Input
                        placeholder="my-practice"
                        value={form.slug}
                        onChange={(e: any) => setForm({ ...form, slug: (e?.target?.value ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '-') })}
                        className="text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs">Published</Label>
                      <p className="text-[10px] text-muted-foreground">Make your website publicly accessible</p>
                    </div>
                    <Switch checked={form.published} onCheckedChange={(v: boolean) => { if (v) { requestPublish(); } else { unpublishSite(); } }} disabled={publishing} />
                  </div>
                  <div className="flex items-center justify-between border-t pt-3">
                    <div>
                      <Label className="text-xs">Show “Made with NP Sprout” badge</Label>
                      <p className="text-[10px] text-muted-foreground">A subtle credit link in your site footer. Turn off anytime.</p>
                    </div>
                    <Switch checked={!form.hideBuiltWith} onCheckedChange={(v: boolean) => setForm({ ...form, hideBuiltWith: !v })} />
                  </div>
                </CardContent>
              </Card>

              {settings?.published && form.slug && (
                <SiteSharePanel
                  url={typeof window !== 'undefined' ? `${window.location.origin}/practice/${form.slug}` : `/practice/${form.slug}`}
                  practiceName={form.heroTitle || 'my practice'}
                />
              )}
              {domainStartSite && (
                <Card>
                  <CardContent className="px-4 pb-4 pt-4 flex items-center justify-between gap-3">
                    <div>
                      <Label className="text-xs flex items-center gap-1.5"><Globe className="w-3.5 h-3.5 text-primary" /> Custom domain</Label>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Use your own .com for your practice website</p>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => goArea('domain')} data-testid="wb-domain-entry">Set up</Button>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </div>
        </SheetContent>
      </Sheet>
      </div>
      </div>)}
    </div>
  );
}
