'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, FileText, Edit, Trash2, Send, Clock, Search } from 'lucide-react'
import { toast } from 'sonner'
import { FadeIn, Stagger, StaggerItem } from '@/components/ui/animate'
import { SafeDate } from '@/components/safe-format'

interface Post {
  id: string
  title: string
  content: string
  tags: string[]
  status: string
  scheduledAt: string | null
  publishedAt: string | null
  createdAt: string
}

export function SiteBotPosts() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Post | null>(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  // Form state
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [tags, setTags] = useState('')
  const [status, setStatus] = useState('draft')
  const [scheduledAt, setScheduledAt] = useState('')
  const [saving, setSaving] = useState(false)

  const fetchPosts = () => {
    fetch('/api/admin/sitebot/posts')
      .then((r) => r.json())
      .then((d: any) => setPosts(d ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchPosts()
  }, [])

  const openNew = () => {
    setEditing(null)
    setTitle('')
    setContent('')
    setTags('')
    setStatus('draft')
    setScheduledAt('')
    setDialogOpen(true)
  }

  const openEdit = (post: Post) => {
    setEditing(post)
    setTitle(post?.title ?? '')
    setContent(post?.content ?? '')
    setTags((post?.tags ?? []).join(', '))
    setStatus(post?.status ?? 'draft')
    setScheduledAt(post?.scheduledAt ? new Date(post.scheduledAt).toISOString().slice(0, 16) : '')
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!title.trim()) { toast.error('Title is required'); return }
    setSaving(true)
    try {
      const payload = {
        title: title.trim(),
        content,
        tags: tags.split(',').map((t: string) => t.trim()).filter(Boolean),
        status,
        scheduledAt: scheduledAt || null,
      }
      const url = editing ? `/api/admin/sitebot/posts/${editing.id}` : '/api/admin/sitebot/posts'
      const method = editing ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error()
      toast.success(editing ? 'Post updated' : 'Post created')
      setDialogOpen(false)
      fetchPosts()
    } catch {
      toast.error('Failed to save post')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this post?')) return
    try {
      await fetch(`/api/admin/sitebot/posts/${id}`, { method: 'DELETE' })
      toast.success('Post deleted')
      fetchPosts()
    } catch {
      toast.error('Failed to delete')
    }
  }

  const handlePublish = async (id: string) => {
    try {
      await fetch(`/api/admin/sitebot/posts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'published' }),
      })
      toast.success('Post published!')
      fetchPosts()
    } catch {
      toast.error('Failed to publish')
    }
  }

  const filtered = (posts ?? []).filter((p: Post) => {
    if (filter !== 'all' && p?.status !== filter) return false
    if (search && !(p?.title ?? '').toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const statusColor = (s: string) => {
    switch (s) {
      case 'published': return 'default'
      case 'scheduled': return 'secondary'
      default: return 'outline'
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <FadeIn>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Posts</h1>
            <p className="text-sm text-muted-foreground mt-1">Manage your marketing content and blog posts</p>
          </div>
          <Button onClick={openNew} className="gap-2">
            <Plus className="w-4 h-4" /> New Post
          </Button>
        </div>
      </FadeIn>

      {/* Filters */}
      <FadeIn delay={0.1}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search posts..."
              value={search}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2">
            {['all', 'draft', 'scheduled', 'published'].map((f) => (
              <Button
                key={f}
                variant={filter === f ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter(f)}
                className="capitalize"
              >
                {f}
              </Button>
            ))}
          </div>
        </div>
      </FadeIn>

      {/* Post List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse"><CardContent className="p-5"><div className="h-16 bg-muted rounded" /></CardContent></Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No posts yet. Create your first post!</p>
          </CardContent>
        </Card>
      ) : (
        <Stagger className="space-y-3" staggerDelay={0.05}>
          {filtered.map((post: Post) => (
            <StaggerItem key={post?.id}>
              <Card className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium truncate">{post?.title ?? 'Untitled'}</h3>
                        <Badge variant={statusColor(post?.status ?? 'draft')} className="capitalize shrink-0">
                          {post?.status ?? 'draft'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-1">{post?.content ?? ''}</p>
                      <div className="flex items-center gap-3 mt-2">
                        {(post?.tags?.length ?? 0) > 0 && (
                          <div className="flex gap-1">
                            {post.tags.slice(0, 3).map((t: string) => (
                              <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                            ))}
                          </div>
                        )}
                        <span className="text-xs text-muted-foreground">
                          <SafeDate date={post?.createdAt ?? '2000-01-01T00:00:00Z'} options={{ dateStyle: 'medium' }} />
                        </span>
                        {post?.scheduledAt && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <SafeDate date={post.scheduledAt} options={{ dateStyle: 'short', timeStyle: 'short' }} />
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {post?.status !== 'published' && (
                        <Button variant="ghost" size="icon-sm" onClick={() => handlePublish(post?.id ?? '')} title="Publish">
                          <Send className="w-4 h-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon-sm" onClick={() => openEdit(post)} title="Edit">
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => handleDelete(post?.id ?? '')} title="Delete" className="text-destructive hover:text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Post' : 'Create Post'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={title} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)} placeholder="Post title" />
            </div>
            <div className="space-y-2">
              <Label>Content</Label>
              <Textarea value={content} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setContent(e.target.value)} placeholder="Write your post content..." rows={5} />
            </div>
            <div className="space-y-2">
              <Label>Tags (comma separated)</Label>
              <Input value={tags} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTags(e.target.value)} placeholder="marketing, tips, social" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Schedule Date</Label>
                <Input type="datetime-local" value={scheduledAt} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setScheduledAt(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>{editing ? 'Update' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
