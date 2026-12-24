'use client';

import { useSearchParams } from 'next/navigation';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Link from 'next/link';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import {
  User, Building2, Crown, Save, Loader2, LogOut, Shield,
  ArrowRight, CheckCircle2, Bell,
  Mail, MessageSquare, TrendingUp, Clock, MousePointerClick
} from 'lucide-react';
import { noteAutoGuides } from '@/lib/guide-autoplay';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { PRICING_PLANS, MEMBER_NOTE } from '@/lib/pricing';
import { useEffectivePlan } from '@/hooks/use-effective-plan';
import { startCheckout, openBillingPortal } from '@/lib/billing-client';

interface BillingState {
  configured: boolean;
  plan: string;
  hasBillingAccount: boolean;
  subscription: { status: string | null; plan: string | null; periodEnd: string | null; cancelAtPeriodEnd: boolean } | null;
}

const PRACTICE_TYPE_LABELS: Record<string, string> = {
  solo: 'Solo practice', group: 'Group practice', telehealth: 'Telehealth-only', starting: 'Just getting started',
};

export function SettingsClient() {
  const { data: session, update: updateSession } = useSession() || {};
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  // Single source of truth for the plan in effect: persona override when an admin is
  // previewing, else the real fetched profile.plan (legacy 'starter' preserved).
  const { plan: effectivePlan } = useEffectivePlan(profile?.plan);
  const [notifPrefs, setNotifPrefs] = useState({
    weeklyDigest: true,
    dailySmsNudge: false,
    milestoneEmails: true,
    marketAlerts: true,
    smsPhone: '',
    digestDay: 'monday',
    nudgeTime: '08:00',
    timezone: 'America/Chicago',
    maxWeeklyNotifications: 5,
  });
  const [savingNotifs, setSavingNotifs] = useState(false);
  const [requestingPlan, setRequestingPlan] = useState<string | null>(null);
  const [requestedPlan, setRequestedPlan] = useState<string | null>(null);

  const [billing, setBilling] = useState<BillingState | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);

  // Guided tutorials: auto-open "Guide me" walkthroughs on each tool page.
  const [autoGuides, setAutoGuides] = useState<boolean | null>(null);
  const [savingAutoGuides, setSavingAutoGuides] = useState(false);
  useEffect(() => {
    fetch('/api/guides/progress')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && typeof d.autoGuides === 'boolean') setAutoGuides(d.autoGuides); })
      .catch(() => {});
  }, []);
  const toggleAutoGuides = async (value: boolean) => {
    const previous = autoGuides;
    setAutoGuides(value);
    setSavingAutoGuides(true);
    try {
      const res = await fetch('/api/guides/progress', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoGuides: value }),
      });
      if (!res.ok) throw new Error('save failed');
      noteAutoGuides(value);
      toast.success(value ? 'Guided tutorials will open automatically.' : 'Guided tutorials will only open from the Guide me button.');
    } catch {
      setAutoGuides(previous);
      toast.error('Could not save that preference. Please try again.');
    } finally {
      setSavingAutoGuides(false);
    }
  };
  useEffect(() => {
    fetch('/api/billing').then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) setBilling(d); }).catch(() => {});
  }, []);

  // Fallback while Stripe keys are not set: one tap sends the request to the team and opens the chat.
  const requestUpgrade = async (plan: 'starter' | 'pro') => {
    setRequestingPlan(plan);
    try {
      const res = await fetch('/api/upgrade-request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(data?.error || 'Could not send the request. Please try again.'); return; }
      setRequestedPlan(plan);
      toast.success(data?.duplicate ? 'Your request is already with the team.' : 'Request sent — the team will confirm with you in chat.');
      window.dispatchEvent(new CustomEvent('np:open-support'));
    } catch {
      toast.error('Could not send the request. Please try again.');
    } finally {
      setRequestingPlan(null);
    }
  };

  const manageBilling = async () => {
    setOpeningPortal(true);
    const out = await openBillingPortal();
    if (!out.ok) { toast.error(out.error || 'Could not open billing.'); setOpeningPortal(false); }
  };
  // Self-serve: Stripe Checkout for new subscribers, billing portal for existing ones.
  const upgrade = async (plan: 'starter' | 'pro') => {
    if (billing && !billing.configured) { await requestUpgrade(plan); return; }
    setRequestingPlan(plan);
    const out = await startCheckout(plan);
    if (out.ok) return; // leaving for Stripe
    setRequestingPlan(null);
    if (out.notConfigured) { await requestUpgrade(plan); return; }
    if (out.usePortal) { await manageBilling(); return; }
    toast.error(out.error);
  };
  const [form, setForm] = useState({ name: '', firstName: '', lastName: '' });
  // Read-only summary; practice information is edited only in the one editor (/practice-info).
  const [practiceInfo, setPracticeInfo] = useState<Record<string, any> | null>(null);
  useEffect(() => {
    fetch('/api/practice-assets').then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) setPracticeInfo(d); }).catch(() => {});
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch('/api/profile');
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
        setForm({
          name: data?.name ?? '',
          firstName: data?.firstName ?? '',
          lastName: data?.lastName ?? '',
        });
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchNotifPrefs = useCallback(async () => {
    try {
      const res = await fetch('/api/engagement/preferences');
      if (res.ok) {
        const data = await res.json();
        setNotifPrefs({
          weeklyDigest: data.weeklyDigest ?? true,
          dailySmsNudge: data.dailySmsNudge ?? false,
          milestoneEmails: data.milestoneEmails ?? true,
          marketAlerts: data.marketAlerts ?? true,
          smsPhone: data.smsPhone ?? '',
          digestDay: data.digestDay ?? 'monday',
          nudgeTime: data.nudgeTime ?? '08:00',
          timezone: data.timezone ?? 'America/Chicago',
          maxWeeklyNotifications: data.maxWeeklyNotifications ?? 5,
        });
      }
    } catch (err) {
      console.error('Failed to load notification preferences:', err);
    }
  }, []);

  const saveNotifPrefs = async () => {
    setSavingNotifs(true);
    try {
      const res = await fetch('/api/engagement/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(notifPrefs),
      });
      if (res.ok) {
        toast.success('Notification preferences saved!');
      } else {
        toast.error('Failed to save preferences');
      }
    } catch {
      toast.error('Failed to save preferences');
    } finally {
      setSavingNotifs(false);
    }
  };

  useEffect(() => { fetchProfile(); fetchNotifPrefs(); }, [fetchProfile, fetchNotifPrefs]);

  // Heal sessions signed in before a name change: once per visit, sync the saved name.
  const nameSynced = useRef(false);
  useEffect(() => {
    const saved = profile?.name?.trim();
    const current = session?.user?.name?.trim();
    if (nameSynced.current || !saved || !current || saved === current) return;
    nameSynced.current = true;
    updateSession?.({ refreshName: true });
  }, [profile?.name, session?.user?.name, updateSession]);

  // Account tab: saves only the name fields (practice information lives in /practice-info).
  const saveProfile = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name?.trim(),
          firstName: form.firstName,
          lastName: form.lastName,
        }),
      });
      if (res.ok) {
        toast.success('Account updated!');
        if (form.name?.trim()) await updateSession?.({ refreshName: true });
        fetchProfile();
      } else {
        toast.error('Failed to save profile');
      }
    } catch {
      toast.error('Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const hasActiveSub = !!billing?.subscription && ['active', 'trialing', 'past_due'].includes(billing.subscription.status ?? '');

  // Deep link: /settings?tab=subscription (or ?upgrade=starter) opens the plans tab.
  // Controlled + re-read on every URL change, so clicking "See Pro plans" while
  // already on /settings switches tabs instead of silently doing nothing.
  const searchParams = useSearchParams();
  const [initialTab, setInitialTab] = useState<string | null>(null);
  useEffect(() => {
    const tab = searchParams?.get('tab') || (searchParams?.get('upgrade') ? 'subscription' : null);
    setInitialTab(tab && ['profile', 'account', 'notifications', 'subscription'].includes(tab) ? tab : 'profile');
  }, [searchParams]);

  if (loading || !initialTab) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      <CoachTour tourId="settings-tour" />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">Manage your account and practice profile</p>
        </div>
        <GuideMeButton tourId="settings-tour" className="self-start sm:self-auto" />
      </div>

      <Tabs value={initialTab} onValueChange={setInitialTab}>
        <TabsList className="w-full md:w-auto" data-coach="st-tabs">
          <TabsTrigger value="profile" className="text-xs sm:text-sm" data-coach="st-tab-profile">Practice Profile</TabsTrigger>
          <TabsTrigger value="account" className="text-xs sm:text-sm" data-coach="st-tab-account">Account</TabsTrigger>
          <TabsTrigger value="notifications" className="text-xs sm:text-sm" data-coach="st-tab-notifications">Notifications</TabsTrigger>
          <TabsTrigger value="subscription" className="text-xs sm:text-sm">Subscription</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2"><Building2 className="w-4 h-4 text-primary" /> Practice Information</CardTitle>
                <CardDescription className="mt-1">A read-only summary. Edit everything in one place — your website, referrals and listings read from it.</CardDescription>
              </div>
              <Button asChild className="w-full sm:w-auto min-h-11 sm:min-h-9 bg-[#23864f] hover:bg-[#1c6d41] text-white" data-coach="st-profile-save">
                <Link href="/practice-info">
                  Edit practice information <ArrowRight className="w-4 h-4 ml-1.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {!practiceInfo ? (
                <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Loading your practice information…</div>
              ) : (
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  {[
                    { label: 'Practice name', value: practiceInfo.practiceName },
                    { label: 'Practice type', value: PRACTICE_TYPE_LABELS[practiceInfo.practiceType] ?? practiceInfo.practiceType },
                    { label: 'Specialties', value: (practiceInfo.specialties ?? []).join(', ') },
                    { label: 'Licensed states', value: practiceInfo.licensedStates },
                    { label: 'Location', value: [practiceInfo.city, [practiceInfo.state, practiceInfo.zipCode].filter(Boolean).join(' ')].filter(Boolean).join(', ') },
                    { label: 'Phone', value: practiceInfo.phone },
                    { label: 'Contact email', value: practiceInfo.contactEmail },
                    { label: 'Website', value: practiceInfo.website },
                    { label: 'Booking link', value: practiceInfo.bookingLink },
                    { label: 'Insurance accepted', value: practiceInfo.insurances },
                    { label: 'Credentials', value: (practiceInfo.credentials ?? []).join(', ') },
                    { label: 'NPI number', value: practiceInfo.npi },
                    { label: 'Years in practice', value: practiceInfo.yearsExperience },
                    { label: 'Education', value: practiceInfo.education },
                    { label: 'Tagline', value: practiceInfo.tagline, wide: true },
                    { label: 'About your practice', value: practiceInfo.bio, wide: true },
                  ].map((row) => (
                    <div key={row.label} className={row.wide ? 'sm:col-span-2' : undefined}>
                      <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{row.label}</dt>
                      <dd className={`mt-1 text-sm break-words ${row.value ? 'text-foreground' : 'italic text-muted-foreground'} ${row.wide ? 'line-clamp-3' : ''}`}>
                        {row.value || 'Not set'}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><User className="w-4 h-4 text-primary" /> Account Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Display Name</Label>
                  <Input value={form.name} onChange={(e: any) => setForm({ ...form, name: e?.target?.value ?? '' })} />
                </div>
                <div className="space-y-1">
                  <Label>Email</Label>
                  <Input value={session?.user?.email ?? ''} disabled />
                </div>
              </div>
              <Button onClick={saveProfile} disabled={saving} size="sm">
                <Save className="w-4 h-4 mr-2" /> Update
              </Button>
              <Separator />
              <Button variant="destructive" onClick={() => signOut({ callbackUrl: '/' })}>
                <LogOut className="w-4 h-4 mr-2" /> Sign Out
              </Button>
            </CardContent>
          </Card>

          <Card data-coach="st-auto-guides">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><MousePointerClick className="w-4 h-4 text-primary" /> Guided tutorials</CardTitle>
              <CardDescription>Hands-on walkthroughs that show you exactly where to click on each tool page.</CardDescription>
            </CardHeader>
            <CardContent>
              <label htmlFor="auto-guides" className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Show guided tutorials automatically</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    The first time you open a page, its guide starts by itself. You can always start one from the <span className="font-medium">Guide me</span> button or the Guides page.
                  </p>
                </div>
                <Switch
                  id="auto-guides"
                  checked={autoGuides === true}
                  disabled={autoGuides === null || savingAutoGuides}
                  onCheckedChange={toggleAutoGuides}
                  aria-label="Show guided tutorials automatically"
                />
              </label>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Bell className="w-4 h-4 text-primary" /> Notification Preferences</CardTitle>
              <CardDescription>Choose how and when you want to hear from us</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Weekly Practice Pulse */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">Weekly Practice Pulse</p>
                    <p className="text-xs text-muted-foreground">Your weekly marketing snapshot — moves completed, referral activity, market insights, and next priorities.</p>
                  </div>
                </div>
                <button
                  onClick={() => setNotifPrefs({ ...notifPrefs, weeklyDigest: !notifPrefs.weeklyDigest })}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${notifPrefs.weeklyDigest ? 'bg-primary' : 'bg-gray-200'}`}
                >
                  <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${notifPrefs.weeklyDigest ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {notifPrefs.weeklyDigest && (
                <div className="ml-8 flex items-center gap-3">
                  <Label className="text-xs">Send on</Label>
                  <Select value={notifPrefs.digestDay} onValueChange={(v: string) => setNotifPrefs({ ...notifPrefs, digestDay: v })}>
                    <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(d => (
                        <SelectItem key={d} value={d} className="text-xs">{d.charAt(0).toUpperCase() + d.slice(1)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <Separator />

              {/* Daily SMS Nudge */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <MessageSquare className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">Daily SMS Nudge</p>
                    <p className="text-xs text-muted-foreground">A quick daily text reminding you to complete your marketing moves and keep your streak alive.</p>
                    <Badge variant="outline" className="mt-1 text-[10px]">Coming Soon</Badge>
                  </div>
                </div>
                <button
                  onClick={() => setNotifPrefs({ ...notifPrefs, dailySmsNudge: !notifPrefs.dailySmsNudge })}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${notifPrefs.dailySmsNudge ? 'bg-primary' : 'bg-gray-200'}`}
                >
                  <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${notifPrefs.dailySmsNudge ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {notifPrefs.dailySmsNudge && (
                <div className="ml-8 space-y-2">
                  <div className="flex items-center gap-3">
                    <Label className="text-xs">Phone</Label>
                    <Input
                      className="w-48 h-8 text-xs"
                      placeholder="(555) 123-4567"
                      value={notifPrefs.smsPhone}
                      onChange={(e: any) => setNotifPrefs({ ...notifPrefs, smsPhone: e?.target?.value ?? '' })}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <Label className="text-xs">Time</Label>
                    <Input
                      type="time"
                      className="w-32 h-8 text-xs"
                      value={notifPrefs.nudgeTime}
                      onChange={(e: any) => setNotifPrefs({ ...notifPrefs, nudgeTime: e?.target?.value ?? '' })}
                    />
                  </div>
                </div>
              )}

              <Separator />

              {/* Milestone Emails */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <TrendingUp className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">Milestone Celebrations</p>
                    <p className="text-xs text-muted-foreground">Get notified when you hit important milestones — first referral, streak records, and growth achievements.</p>
                  </div>
                </div>
                <button
                  onClick={() => setNotifPrefs({ ...notifPrefs, milestoneEmails: !notifPrefs.milestoneEmails })}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${notifPrefs.milestoneEmails ? 'bg-primary' : 'bg-gray-200'}`}
                >
                  <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${notifPrefs.milestoneEmails ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              <Separator />

              {/* Market Alerts */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <TrendingUp className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">Market Intelligence Alerts</p>
                    <p className="text-xs text-muted-foreground">Get notified about changes in your market — new providers, closing practices, and growth opportunities.</p>
                  </div>
                </div>
                <button
                  onClick={() => setNotifPrefs({ ...notifPrefs, marketAlerts: !notifPrefs.marketAlerts })}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${notifPrefs.marketAlerts ? 'bg-primary' : 'bg-gray-200'}`}
                >
                  <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${notifPrefs.marketAlerts ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              <Separator />

              {/* Weekly Notification Cap */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Bell className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Weekly Notification Cap</p>
                    <p className="text-xs text-muted-foreground">Max notifications per week (critical alerts always go through)</p>
                  </div>
                </div>
                <Select value={String(notifPrefs.maxWeeklyNotifications)} onValueChange={(v: string) => setNotifPrefs({ ...notifPrefs, maxWeeklyNotifications: parseInt(v) })}>
                  <SelectTrigger className="w-20 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[3, 5, 7, 10, 15, 20].map(n => (
                      <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              {/* Timezone */}
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-muted-foreground" />
                <div className="flex items-center gap-3">
                  <Label className="text-xs">Timezone</Label>
                  <Select value={notifPrefs.timezone} onValueChange={(v: string) => setNotifPrefs({ ...notifPrefs, timezone: v })}>
                    <SelectTrigger className="w-56 h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[
                        'America/New_York', 'America/Chicago', 'America/Denver',
                        'America/Los_Angeles', 'America/Phoenix', 'Pacific/Honolulu',
                      ].map(tz => (
                        <SelectItem key={tz} value={tz} className="text-xs">{tz.replace('America/', '').replace('Pacific/', '').replace('_', ' ')}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button onClick={saveNotifPrefs} disabled={savingNotifs} className="w-full md:w-auto">
                {savingNotifs ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Save Preferences
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscription" className="mt-4 space-y-4">
          {billing?.subscription && (
            <Card>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
                <div>
                  <p className="font-medium">
                    {billing.subscription.status === 'past_due'
                      ? 'Payment failed — please update your card to keep your plan.'
                      : billing.subscription.cancelAtPeriodEnd
                        ? `Your plan ends ${billing.subscription.periodEnd ? new Date(billing.subscription.periodEnd).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }) : 'at the end of this period'}.`
                        : `Renews ${billing.subscription.periodEnd ? new Date(billing.subscription.periodEnd).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }) : 'monthly'}.`}
                  </p>
                  <p className="text-muted-foreground text-xs">Invoices, card and cancellation live in secure billing.</p>
                </div>
                <Button variant="outline" onClick={manageBilling} disabled={openingPortal} className="min-h-[44px]">
                  {openingPortal ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Manage billing
                </Button>
              </CardContent>
            </Card>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Free and Pro share the available tools. Upgrade for more usage.</p>
            <Button asChild variant="outline"><Link href="/pricing">Compare Free vs Pro</Link></Button>
          </div>
          {profile?.plan === 'starter' && <p className="rounded-xl bg-muted p-4 text-sm">You have a legacy Starter subscription. Your billing and existing benefits are unchanged.</p>}
          <div className="grid md:grid-cols-2 gap-4">
            {PRICING_PLANS.map((tier) => {
              const current = effectivePlan === tier.id;
              return (
                <Card key={tier.id} className={current ? 'ring-2 ring-primary' : ''}>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between gap-2 text-base">
                      <span className="flex items-center gap-2">{tier.id === 'pro' && <Crown className="w-4 h-4 text-yellow-500" />}{tier.name}</span>
                      {current && <Badge>Current</Badge>}
                    </CardTitle>
                    <CardDescription>{tier.blurb}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-3xl font-bold">${tier.publicPrice}<span className="text-sm font-normal text-muted-foreground">/mo</span></p>
                    <ul className="space-y-2 text-sm">
                      {tier.items.map((f: string) => (
                        <li key={f} className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />{f}</li>
                      ))}
                    </ul>
                    {!current && tier.id !== 'free' && (
                      <div className="space-y-2">
                        <Button
                          onClick={() => upgrade('pro')}
                          disabled={requestingPlan !== null || openingPortal}
                          className="w-full min-h-[44px]"
                        >
                          {requestingPlan === tier.id ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                          {billing?.configured === false
                            ? (requestedPlan === tier.id ? 'Request sent' : `Request ${tier.name}`)
                            : hasActiveSub ? `Switch to ${tier.name}` : `Upgrade to ${tier.name}`}
                        </Button>
                        <p className="text-xs text-center text-muted-foreground">
                          {billing?.configured === false
                            ? 'One tap tells the team. They confirm the change with you in chat — nothing is charged here.'
                            : hasActiveSub ? 'Opens secure billing to change your plan — prorated automatically.' : 'Secure checkout by Stripe. Cancel anytime.'}
                        </p>
                      </div>
                    )}
                    {current && tier.id !== 'free' && hasActiveSub && (
                      <Button variant="outline" onClick={manageBilling} disabled={openingPortal} className="w-full min-h-[44px]">
                        {openingPortal ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                        Manage billing
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <p className="text-xs text-gray-500">
            Welcome mail is a one-time allowance. Daily limits reset at 00:00 UTC; monthly limits reset on the first of the month. Saved work remains accessible.
          </p>
          <p className="text-xs text-gray-500">
            {MEMBER_NOTE}
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
