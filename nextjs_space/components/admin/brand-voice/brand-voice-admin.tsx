'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bot, Plus, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ACCENT, api, errorText, MODE_LABEL, type AgentPayload, type AgentSummary, type Setup } from './api';
import { SettingsTab } from './settings-tab';
import { ChannelsTab } from './channels-tab';
import { KnowledgeTab } from './knowledge-tab';
import { PlaygroundTab } from './playground-tab';
import { InboxTab } from './inbox-tab';
import { ActivityTab } from './activity-tab';

const TABS = ['inbox', 'playground', 'knowledge', 'channels', 'settings', 'activity'] as const;
type Tab = (typeof TABS)[number];

export function BrandVoiceAdmin({ initialAgentId, initialConversationId }: { initialAgentId?: string; initialConversationId?: string }) {
  const [agents, setAgents] = useState<AgentSummary[] | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialAgentId || null);
  const [payload, setPayload] = useState<AgentPayload | null>(null);
  const [tab, setTab] = useState<Tab>('inbox');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPractice, setNewPractice] = useState('');
  const [creating, setCreating] = useState(false);

  const loadAgents = useCallback(async () => {
    try {
      const data = await api<{ agents: AgentSummary[]; setup: Setup }>('/api/admin/brand-voice/agents');
      setAgents(data.agents);
      setSetup(data.setup);
      setSelectedId((current) => (current && data.agents.some((a) => a.id === current) ? current : data.agents[0]?.id ?? null));
    } catch (error) {
      toast.error(errorText(error));
      setAgents([]);
    }
  }, []);

  const loadAgent = useCallback(async (id: string) => {
    try {
      setPayload(await api<AgentPayload>(`/api/admin/brand-voice/agents/${id}`));
    } catch (error) {
      toast.error(errorText(error));
    }
  }, []);

  useEffect(() => { loadAgents(); }, [loadAgents]);
  useEffect(() => {
    if (!selectedId) { setPayload(null); return; }
    setPayload((p) => (p && p.agent.id === selectedId ? p : null));
    loadAgent(selectedId);
    const url = new URL(window.location.href);
    if (url.searchParams.get('agent') !== selectedId) {
      url.searchParams.set('agent', selectedId);
      url.searchParams.delete('conversation');
      window.history.replaceState(null, '', url.toString());
    }
  }, [selectedId, loadAgent]);

  const refresh = useCallback(async () => {
    if (selectedId) await loadAgent(selectedId);
    await loadAgents();
  }, [selectedId, loadAgent, loadAgents]);

  async function createAgent() {
    setCreating(true);
    try {
      const { id } = await api<{ id: string }>('/api/admin/brand-voice/agents', { json: { name: newName, practiceName: newPractice } });
      toast.success('Agent created. Add knowledge and a channel next.');
      setCreateOpen(false);
      setNewName(''); setNewPractice('');
      setSelectedId(id);
      setTab('knowledge');
      await loadAgents();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setCreating(false);
    }
  }

  const agent = payload?.agent;
  const attention = (payload?.stats.byStatus.urgent || 0) + (payload?.stats.byStatus.needs_human || 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="h-6 w-6" style={{ color: ACCENT }} aria-hidden />
            <h1 className="text-2xl font-semibold" style={{ color: ACCENT }}>Brand Voice Agent</h1>
            <Badge variant="secondary">Future roadmap · admin only</Badge>
          </div>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">
            Answers website chat, Facebook Messenger and Instagram DMs in the practice&apos;s voice, using only the knowledge you approve.
            Safety messages are routed first, clinical questions are never answered, and anything uncertain goes to a person.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} style={{ backgroundColor: ACCENT }} className="text-white">
          <Plus className="mr-1 h-4 w-4" /> New agent
        </Button>
      </header>

      {setup && (!setup.ai || !setup.metaAppSecret || !setup.metaVerifyToken) && (
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            {!setup.ai && <p>The AI key is not configured, so replies cannot be generated.</p>}
            {(!setup.metaAppSecret || !setup.metaVerifyToken) && (
              <p>Facebook and Instagram are not configured yet (the Meta app secret and verify token are missing). Website chat works without them. See the Channels tab.</p>
            )}
          </div>
        </div>
      )}

      {agents === null ? (
        <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">Loading agents…</div>
      ) : agents.length === 0 ? (
        <div className="rounded-xl border bg-white p-8 text-center shadow-sm">
          <Bot className="mx-auto h-10 w-10 text-slate-300" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold">No agents yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Create one agent per practice. It starts in Drafts mode, so nothing is sent until someone approves it.</p>
          <Button className="mt-4 text-white" style={{ backgroundColor: ACCENT }} onClick={() => setCreateOpen(true)}>Create the first agent</Button>
        </div>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Agents">
            {agents.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedId(a.id)}
                className={`min-w-[200px] rounded-xl border bg-white p-3 text-left shadow-sm transition ${a.id === selectedId ? 'ring-2' : 'hover:border-slate-300'}`}
                style={a.id === selectedId ? { borderColor: ACCENT, boxShadow: `0 0 0 1px ${ACCENT}` } : undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{a.name}</span>
                  {a.needsAttention > 0 && <Badge variant="destructive">{a.needsAttention}</Badge>}
                </div>
                <div className="mt-1 truncate text-xs text-slate-500">{a.practiceName}</div>
                <div className="mt-2 text-xs text-slate-600">{MODE_LABEL[a.mode] || a.mode} · {a._count.channels} channel{a._count.channels === 1 ? '' : 's'} · {a._count.sources} source{a._count.sources === 1 ? '' : 's'}</div>
              </button>
            ))}
          </div>

          {!agent ? (
            <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">Loading agent…</div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Mode" value={MODE_LABEL[agent.mode]} hint={agent.voiceApproved ? 'Voice approved' : 'Voice not approved yet'} />
                <Stat label="Bot replies this month" value={`${payload.stats.monthlyUsed} / ${agent.monthlyReplyCap}`} hint="Stops and hands off at the cap" />
                <Stat label="Needs attention" value={String(attention)} hint={`${payload.stats.byStatus.urgent || 0} urgent`} danger={attention > 0} />
                <Stat label="Channels" value={String(agent.channels.length)} hint={`${agent.sources.length} knowledge sources`} />
              </div>

              <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
                <TabsList className="flex h-auto flex-wrap justify-start">
                  <TabsTrigger value="inbox">Inbox{attention > 0 ? ` (${attention})` : ''}</TabsTrigger>
                  <TabsTrigger value="playground">Playground</TabsTrigger>
                  <TabsTrigger value="knowledge">Knowledge</TabsTrigger>
                  <TabsTrigger value="channels">Channels</TabsTrigger>
                  <TabsTrigger value="settings">Voice &amp; rules</TabsTrigger>
                  <TabsTrigger value="activity">Activity</TabsTrigger>
                </TabsList>
                <TabsContent value="inbox" className="mt-4">
                  <InboxTab agentId={agent.id} initialConversationId={initialConversationId} onChanged={refresh} />
                </TabsContent>
                <TabsContent value="playground" className="mt-4">
                  <PlaygroundTab agent={agent} />
                </TabsContent>
                <TabsContent value="knowledge" className="mt-4">
                  <KnowledgeTab agent={agent} onChanged={refresh} />
                </TabsContent>
                <TabsContent value="channels" className="mt-4">
                  <ChannelsTab agent={agent} setup={payload.setup} onChanged={refresh} />
                </TabsContent>
                <TabsContent value="settings" className="mt-4">
                  <SettingsTab key={agent.id} agent={agent} onChanged={refresh} onDeleted={async () => { setSelectedId(null); setPayload(null); await loadAgents(); }} />
                </TabsContent>
                <TabsContent value="activity" className="mt-4">
                  <ActivityTab events={payload.events} />
                </TabsContent>
              </Tabs>
            </>
          )}
        </>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New brand voice agent</DialogTitle>
            <DialogDescription>It starts in Drafts mode: every reply waits for approval in the Inbox.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); if (newName.trim()) createAgent(); }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="bv-new-name">Agent name</Label>
              <Input id="bv-new-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Riverside front desk" maxLength={80} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bv-new-practice">Practice name (used in replies)</Label>
              <Input id="bv-new-practice" value={newPractice} onChange={(e) => setNewPractice(e.target.value)} placeholder="e.g. Riverside Family Health" maxLength={120} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" loading={creating} disabled={!newName.trim()} className="text-white" style={{ backgroundColor: ACCENT }}>Create agent</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value, hint, danger }: { label: string; value: string; hint: string; danger?: boolean }) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-lg font-semibold ${danger ? 'text-red-600' : 'text-slate-900'}`}>{value}</div>
      <div className="mt-0.5 text-xs text-slate-500">{hint}</div>
    </div>
  );
}
