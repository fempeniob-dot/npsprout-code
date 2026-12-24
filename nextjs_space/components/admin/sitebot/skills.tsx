'use client'

import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Plus, Edit, Trash2, Wand2, BookOpen } from 'lucide-react'
import { toast } from 'sonner'
import { FadeIn, Stagger, StaggerItem } from '@/components/ui/animate'

interface Skill {
  id: string
  key: string
  name: string
  pillar: string
  description: string
  promptTemplate: string
  minWords: number
  maxWords: number
  tone: string
  mustInclude: string[]
  avoid: string[]
  active: boolean
  sortOrder: number
}

const emptyForm = {
  name: '',
  description: '',
  promptTemplate: 'Write the profile bio for {{name}} on {{directory}}.\nSpecialty: {{specialty}}. Focus areas: {{specialties}}.\nBackground notes: {{notes}}\n\n',
  minWords: '150',
  maxWords: '250',
  tone: 'warm, professional',
  mustInclude: '',
  avoid: '',
}

export function SiteBotSkills() {
  const [skills, setSkills] = useState<Skill[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Skill | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const fetchSkills = useCallback(() => {
    fetch('/api/admin/sitebot/skills')
      .then((r) => r.json())
      .then((d: any) => setSkills(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { fetchSkills() }, [fetchSkills])

  const openNew = () => {
    setEditing(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  const openEdit = (s: Skill) => {
    setEditing(s)
    setForm({
      name: s.name,
      description: s.description,
      promptTemplate: s.promptTemplate,
      minWords: String(s.minWords),
      maxWords: String(s.maxWords),
      tone: s.tone,
      mustInclude: s.mustInclude.join(', '),
      avoid: s.avoid.join(', '),
    })
    setDialogOpen(true)
  }

  const set = (k: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const splitList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('Name is required'); return }
    if (!form.promptTemplate.trim()) { toast.error('Prompt template is required'); return }
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description,
        promptTemplate: form.promptTemplate,
        minWords: Number(form.minWords) || 150,
        maxWords: Number(form.maxWords) || 250,
        tone: form.tone,
        mustInclude: splitList(form.mustInclude),
        avoid: splitList(form.avoid),
      }
      const res = await fetch(editing ? `/api/admin/sitebot/skills/${editing.id}` : '/api/admin/sitebot/skills', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error ?? 'Failed')
      toast.success(editing ? 'Skill updated' : 'Skill added')
      setDialogOpen(false)
      fetchSkills()
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to save skill')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (s: Skill) => {
    setSkills((prev) => prev.map((x) => (x.id === s.id ? { ...x, active: !s.active } : x)))
    const res = await fetch(`/api/admin/sitebot/skills/${s.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !s.active }),
    })
    if (!res.ok) { toast.error('Failed to update'); fetchSkills() }
  }

  const handleDelete = async (s: Skill) => {
    if (!confirm(`Delete the "${s.name}" skill? Existing listings are kept.`)) return
    const res = await fetch(`/api/admin/sitebot/skills/${s.id}`, { method: 'DELETE' })
    if (res.ok) { toast.success('Skill deleted'); fetchSkills() } else toast.error('Failed to delete')
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse"><CardContent className="p-5"><div className="h-20 bg-muted rounded" /></CardContent></Card>
        ))}
      </div>
    )
  }

  const activeCount = skills.filter((s) => s.active).length

  return (
    <div className="space-y-6">
      <FadeIn>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Bot Skills</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Each skill is a reusable template the bot follows when it writes a directory listing. {activeCount} active — every active skill runs when you click <span className="font-medium">Generate All</span> on a client.
            </p>
          </div>
          <Button onClick={openNew} className="gap-2"><Plus className="w-4 h-4" /> Add Skill</Button>
        </div>
      </FadeIn>

      <FadeIn delay={0.05}>
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-4 flex items-start gap-3 text-sm">
            <BookOpen className="w-4 h-4 text-primary mt-0.5 shrink-0" />
            <p className="text-muted-foreground">
              Templates can use <code className="text-foreground">{'{{name}}'}</code>, <code className="text-foreground">{'{{specialty}}'}</code>, <code className="text-foreground">{'{{specialties}}'}</code>, <code className="text-foreground">{'{{notes}}'}</code> and <code className="text-foreground">{'{{directory}}'}</code>. These are filled from the client record. Word count, tone, must-include and avoid rules are appended automatically, and the bot is told to write <code className="text-foreground">[TBD]</code> instead of inventing facts.
            </p>
          </CardContent>
        </Card>
      </FadeIn>

      {skills.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">No skills yet. Add your first one.</CardContent></Card>
      ) : (
        <Stagger className="grid grid-cols-1 lg:grid-cols-2 gap-4" staggerDelay={0.05}>
          {skills.map((s) => (
            <StaggerItem key={s.id}>
              <Card className={`hover:shadow-md transition-shadow h-full ${s.active ? '' : 'opacity-60'}`}>
                <CardContent className="p-5 flex flex-col h-full gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Wand2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-medium truncate">{s.name}</h3>
                        <p className="text-xs text-muted-foreground capitalize">{s.pillar} · {s.minWords}–{s.maxWords} words</p>
                      </div>
                    </div>
                    <Switch checked={s.active} onCheckedChange={() => toggleActive(s)} aria-label={`Toggle ${s.name}`} />
                  </div>
                  {s.description && <p className="text-sm text-muted-foreground">{s.description}</p>}
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="secondary" className="text-xs">{s.tone}</Badge>
                    {s.mustInclude.slice(0, 3).map((m) => <Badge key={m} variant="outline" className="text-xs">+ {m}</Badge>)}
                    {s.avoid.slice(0, 2).map((m) => <Badge key={m} variant="outline" className="text-xs text-destructive border-destructive/30">− {m}</Badge>)}
                  </div>
                  <div className="flex items-center justify-end gap-1 mt-auto pt-2">
                    <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => openEdit(s)}><Edit className="w-3.5 h-3.5" /> Edit template</Button>
                    <Button variant="ghost" size="icon-sm" className="text-destructive hover:text-destructive" onClick={() => handleDelete(s)} title="Delete"><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? `Edit skill: ${editing.name}` : 'Add Skill'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Directory / skill name *</Label>
                <Input value={form.name} onChange={set('name')} placeholder="e.g. Vitals" disabled={!!editing} />
              </div>
              <div className="space-y-2">
                <Label>Tone</Label>
                <Input value={form.tone} onChange={set('tone')} placeholder="warm, professional" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>What this skill is for</Label>
              <Input value={form.description} onChange={set('description')} placeholder="One line shown on the card" />
            </div>
            <div className="space-y-2">
              <Label>Prompt template *</Label>
              <Textarea value={form.promptTemplate} onChange={set('promptTemplate')} rows={9} className="font-mono text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Min words</Label>
                <Input type="number" value={form.minWords} onChange={set('minWords')} />
              </div>
              <div className="space-y-2">
                <Label>Max words</Label>
                <Input type="number" value={form.maxWords} onChange={set('maxWords')} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Must include (comma separated)</Label>
              <Input value={form.mustInclude} onChange={set('mustInclude')} placeholder="credentials, call to action" />
            </div>
            <div className="space-y-2">
              <Label>Avoid (comma separated)</Label>
              <Input value={form.avoid} onChange={set('avoid')} placeholder="jargon, guarantees" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>{editing ? 'Save changes' : 'Add skill'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
