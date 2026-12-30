'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ToolHeader } from '@/components/tool-header';
import { ProfileGapCard, COMMUNITY_GAP_COPY } from '@/components/profile-gap-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import {
  Users, Search, MessageSquare, Copy, CheckCircle2, ExternalLink,
  Facebook, Globe, TrendingUp, AlertCircle, Lightbulb, Plus, Pencil,
  Sparkles, Loader2, Wand2, RefreshCw, MapPin, BookmarkPlus, Linkedin,
  Compass, Calendar, Clock, Send, Reply, Library, Trash2, CalendarPlus,
  ArrowRight, MoreHorizontal
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import GbpPostsClient from '@/components/gbp-posts-client';
import { GbpEasy } from '@/components/gbp-easy';
import { GoogleReadinessGate } from '@/components/google-readiness-gate';
import { FirstTimeExperience } from '@/components/first-time-experience';

interface SavedGroup {
  id: string;
  name: string;
  platform: string;
  url: string | null;
  memberCount: number | null;
  category: string | null;
  posted: boolean;
  notes: string | null;
}

const SUGGESTED_GROUPS = [
  { category: 'Clinical & Referral', searches: [
    '"therapist referral" group', '"psychiatrist" networking group', '"counselor" support group',
    '"psychology" professionals group', '"mental health providers" networking',
  ]},
  { category: 'Community & Parents', searches: [
    '"moms group"', '"parents group"', '"community support" mental health',
    '"wellness group"', '"church" mental health support',
  ]},
  { category: 'Professional Networks', searches: [
    '"nurse practitioner" group', '"PMHNP" group', '"therapist networking"',
    '"provider referral" network', '"mental health professionals"',
  ]},
];

const POST_TYPES = [
  { value: 'intro', label: 'Introduction', desc: 'Introduce yourself to the group' },
  { value: 'value', label: 'Value Post', desc: 'Share a helpful insight or tip' },
  { value: 'question', label: 'Engagement Question', desc: 'Start a conversation' },
  { value: 'resource', label: 'Resource Share', desc: 'Share a useful resource' },
];

const GROUP_TYPES = [
  { value: 'therapist referral group', label: 'Therapist/Provider Group' },
  { value: 'parent and family support group', label: 'Parent/Family Group' },
  { value: 'professional networking group', label: 'Professional Network' },
  { value: 'community wellness group', label: 'Community/Wellness Group' },
  { value: 'mental health awareness group', label: 'Mental Health Awareness' },
];

// Maps a saved group's category to the best composer audience + a smart default post type
const CATEGORY_AUDIENCE_MAP: Record<string, { context: string; postType: string }> = {
  'Provider Networking': { context: 'professional networking group', postType: 'intro' },
  'Professional Development': { context: 'professional networking group', postType: 'value' },
  'Parent & Family': { context: 'parent and family support group', postType: 'value' },
  'Community Wellness': { context: 'community wellness group', postType: 'value' },
  'Local Business': { context: 'professional networking group', postType: 'intro' },
  'Mental Health Advocacy': { context: 'mental health awareness group', postType: 'value' },
};

// Research-backed best posting windows (Sprout Social / Buffer 2025 benchmarks)
const BEST_TIMES: Record<string, { label: string; windows: string; suggestTime: string }> = {
  facebook: { label: 'Facebook', windows: 'Weekdays 1–4 PM & 8–10 PM', suggestTime: '13:00' },
  linkedin: { label: 'LinkedIn', windows: 'Tue–Thu 8–10 AM & 12–1 PM', suggestTime: '09:00' },
  other: { label: 'General', windows: 'Weekday mornings & early evenings', suggestTime: '09:00' },
};

function getBestTime(platform: string) {
  return BEST_TIMES[platform] || BEST_TIMES.other;
}

function formatSchedule(iso: string | null | undefined) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function platformSearchUrl(platform: string, query: string) {
  const q = encodeURIComponent(query || 'mental health');
  if (platform === 'facebook') return `https://www.facebook.com/search/groups/?q=${q}`;
  if (platform === 'linkedin') return `https://www.linkedin.com/search/results/groups/?keywords=${q}`;
  return `https://www.google.com/search?q=${q}`;
}

export function CommunityGroupsClient() {
  const [activeTab, setActiveTab] = useState('discover');
  const [city, setCity] = useState('');
  const [platform, setPlatform] = useState('facebook');
  const [savedGroups, setSavedGroups] = useState<SavedGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [newGroup, setNewGroup] = useState({ name: '', platform: 'facebook', url: '', category: '', memberCount: '' });
  const [showAddForm, setShowAddForm] = useState(false);

  // AI Discovery state
  const [discoveryCity, setDiscoveryCity] = useState('');
  const [discoveryState, setDiscoveryState] = useState('');
  const [discoveryPlatform, setDiscoveryPlatform] = useState('facebook');
  const [discoveredGroups, setDiscoveredGroups] = useState<any[]>([]);
  const [discovering, setDiscovering] = useState(false);
  const [savingGroupId, setSavingGroupId] = useState<string | null>(null);

  // AI Post Composer state
  const [postType, setPostType] = useState('intro');
  const [postLength, setPostLength] = useState('medium');
  const [groupContext, setGroupContext] = useState('therapist referral group');
  const [generatedPost, setGeneratedPost] = useState('');
  const [generating, setGenerating] = useState(false);
  const [copiedPost, setCopiedPost] = useState(false);
  const [composerGroupId, setComposerGroupId] = useState('');
  const [composerPlatform, setComposerPlatform] = useState('facebook');

  // Scheduling state
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [scheduling, setScheduling] = useState(false);

  // Planner + Library state
  const [plannerPosts, setPlannerPosts] = useState<any[]>([]);
  const [libraryPosts, setLibraryPosts] = useState<any[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);

  // Engage / reply-assist state
  const [replyComment, setReplyComment] = useState('');
  const [replyGroupName, setReplyGroupName] = useState('');
  const [replyTone, setReplyTone] = useState('warm');
  const [replyIntent, setReplyIntent] = useState('helpful');
  const [replyOptions, setReplyOptions] = useState<string[]>([]);
  const [replyLoading, setReplyLoading] = useState(false);

  const fetchGroups = useCallback(async () => {
    try {
      const res = await fetch('/api/community-groups');
      if (res.ok) {
        const data = await res.json();
        setSavedGroups(data?.groups ?? []);
      }
    } catch {
      // silent fail
    }
  }, []);

  const fetchPosts = useCallback(async () => {
    setPostsLoading(true);
    try {
      const [schedRes, libRes] = await Promise.all([
        fetch('/api/community-groups/posts?status=scheduled'),
        fetch('/api/community-groups/posts?status=library'),
      ]);
      if (schedRes.ok) {
        const d = await schedRes.json();
        setPlannerPosts(d?.posts ?? []);
      }
      if (libRes.ok) {
        const d = await libRes.json();
        setLibraryPosts(d?.posts ?? []);
      }
    } catch {
      // silent fail
    } finally {
      setPostsLoading(false);
    }
  }, []);

  useEffect(() => { fetchGroups(); fetchPosts(); }, [fetchGroups, fetchPosts]);

  // When a saved group is picked in the composer, prefill audience/type/platform
  const selectComposerGroup = (groupId: string) => {
    setComposerGroupId(groupId);
    if (!groupId) { setComposerPlatform('facebook'); return; }
    const g = savedGroups.find((x) => x.id === groupId);
    if (!g) return;
    setComposerPlatform(g.platform === 'linkedin' ? 'linkedin' : g.platform === 'facebook' ? 'facebook' : 'other');
    const map = g.category ? CATEGORY_AUDIENCE_MAP[g.category] : undefined;
    if (map) {
      setGroupContext(map.context);
      setPostType(map.postType);
    }
  };

  const copyText = (text: string, label = 'Copied to clipboard!') => {
    navigator.clipboard.writeText(text);
    toast.success(label);
  };

  const composerGroup = savedGroups.find((x) => x.id === composerGroupId);
  const composerPlatformKey = composerPlatform === 'linkedin' ? 'linkedin' : composerPlatform === 'facebook' ? 'facebook' : 'other';

  const schedulePost = async () => {
    if (!generatedPost.trim()) { toast.error('Generate a post first'); return; }
    if (!scheduleDate) { toast.error('Pick a date'); return; }
    setScheduling(true);
    try {
      const when = new Date(`${scheduleDate}T${scheduleTime || getBestTime(composerPlatformKey).suggestTime}:00`);
      const res = await fetch('/api/community-groups/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId: composerGroupId || null,
          groupName: composerGroup?.name || null,
          platform: composerPlatformKey,
          content: generatedPost,
          postType,
          status: 'scheduled',
          scheduledFor: when.toISOString(),
        }),
      });
      if (res.ok) {
        toast.success('Post scheduled to your planner!');
        setShowSchedule(false);
        setScheduleDate(''); setScheduleTime('');
        fetchPosts();
        setActiveTab('planner');
      } else {
        toast.error('Could not schedule post');
      }
    } catch {
      toast.error('Could not schedule post');
    } finally {
      setScheduling(false);
    }
  };

  const saveToLibrary = async () => {
    if (!generatedPost.trim()) { toast.error('Generate a post first'); return; }
    try {
      const res = await fetch('/api/community-groups/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupName: composerGroup?.name || null,
          platform: composerPlatformKey,
          content: generatedPost,
          postType,
          status: 'library',
        }),
      });
      if (res.ok) {
        toast.success('Saved to your reusable library!');
        fetchPosts();
      } else {
        toast.error('Could not save');
      }
    } catch {
      toast.error('Could not save');
    }
  };

  const markPostPosted = async (id: string) => {
    try {
      await fetch(`/api/community-groups/posts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'posted' }),
      });
      toast.success('Marked as posted \u2014 nice work!');
      fetchPosts();
    } catch {
      toast.error('Could not update');
    }
  };

  const deletePost = async (id: string) => {
    try {
      await fetch(`/api/community-groups/posts/${id}`, { method: 'DELETE' });
      toast.success('Removed');
      fetchPosts();
    } catch {
      toast.error('Could not remove');
    }
  };

  const generateReply = async () => {
    if (!replyComment.trim()) { toast.error('Paste the comment or question first'); return; }
    setReplyLoading(true);
    setReplyOptions([]);
    try {
      const res = await fetch('/api/ai-automate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'draft_reply',
          comment: replyComment,
          groupName: replyGroupName,
          tone: replyTone,
          intent: replyIntent,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setReplyOptions(data?.options ?? []);
        toast.success('Reply drafts ready!');
      } else {
        toast.error('Could not draft replies');
      }
    } catch {
      toast.error('Could not draft replies');
    } finally {
      setReplyLoading(false);
    }
  };

  const composeForGroup = (g: SavedGroup) => {
    selectComposerGroup(g.id);
    setActiveTab('composer');
  };

  const saveGroup = async () => {
    if (!newGroup.name.trim()) {
      toast.error('Group name is required');
      return;
    }
    try {
      const res = await fetch('/api/community-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newGroup.name,
          platform: newGroup.platform,
          url: newGroup.url || null,
          category: newGroup.category || null,
          memberCount: newGroup.memberCount ? parseInt(newGroup.memberCount) : null,
        }),
      });
      if (res.ok) {
        toast.success('Group saved!');
        setNewGroup({ name: '', platform: 'facebook', url: '', category: '', memberCount: '' });
        setShowAddForm(false);
        fetchGroups();
      }
    } catch {
      toast.error('Failed to save group');
    }
  };

  const togglePosted = async (groupId: string, currentPosted: boolean) => {
    try {
      await fetch(`/api/community-groups/${groupId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ posted: !currentPosted }),
      });
      fetchGroups();
      toast.success(!currentPosted ? 'Marked as posted!' : 'Unmarked');
    } catch {
      toast.error('Failed to update');
    }
  };

  const generateAIPost = async () => {
    setGenerating(true);
    try {
      const res = await fetch('/api/ai-automate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_post',
          postType,
          groupContext,
          groupName: composerGroup?.name || null,
          platform: composerPlatformKey,
          length: postLength,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setGeneratedPost(data?.post || '');
        toast.success('Post generated with your profile data!');
      } else {
        toast.error('Generation failed. Please try again.');
      }
    } catch {
      toast.error('Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const copyPost = () => {
    navigator.clipboard.writeText(generatedPost);
    setCopiedPost(true);
    toast.success('Post copied to clipboard!');
    setTimeout(() => setCopiedPost(false), 2000);
  };

  const discoverGroups = async () => {
    if (!discoveryCity.trim()) {
      toast.error('Please enter your city or area');
      return;
    }
    setDiscovering(true);
    setDiscoveredGroups([]);
    try {
      const res = await fetch('/api/community-groups/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: discoveryCity,
          state: discoveryState,
          platform: discoveryPlatform,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setDiscoveredGroups(data?.groups || []);
        toast.success(`Found ${data?.groups?.length || 0} group suggestions!`);
      } else {
        toast.error('Discovery failed. Please try again.');
      }
    } catch {
      toast.error('Discovery failed.');
    } finally {
      setDiscovering(false);
    }
  };

  const saveDiscoveredGroup = async (group: any) => {
    const groupKey = group.name;
    setSavingGroupId(groupKey);
    try {
      const res = await fetch('/api/community-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: group.name,
          platform: group.platform || discoveryPlatform,
          url: group.searchUrl || null,
          category: group.category || null,
          memberCount: null,
        }),
      });
      if (res.ok) {
        toast.success(`"${group.name}" saved to your groups!`);
        fetchGroups();
      }
    } catch {
      toast.error('Failed to save group');
    } finally {
      setSavingGroupId(null);
    }
  };

  const generateSearchQueries = () => {
    if (!city.trim()) return [];
    const platformMap: Record<string, string> = {
      facebook: 'site:facebook.com/groups',
      linkedin: 'site:linkedin.com/groups',
      meetup: 'site:meetup.com',
      reddit: 'site:reddit.com/r',
    };
    const prefix = platformMap[platform] || '';
    return [
      `${prefix} "${city}" therapist referral`,
      `${prefix} "${city}" mental health`,
      `${prefix} "${city}" moms group`,
      `${prefix} "${city}" counselor networking`,
      `${prefix} "${city}" nurse practitioner`,
    ];
  };

  return (
    <div className="space-y-6">
      <ToolHeader
        title="Community Groups"
        description="Discover local groups for referrals, generate AI-personalized intro posts, and track your outreach."
        icon={MessageSquare}
        tourId="community-groups"
        learnHref="/learning"
        learnLabel="Learn how community groups drive referrals"
        eduSlug="community-groups"
      />

      {/* Shared "here's what we know about you" + paste-to-enrich card. Posts are
          personalized from this profile data. */}
      <div data-coach="cg-profile">
        <ProfileGapCard copy={COMMUNITY_GAP_COPY} className="mb-4" />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full flex flex-wrap h-auto justify-start gap-1" data-coach="cg-tabs">
          <TabsTrigger value="discover"><Compass className="w-3.5 h-3.5 mr-1" /> Discover</TabsTrigger>
          <TabsTrigger value="saved"><Users className="w-3.5 h-3.5 mr-1" /> My Groups ({savedGroups.length})</TabsTrigger>
          <TabsTrigger value="composer">
            <Sparkles className="w-3.5 h-3.5 mr-1" /> Composer
          </TabsTrigger>
          <TabsTrigger value="planner">
            <Calendar className="w-3.5 h-3.5 mr-1" /> Planner{plannerPosts.length > 0 ? ` (${plannerPosts.length})` : ''}
          </TabsTrigger>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className={`inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${(activeTab === 'engage' || activeTab === 'gbp-posts') ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                <MoreHorizontal className="w-3.5 h-3.5 mr-1" /> More
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => setActiveTab('engage')}>
                <Reply className="w-3.5 h-3.5 mr-2" /> Engage &amp; Reply
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setActiveTab('gbp-posts')}>
                <TrendingUp className="w-3.5 h-3.5 mr-2" /> Google Business Posts
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TabsList>

        {/* Discover Tab */}
        <TabsContent value="discover" className="space-y-4 mt-4">
          {/* AI-Powered Discovery */}
          <Card className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/20 dark:to-teal-950/20 border-emerald-200 dark:border-emerald-900">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-emerald-600" />
                <div>
                  <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">AI-Powered Group Discovery</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">AI analyzes your specialties, location, and practice type to recommend the most valuable groups for referrals and visibility.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" /> Discover Groups with AI
              </CardTitle>
              <CardDescription>
                Enter your city and platform. AI will suggest specific groups tailored to your PMHNP practice, with reasons why each group is valuable.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-4 gap-3">
                <div className="md:col-span-2 space-y-1">
                  <Label>City</Label>
                  <Input placeholder="e.g., Chicago" value={discoveryCity} onChange={(e: any) => setDiscoveryCity(e?.target?.value ?? '')} />
                </div>
                <div className="space-y-1">
                  <Label>State (optional)</Label>
                  <Input placeholder="e.g., IL" value={discoveryState} onChange={(e: any) => setDiscoveryState(e?.target?.value ?? '')} />
                </div>
                <div className="space-y-1">
                  <Label>Platform</Label>
                  <Select value={discoveryPlatform} onValueChange={setDiscoveryPlatform}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="facebook">Facebook</SelectItem>
                      <SelectItem value="linkedin">LinkedIn</SelectItem>
                      <SelectItem value="meetup">Meetup</SelectItem>
                      <SelectItem value="reddit">Reddit</SelectItem>
                      <SelectItem value="nextdoor">Nextdoor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button onClick={discoverGroups} disabled={discovering} className="w-full">
                {discovering ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing your area and specialties...</>
                ) : (
                  <><Compass className="w-4 h-4 mr-2" /> Discover Groups for My Practice</>
                )}
              </Button>

              {discoveredGroups.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium">Search Ideas ({discoveredGroups.length})</h4>
                    <Badge variant="outline" className="text-xs">
                      <MapPin className="w-3 h-3 mr-1" /> {discoveryCity}{discoveryState ? `, ${discoveryState}` : ''}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground -mt-1 leading-relaxed">
                    These are suggested searches, not verified listings. Tap <span className="font-medium">Find</span> to search {discoveryPlatform === 'facebook' ? 'Facebook' : discoveryPlatform === 'linkedin' ? 'LinkedIn' : 'the web'} and confirm the group exists before you join or save it.
                  </p>
                  {discoveredGroups.map((g: any, i: number) => (
                    <Card key={i} className="overflow-hidden">
                      <CardContent className="pt-4 pb-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                {(g.platform || discoveryPlatform) === 'facebook' ? <Facebook className="w-3.5 h-3.5 text-primary" /> :
                                 (g.platform || discoveryPlatform) === 'linkedin' ? <Linkedin className="w-3.5 h-3.5 text-primary" /> :
                                 <Globe className="w-3.5 h-3.5 text-primary" />}
                              </div>
                              <p className="font-medium text-sm">{g.name}</p>
                              {g.category && <Badge variant="secondary" className="text-[10px] h-5">{g.category}</Badge>}
                            </div>
                            {g.sizeHint && (
                              <p className="text-xs text-muted-foreground mt-1 ml-9">
                                {g.sizeHint}
                              </p>
                            )}
                            {g.searchQuery && (
                              <p className="text-[11px] text-muted-foreground mt-1 ml-9">
                                <span className="font-medium text-foreground">Search:</span> “{g.searchQuery}”
                              </p>
                            )}
                            {g.reason && (
                              <p className="text-xs text-muted-foreground mt-1.5 ml-9 leading-relaxed">
                                <span className="font-medium text-foreground">Why join:</span> {g.reason}
                              </p>
                            )}
                            {g.postIdea && (
                              <p className="text-xs text-blue-600 dark:text-blue-400 mt-1 ml-9">
                                <Lightbulb className="w-3 h-3 inline mr-1" />
                                <span className="font-medium">First post idea:</span> {g.postIdea}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-col gap-1.5 flex-shrink-0">
                            <Button
                              size="sm"
                              onClick={() => saveDiscoveredGroup(g)}
                              disabled={savingGroupId === g.name}
                              className="text-xs"
                            >
                              {savingGroupId === g.name ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <BookmarkPlus className="w-3 h-3 mr-1" />
                              )}
                              Save
                            </Button>
                            {g.searchUrl && (
                              <a href={g.searchUrl} target="_blank" rel="noopener noreferrer">
                                <Button variant="outline" size="sm" className="text-xs w-full">
                                  <Search className="w-3 h-3 mr-1" /> Find
                                </Button>
                              </a>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </motion.div>
              )}
            </CardContent>
          </Card>

          {/* Manual search fallback */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Search className="w-4 h-4 text-muted-foreground" /> Manual Search Queries
              </CardTitle>
              <CardDescription className="text-xs">
                Prefer to search yourself? Enter your city below for ready-made Google search links.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid md:grid-cols-3 gap-3">
                <div className="md:col-span-2 space-y-1">
                  <Input placeholder="e.g., Chicago, IL" value={city} onChange={(e: any) => setCity(e?.target?.value ?? '')} className="text-sm" />
                </div>
                <div className="space-y-1">
                  <Select value={platform} onValueChange={setPlatform}>
                    <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="facebook">Facebook</SelectItem>
                      <SelectItem value="linkedin">LinkedIn</SelectItem>
                      <SelectItem value="meetup">Meetup</SelectItem>
                      <SelectItem value="reddit">Reddit</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {city.trim() && (
                <div className="space-y-1.5">
                  {generateSearchQueries().map((q, i) => (
                    <a key={i} href={`https://www.google.com/search?q=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2 rounded-lg border hover:bg-accent transition-colors text-xs">
                      <Search className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                      <span className="flex-1 font-mono">{q}</span>
                      <ExternalLink className="w-3 h-3 text-muted-foreground" />
                    </a>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900">
            <CardContent className="pt-4">
              <div className="flex gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-amber-800 dark:text-amber-300 mb-1">Compliance Reminder</p>
                  <p className="text-amber-700 dark:text-amber-400">
                    Always read group rules before posting. Never share patient information. Keep posts educational
                    and professional—avoid sounding overly promotional.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gbp-posts" className="space-y-4 mt-4">
          <GoogleReadinessGate context="gbp" />
          <GbpEasy />
          <GbpPostsClient />
        </TabsContent>
        {/* Saved Groups Tab */}
        <TabsContent value="saved" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">Your Saved Groups</h3>
            <Button size="sm" onClick={() => setShowAddForm(!showAddForm)}>
              <Plus className="w-4 h-4 mr-1" /> Add Group
            </Button>
          </div>

          {showAddForm && (
            <Card>
              <CardContent className="pt-4 space-y-3">
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Group Name</Label>
                    <Input placeholder="Chicago Therapists Network" value={newGroup.name} onChange={(e: any) => setNewGroup({ ...newGroup, name: e?.target?.value ?? '' })} />
                  </div>
                  <div className="space-y-1">
                    <Label>Platform</Label>
                    <Select value={newGroup.platform} onValueChange={(v) => setNewGroup({ ...newGroup, platform: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="facebook">Facebook</SelectItem>
                        <SelectItem value="linkedin">LinkedIn</SelectItem>
                        <SelectItem value="meetup">Meetup</SelectItem>
                        <SelectItem value="reddit">Reddit</SelectItem>
                        <SelectItem value="nextdoor">Nextdoor</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label>URL (optional)</Label>
                    <Input placeholder="https://..." value={newGroup.url} onChange={(e: any) => setNewGroup({ ...newGroup, url: e?.target?.value ?? '' })} />
                  </div>
                  <div className="space-y-1">
                    <Label>Category (optional)</Label>
                    <Input placeholder="Referral, Community" value={newGroup.category} onChange={(e: any) => setNewGroup({ ...newGroup, category: e?.target?.value ?? '' })} />
                  </div>
                  <div className="space-y-1">
                    <Label>Members (optional)</Label>
                    <Input type="number" placeholder="500" value={newGroup.memberCount} onChange={(e: any) => setNewGroup({ ...newGroup, memberCount: e?.target?.value ?? '' })} />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={saveGroup}>Save Group</Button>
                  <Button variant="ghost" onClick={() => setShowAddForm(false)}>Cancel</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {savedGroups.length === 0 ? (
            <FirstTimeExperience
              icon={Users}
              iconBg="bg-purple-100"
              iconColor="text-purple-700"
              title="Join Communities Where Your Referral Partners Are"
              whatDescription="Find Facebook groups, LinkedIn communities, and Reddit forums where therapists, PCPs, and other providers hang out. Build visibility by participating in professional discussions."
              communityCounter="890+"
              communityCounterLabel="community groups discovered"
              socialProofStat="3x more visibility"
              socialProofLabel="from consistent group participation"
              ctaLabel="Discover Groups"
              onCtaClick={() => { setActiveTab('discover'); }}
              quickSteps={[
                { icon: Search, label: 'AI Discovery', description: 'Enter your specialty and we find relevant professional groups on Facebook, LinkedIn, and Reddit' },
                { icon: MessageSquare, label: 'Post Composer', description: 'AI writes introduction posts and value posts tailored to each group\'s tone' },
                { icon: BookmarkPlus, label: 'Track Engagement', description: 'Save groups and track your participation strategy' },
              ]}
              timeEstimate="~1 minute to discover groups in your area"
            />
          ) : (
            <div className="space-y-2">
              {savedGroups.map((g) => (
                <Card key={g.id}>
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                          {g.platform === 'facebook' ? <Facebook className="w-4 h-4 text-primary" /> : <Globe className="w-4 h-4 text-primary" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-sm">{g.name}</p>
                            {g.posted && <Badge className="text-[10px] h-5 bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400">Posted</Badge>}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="capitalize">{g.platform}</span>
                            {g.memberCount && <span>· {g.memberCount.toLocaleString()} members</span>}
                            {g.category && <span>· {g.category}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {g.url && (
                          <a href={g.url} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="sm"><ExternalLink className="w-3.5 h-3.5" /></Button>
                          </a>
                        )}
                        <Button variant="outline" size="sm" onClick={() => composeForGroup(g)}>
                          <Sparkles className="w-3.5 h-3.5 mr-1" /> Compose
                        </Button>
                        <Button
                          variant={g.posted ? 'outline' : 'default'}
                          size="sm"
                          onClick={() => togglePosted(g.id, g.posted)}
                        >
                          {g.posted ? 'Undo Post' : 'Mark Posted'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* AI Post Composer Tab */}
        <TabsContent value="composer" className="space-y-4 mt-4">
          <Card className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-950/20 dark:to-blue-950/20 border-purple-200 dark:border-purple-900">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                <div>
                  <p className="text-sm font-medium text-purple-800 dark:text-purple-300">AI-Powered Post Composer</p>
                  <p className="text-xs text-purple-600 dark:text-purple-400">Posts are automatically personalized with your name, specialties, insurance, and contact info from your profile.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-primary" /> Generate a Post
              </CardTitle>
              <CardDescription>
                Choose the type, group audience, and length. AI will write a personalized post using your profile data.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label>Post to which group?</Label>
                <Select value={composerGroupId || 'generic'} onValueChange={(v) => selectComposerGroup(v === 'generic' ? '' : v)}>
                  <SelectTrigger><SelectValue placeholder="Choose a saved group" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="generic">Generic post (no specific group)</SelectItem>
                    {savedGroups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name} · {g.platform}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {composerGroup ? (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    Tailoring for <span className="font-medium">{composerGroup.name}</span> · best times: {getBestTime(composerPlatformKey).windows}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Pick a saved group to auto-tune the audience, tone, and platform — or leave generic. Don’t see it? Save one from the Discover or My Groups tab.
                  </p>
                )}
              </div>
              <div className="grid md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label>Post Type</Label>
                  <Select value={postType} onValueChange={setPostType}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {POST_TYPES.map(pt => (
                        <SelectItem key={pt.value} value={pt.value}>
                          {pt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{POST_TYPES.find(p => p.value === postType)?.desc}</p>
                </div>
                <div className="space-y-1">
                  <Label>Group Audience</Label>
                  <Select value={groupContext} onValueChange={setGroupContext}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {GROUP_TYPES.map(gt => (
                        <SelectItem key={gt.value} value={gt.value}>{gt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Length</Label>
                  <Select value={postLength} onValueChange={setPostLength}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="short">Short (~50 words)</SelectItem>
                      <SelectItem value="medium">Medium (~100 words)</SelectItem>
                      <SelectItem value="long">Long (~200 words)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button onClick={generateAIPost} disabled={generating} className="w-full">
                {generating ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating personalized post...</>
                ) : (
                  <><Sparkles className="w-4 h-4 mr-2" /> Generate with AI</>
                )}
              </Button>

              {generatedPost && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Your Generated Post (edit if needed)</Label>
                    <Textarea
                      value={generatedPost}
                      onChange={(e: any) => setGeneratedPost(e?.target?.value ?? '')}
                      rows={10}
                      className="text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button onClick={copyPost} className="flex-1 min-w-[120px]">
                      {copiedPost ? (
                        <><CheckCircle2 className="w-4 h-4 mr-2" /> Copied!</>
                      ) : (
                        <><Copy className="w-4 h-4 mr-2" /> Copy</>
                      )}
                    </Button>
                    <Button variant="outline" onClick={() => setShowSchedule(!showSchedule)}>
                      <CalendarPlus className="w-4 h-4 mr-1" /> Schedule
                    </Button>
                    <Button variant="outline" onClick={saveToLibrary}>
                      <Library className="w-4 h-4 mr-1" /> Save to Library
                    </Button>
                    <Button variant="outline" onClick={generateAIPost} disabled={generating}>
                      <RefreshCw className={`w-4 h-4 mr-1 ${generating ? 'animate-spin' : ''}`} /> Regenerate
                    </Button>
                  </div>

                  {showSchedule && (
                    <Card className="bg-muted/40">
                      <CardContent className="pt-4 space-y-3">
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <Calendar className="w-4 h-4 text-primary" /> Schedule this post
                        </div>
                        <p className="text-xs text-muted-foreground">
                          We’ll save it to your Planner and remind you — then it’s one tap to copy and open the group. Best window for {getBestTime(composerPlatformKey).label}: <span className="font-medium">{getBestTime(composerPlatformKey).windows}</span>.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label>Date</Label>
                            <Input type="date" value={scheduleDate} onChange={(e: any) => setScheduleDate(e?.target?.value ?? '')} />
                          </div>
                          <div className="space-y-1">
                            <Label>Time</Label>
                            <Input type="time" value={scheduleTime} onChange={(e: any) => setScheduleTime(e?.target?.value ?? '')} placeholder={getBestTime(composerPlatformKey).suggestTime} />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button data-agent-send onClick={schedulePost} disabled={scheduling} className="flex-1">
                            {scheduling ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Scheduling...</> : <><CalendarPlus className="w-4 h-4 mr-2" /> Add to Planner</>}
                          </Button>
                          <Button variant="ghost" onClick={() => setShowSchedule(false)}>Cancel</Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </motion.div>
              )}

              <Card className="bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900">
                <CardContent className="pt-4">
                  <div className="flex gap-3">
                    <Lightbulb className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium text-blue-800 dark:text-blue-300 mb-1">Posting Tips</p>
                      <ul className="text-blue-700 dark:text-blue-400 space-y-1 text-xs">
                        <li>• Read group rules first—some prohibit self-promotion</li>
                        <li>• Lead with value (offer help) before asking for referrals</li>
                        <li>• Respond to every comment to boost engagement</li>
                        <li>• Post during weekday mornings for best visibility</li>
                        <li>• Try different post types: intros for new groups, value posts for established ones</li>
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </TabsContent>
        {/* Planner Tab */}
        <TabsContent value="planner" className="space-y-4 mt-4">
          <Card className="bg-gradient-to-r from-sky-50 to-indigo-50 dark:from-sky-950/20 dark:to-indigo-950/20 border-sky-200 dark:border-sky-900">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-start gap-2">
                <Calendar className="w-5 h-5 text-sky-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-sky-800 dark:text-sky-300">Your posting planner</p>
                  <p className="text-xs text-sky-600 dark:text-sky-400">Stage posts ahead of time. When each one is due, we remind you — then it’s one tap to copy the text and open the group. You stay in full control of what actually gets posted.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {plannerPosts.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                  <CalendarPlus className="w-6 h-6 text-primary" />
                </div>
                <p className="font-medium">No posts scheduled yet</p>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">Head to the Composer, generate a post for one of your groups, and tap <span className="font-medium">Schedule</span> to line it up here.</p>
                <Button onClick={() => setActiveTab('composer')}><Sparkles className="w-4 h-4 mr-2" /> Open Composer</Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {plannerPosts.map((p) => {
                const g = savedGroups.find((x) => x.id === p.groupId);
                const openUrl = g?.url || platformSearchUrl(p.platform, p.groupName || '');
                return (
                  <Card key={p.id}>
                    <CardContent className="pt-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                            {p.platform === 'facebook' ? <Facebook className="w-4 h-4 text-primary" /> : p.platform === 'linkedin' ? <Globe className="w-4 h-4 text-primary" /> : <MessageSquare className="w-4 h-4 text-primary" />}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{p.groupName || 'General post'}</p>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Clock className="w-3 h-3" /> {formatSchedule(p.scheduledFor)}
                            </div>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] h-5 capitalize flex-shrink-0">{p.postType || 'post'}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap line-clamp-4 bg-muted/40 rounded-md p-3">{p.content}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => copyText(p.content, 'Post copied — paste it into the group')}>
                          <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                        </Button>
                        <a href={openUrl} target="_blank" rel="noopener noreferrer">
                          <Button size="sm" variant="outline"><ExternalLink className="w-3.5 h-3.5 mr-1" /> Open Group</Button>
                        </a>
                        <Button size="sm" variant="outline" onClick={() => markPostPosted(p.id)}>
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Mark Posted
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => deletePost(p.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          <Card className="bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900">
            <CardContent className="pt-4">
              <div className="flex gap-3">
                <Clock className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-blue-800 dark:text-blue-300 mb-1">Best times to post</p>
                  <ul className="text-blue-700 dark:text-blue-400 space-y-1 text-xs">
                    <li>Facebook — {BEST_TIMES.facebook.windows}</li>
                    <li>LinkedIn — {BEST_TIMES.linkedin.windows}</li>
                    <li>Space posts a few days apart in the same group so you don’t look spammy.</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Engage Tab */}
        <TabsContent value="engage" className="space-y-4 mt-4">
          <Card className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border-amber-200 dark:border-amber-900">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-start gap-2">
                <Reply className="w-5 h-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-300">Reply &amp; engagement assist</p>
                  <p className="text-xs text-amber-600 dark:text-amber-400">Replying to comments is what builds trust and referrals. Paste a comment or question, and AI drafts on-brand, HIPAA-safe replies you can edit and post.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2"><Reply className="w-5 h-5 text-primary" /> Draft a reply</CardTitle>
              <CardDescription>Paste what someone wrote in a group. We’ll never include diagnoses or specific medical advice — just warm, professional engagement.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label>Their comment or question</Label>
                <Textarea rows={3} placeholder="e.g. My teen has been really anxious lately and I don’t know where to start..." value={replyComment} onChange={(e: any) => setReplyComment(e?.target?.value ?? '')} />
              </div>
              <div className="grid md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label>Group (optional)</Label>
                  <Input placeholder="Chicago Parents" value={replyGroupName} onChange={(e: any) => setReplyGroupName(e?.target?.value ?? '')} />
                </div>
                <div className="space-y-1">
                  <Label>Tone</Label>
                  <Select value={replyTone} onValueChange={setReplyTone}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="warm">Warm &amp; supportive</SelectItem>
                      <SelectItem value="professional">Professional</SelectItem>
                      <SelectItem value="concise">Short &amp; friendly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Goal</Label>
                  <Select value={replyIntent} onValueChange={setReplyIntent}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="helpful">Just be helpful</SelectItem>
                      <SelectItem value="invite">Gently invite to connect</SelectItem>
                      <SelectItem value="resource">Offer a resource</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={generateReply} disabled={replyLoading} className="w-full">
                {replyLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Drafting replies...</> : <><Sparkles className="w-4 h-4 mr-2" /> Draft replies</>}
              </Button>

              {replyOptions.length > 0 && (
                <div className="space-y-3">
                  {replyOptions.map((opt, i) => (
                    <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                      <Card className="bg-muted/30">
                        <CardContent className="pt-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <Badge variant="outline" className="text-[10px] h-5">Option {i + 1}</Badge>
                            <Button size="sm" variant="ghost" onClick={() => copyText(opt, 'Reply copied!')}><Copy className="w-3.5 h-3.5 mr-1" /> Copy</Button>
                          </div>
                          <p className="text-sm whitespace-pre-wrap">{opt}</p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2"><Library className="w-5 h-5 text-primary" /> Your value-post library</CardTitle>
              <CardDescription>Reusable posts you saved from the Composer. Copy one into any group when you want to add value.</CardDescription>
            </CardHeader>
            <CardContent>
              {libraryPosts.length === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <Library className="w-8 h-8 text-muted-foreground mx-auto" />
                  <p className="text-sm text-muted-foreground">No saved posts yet. In the Composer, tap <span className="font-medium">Save to Library</span> to build a reusable set.</p>
                  <Button variant="outline" size="sm" onClick={() => setActiveTab('composer')}><Sparkles className="w-4 h-4 mr-1" /> Open Composer</Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {libraryPosts.map((p) => (
                    <Card key={p.id} className="bg-muted/30">
                      <CardContent className="pt-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-[10px] h-5 capitalize">{p.postType || 'post'}</Badge>
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" onClick={() => copyText(p.content, 'Copied!')}><Copy className="w-3.5 h-3.5 mr-1" /> Copy</Button>
                            <Button size="sm" variant="ghost" onClick={() => deletePost(p.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap line-clamp-4">{p.content}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}