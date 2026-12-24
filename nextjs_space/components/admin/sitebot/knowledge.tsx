'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Brain, RefreshCw, CheckCircle2, AlertTriangle, Clock, BookOpen, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { FadeIn, Stagger, StaggerItem } from '@/components/ui/animate'
import { SafeDate } from '@/components/safe-format'

interface KnowledgeSource { id: string; title: string; status: string; chunkCount: number; updatedAt: string; error: string | null; avaEnabled: boolean; owned: boolean }
interface KnowledgeState { lastRunAt: string | null; lastVersion: string | null; lastStatus: 'ready' | 'partial' | 'failed' | null; lastTrigger: string | null; lastActor: string | null; lastError: string | null; autoRefresh: boolean; lastAiUsed: boolean | null }
interface KnowledgeStatus {
  latestVersion: string
  latestTitle: string
  lastSyncedVersion: string | null
  needsRefresh: boolean
  aiConfigured: boolean
  state: KnowledgeState
  sources: KnowledgeSource[]
  history: Array<{ id: string; message: string; actorName: string | null; createdAt: string }>
}

function statusBadge(status: string | null) {
  if (status === 'ready') return <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Ready</Badge>
  if (status === 'processing') return <Badge variant="secondary">Processing</Badge>
  if (status === 'partial') return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Partial</Badge>
  if (status === 'failed') return <Badge variant="destructive">Failed</Badge>
  return <Badge variant="outline">Never run</Badge>
}

export function SiteBotKnowledge() {
  const [data, setData] = useState<KnowledgeStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const autoTried = useRef(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/sitebot/knowledge', { cache: 'no-store' })
      if (!res.ok) throw new Error('load failed')
      setData(await res.json())
    } catch {
      toast.error('Could not load the Knowledge Agent status')
    } finally {
      setLoading(false)
    }
  }, [])

  const run = useCallback(async (trigger: 'manual' | 'auto') => {
    setRunning(true)
    try {
      const res = await fetch('/api/admin/sitebot/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger, force: trigger === 'manual' }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Run failed')
      setData(json.status)
      const o = json.outcome
      if (!o.ran) toast.info(`Ava is already synced with v${o.version}.`)
      else if (o.status === 'ready') toast.success(`Ava updated for v${o.version} (${o.results.reduce((n: number, r: { chunkCount: number }) => n + r.chunkCount, 0)} chunks).`)
      else toast.error(`Run ${o.status}: ${o.error ?? 'see sources below'}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Run failed')
    } finally {
      setRunning(false)
    }
  }, [])

  const toggleAuto = useCallback(async (autoRefresh: boolean) => {
    try {
      const res = await fetch('/api/admin/sitebot/knowledge', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ autoRefresh }) })
      if (!res.ok) throw new Error()
      setData(await res.json())
      toast.success(autoRefresh ? 'Auto-refresh on: new releases sync Ava when this tab opens.' : 'Auto-refresh off.')
    } catch {
      toast.error('Could not save the setting')
    }
  }, [])

  useEffect(() => { load() }, [load])

  // In-app automation: when a new release is detected and auto-refresh is on, run once per visit.
  useEffect(() => {
    if (!data || autoTried.current || running) return
    if (data.needsRefresh && data.state.autoRefresh && data.state.lastStatus !== 'failed') {
      autoTried.current = true
      run('auto')
    }
  }, [data, running, run])

  const s = data?.state

  return (
    <div className="space-y-6">
      <FadeIn>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2"><Brain className="w-5 h-5" /> Knowledge Agent</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
              Keeps Ava&apos;s knowledge in step with the app. On each run it rebuilds the release &amp; feature facts from the code, writes a short member-facing update note with the low-cost model, and publishes both into Ava&apos;s Knowledge Sources.
            </p>
          </div>
          <Button onClick={() => run('manual')} disabled={running || loading} className="shrink-0">
            <RefreshCw className={`w-4 h-4 mr-2 ${running ? 'animate-spin' : ''}`} />
            {running ? 'Syncing Ava...' : 'Run analysis now'}
          </Button>
        </div>
      </FadeIn>

      {loading && <p className="text-sm text-muted-foreground">Loading...</p>}

      {data && (
        <Stagger className="grid gap-4 md:grid-cols-3">
          <StaggerItem>
            <Card className="h-full"><CardContent className="p-4 space-y-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">App release</p>
              <p className="text-2xl font-semibold">v{data.latestVersion}</p>
              <p className="text-sm text-muted-foreground line-clamp-2">{data.latestTitle}</p>
            </CardContent></Card>
          </StaggerItem>
          <StaggerItem>
            <Card className="h-full"><CardContent className="p-4 space-y-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Ava synced to</p>
              <div className="flex items-center gap-2">
                <p className="text-2xl font-semibold">{data.lastSyncedVersion ? `v${data.lastSyncedVersion}` : '—'}</p>
                {statusBadge(s?.lastStatus ?? null)}
              </div>
              <p className="text-sm flex items-center gap-1.5">
                {data.needsRefresh
                  ? <><AlertTriangle className="w-4 h-4 text-amber-600" /> <span className="text-amber-700">New release detected, refresh needed</span></>
                  : <><CheckCircle2 className="w-4 h-4 text-emerald-600" /> <span className="text-emerald-700">Up to date</span></>}
              </p>
            </CardContent></Card>
          </StaggerItem>
          <StaggerItem>
            <Card className="h-full"><CardContent className="p-4 space-y-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Last run</p>
              <p className="text-sm flex items-center gap-1.5"><Clock className="w-4 h-4 text-muted-foreground" />
                {s?.lastRunAt ? <SafeDate date={s.lastRunAt} options={{ dateStyle: 'medium', timeStyle: 'short' }} /> : 'Never'}
              </p>
              {s?.lastRunAt && (
                <p className="text-xs text-muted-foreground">
                  Trigger: {s.lastTrigger ?? '—'}{s.lastActor ? ` · ${s.lastActor}` : ''} · {s.lastAiUsed ? 'AI note (gpt-5.4-mini)' : 'fallback note'}
                </p>
              )}
              {s?.lastError && <p className="text-xs text-destructive">{s.lastError}</p>}
              {!data.aiConfigured && <p className="text-xs text-amber-700">AI key not configured: the update note falls back to the release notes text.</p>}
            </CardContent></Card>
          </StaggerItem>
        </Stagger>
      )}

      {data && (
        <FadeIn>
          <Card><CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="kb-auto" className="font-medium">Automation</Label>
                <p className="text-sm text-muted-foreground">
                  Auto-refresh runs the agent when this tab opens and a new app release is detected. The scheduler endpoint <code className="text-xs">POST /api/jobs/knowledge-refresh</code> does the same hands-off (daily check).
                </p>
              </div>
              <Switch id="kb-auto" checked={!!s?.autoRefresh} onCheckedChange={toggleAuto} />
            </div>
          </CardContent></Card>
        </FadeIn>
      )}

      {data && (
        <FadeIn>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-medium flex items-center gap-2"><BookOpen className="w-4 h-4" /> Ava knowledge sources</h3>
            <a href="/admin/knowledge" className="text-sm text-primary inline-flex items-center gap-1 hover:underline">Open Knowledge <ExternalLink className="w-3.5 h-3.5" /></a>
          </div>
          {data.sources.length === 0 ? (
            <p className="text-sm text-muted-foreground">No knowledge-base sources yet. Run the analysis to create them.</p>
          ) : (
            <div className="space-y-2">
              {data.sources.map((src) => (
                <Card key={src.id}><CardContent className="p-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{src.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {src.chunkCount} chunks · updated <SafeDate date={src.updatedAt} options={{ dateStyle: 'medium', timeStyle: 'short' }} />
                      {src.owned ? ' · maintained by the agent' : ' · loaded by the knowledge-base automation'}
                      {!src.avaEnabled && ' · hidden from Ava'}
                    </p>
                    {src.error && <p className="text-xs text-destructive">{src.error}</p>}
                  </div>
                  <div className="shrink-0">{statusBadge(src.status)}</div>
                </CardContent></Card>
              ))}
            </div>
          )}
        </FadeIn>
      )}

      {data && data.history.length > 0 && (
        <FadeIn>
          <h3 className="font-medium mb-2">Run history</h3>
          <Card><CardContent className="p-0 divide-y divide-border">
            {data.history.map((h) => (
              <div key={h.id} className="px-4 py-2.5 text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <span>{h.message}</span>
                <span className="text-xs text-muted-foreground shrink-0"><SafeDate date={h.createdAt} options={{ dateStyle: 'medium', timeStyle: 'short' }} /></span>
              </div>
            ))}
          </CardContent></Card>
        </FadeIn>
      )}
    </div>
  )
}
