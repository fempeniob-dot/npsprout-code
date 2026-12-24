'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Plus, CheckSquare, Flame, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { FadeIn, Stagger, StaggerItem } from '@/components/ui/animate'
import { SafeDate } from '@/components/safe-format'

interface Task {
  id: string
  name: string
  frequency: string
  priority: string
  dueDate: string | null
  completed: boolean
  completedAt: string | null
  streak: number
  createdAt: string
}

export function SiteBotTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [filter, setFilter] = useState('all')

  // Form
  const [name, setName] = useState('')
  const [frequency, setFrequency] = useState('one-time')
  const [priority, setPriority] = useState('medium')
  const [dueDate, setDueDate] = useState('')
  const [saving, setSaving] = useState(false)

  const fetchTasks = () => {
    fetch('/api/admin/sitebot/tasks')
      .then((r) => r.json())
      .then((d: any) => setTasks(d ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchTasks() }, [])

  const openNew = () => {
    setName('')
    setFrequency('one-time')
    setPriority('medium')
    setDueDate('')
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!name.trim()) { toast.error('Name is required'); return }
    setSaving(true)
    try {
      const res = await fetch('/api/admin/sitebot/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), frequency, priority, dueDate: dueDate || null }),
      })
      if (!res.ok) throw new Error()
      toast.success('Task created')
      setDialogOpen(false)
      fetchTasks()
    } catch {
      toast.error('Failed to create task')
    } finally {
      setSaving(false)
    }
  }

  const toggleComplete = async (task: Task) => {
    try {
      await fetch(`/api/admin/sitebot/tasks/${task?.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !task?.completed }),
      })
      fetchTasks()
    } catch {
      toast.error('Failed to update task')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this task?')) return
    try {
      await fetch(`/api/admin/sitebot/tasks/${id}`, { method: 'DELETE' })
      toast.success('Task deleted')
      fetchTasks()
    } catch {
      toast.error('Failed to delete')
    }
  }

  const filtered = (tasks ?? []).filter((t: Task) => {
    if (filter === 'pending') return !t?.completed
    if (filter === 'done') return t?.completed
    return true
  })

  const priorityColor = (p: string) => {
    switch (p) {
      case 'high': return 'destructive'
      case 'medium': return 'default'
      default: return 'secondary'
    }
  }

  return (
    <div className="space-y-6">
      <FadeIn>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
            <p className="text-sm text-muted-foreground mt-1">Track your routine tasks and marketing workflows</p>
          </div>
          <Button onClick={openNew} className="gap-2">
            <Plus className="w-4 h-4" /> Add Task
          </Button>
        </div>
      </FadeIn>

      <FadeIn delay={0.1}>
        <div className="flex gap-2">
          {['all', 'pending', 'done'].map((f) => (
            <Button key={f} variant={filter === f ? 'default' : 'outline'} size="sm" onClick={() => setFilter(f)} className="capitalize">
              {f}
            </Button>
          ))}
        </div>
      </FadeIn>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse"><CardContent className="p-5"><div className="h-12 bg-muted rounded" /></CardContent></Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <CheckSquare className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No tasks yet. Add your first task!</p>
          </CardContent>
        </Card>
      ) : (
        <Stagger className="space-y-2" staggerDelay={0.04}>
          {filtered.map((task: Task) => (
            <StaggerItem key={task?.id}>
              <Card className={`hover:shadow-md transition-shadow ${task?.completed ? 'opacity-60' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={task?.completed ?? false}
                      onCheckedChange={() => toggleComplete(task)}
                      className="shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`font-medium text-sm ${task?.completed ? 'line-through text-muted-foreground' : ''}`}>
                          {task?.name ?? 'Untitled'}
                        </span>
                        <Badge variant={priorityColor(task?.priority ?? 'medium')} className="capitalize text-xs">
                          {task?.priority ?? 'medium'}
                        </Badge>
                        <Badge variant="outline" className="capitalize text-xs">{task?.frequency ?? 'one-time'}</Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        {task?.dueDate && (
                          <span className="text-xs text-muted-foreground">
                            Due: <SafeDate date={task.dueDate} options={{ dateStyle: 'medium' }} />
                          </span>
                        )}
                        {(task?.streak ?? 0) > 0 && (
                          <span className="text-xs text-amber-500 flex items-center gap-1">
                            <Flame className="w-3 h-3" /> {task.streak} streak
                          </span>
                        )}
                      </div>
                    </div>
                    <Button variant="ghost" size="icon-sm" onClick={() => handleDelete(task?.id ?? '')} className="text-destructive hover:text-destructive shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Task</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Task Name</Label>
              <Input value={name} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)} placeholder="e.g. Update client listings" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Frequency</Label>
                <Select value={frequency} onValueChange={setFrequency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="one-time">One-time</SelectItem>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Due Date</Label>
              <Input type="date" value={dueDate} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDueDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>Create Task</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
