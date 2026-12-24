'use client'

import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Plus, Users, Globe, Sparkles, Trash2, Edit, ExternalLink, Copy, UserPlus, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { FadeIn, Stagger, StaggerItem } from '@/components/ui/animate'

interface Client {
  id: string
  name: string
  email: string | null
  phone: string | null
  specialty: string | null
  notes: string
  source?: string
  externalId?: string | null
  listings: Listing[]
}

interface Listing {
  id: string
  directory: string
  profileUrl: string | null
  status: string
  content: string
  specialties: string[]
  clientId: string
  client?: Client
}

const DIRECTORIES = [
  'Psychology Today',
  'GoodTherapy',
  'TherapyDen',
  'Zocdoc',
  'Healthgrades',
  'Vitals',
  'WebMD',
  'Yelp',
  'Google Business',
  'Other',
]

export function SiteBotListings({ onOpenSkills }: { onOpenSkills: () => void }) {
  const [clients, setClients] = useState<Client[]>([])
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('listings')

  // Client dialog
  const [clientDialogOpen, setClientDialogOpen] = useState(false)
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const [clientSpecialty, setClientSpecialty] = useState('')
  const [clientNotes, setClientNotes] = useState('')
  const [savingClient, setSavingClient] = useState(false)
  const [generatingAllFor, setGeneratingAllFor] = useState<string | null>(null)

  // Listing dialog
  const [listingDialogOpen, setListingDialogOpen] = useState(false)
  const [editingListing, setEditingListing] = useState<Listing | null>(null)
  const [listingDirectory, setListingDirectory] = useState('Psychology Today')
  const [listingClientId, setListingClientId] = useState('')
  const [listingProfileUrl, setListingProfileUrl] = useState('')
  const [listingStatus, setListingStatus] = useState('draft')
  const [listingContent, setListingContent] = useState('')
  const [listingSpecialties, setListingSpecialties] = useState('')
  const [savingListing, setSavingListing] = useState(false)
  const [generating, setGenerating] = useState(false)

  const fetchData = useCallback(() => {
    Promise.all([
      fetch('/api/admin/sitebot/clients').then((r) => r.json()),
      fetch('/api/admin/sitebot/listings').then((r) => r.json()),
    ])
      .then(([c, l]: any) => {
        setClients(c ?? [])
        setListings(l ?? [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  // Client handlers
  const handleSaveClient = async () => {
    if (!clientName.trim()) { toast.error('Name is required'); return }
    setSavingClient(true)
    try {
      const res = await fetch('/api/admin/sitebot/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clientName.trim(), email: clientEmail || null, phone: clientPhone || null, specialty: clientSpecialty || null, notes: clientNotes }),
      })
      if (!res.ok) throw new Error()
      toast.success('Client added')
      setClientDialogOpen(false)
      setClientName(''); setClientEmail(''); setClientPhone(''); setClientSpecialty(''); setClientNotes('')
      fetchData()
    } catch {
      toast.error('Failed to add client')
    } finally {
      setSavingClient(false)
    }
  }

  const handleDeleteClient = async (id: string) => {
    if (!confirm('Delete this client and all their listings?')) return
    try {
      await fetch(`/api/admin/sitebot/clients/${id}`, { method: 'DELETE' })
      toast.success('Client deleted')
      fetchData()
    } catch {
      toast.error('Failed to delete')
    }
  }

  const handleGenerateAll = async (client: Client) => {
    setGeneratingAllFor(client.id)
    try {
      const res = await fetch('/api/admin/sitebot/listings/generate-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: client.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error)
      const failed = (data?.results ?? []).filter((r: any) => r.status === 'failed').length
      const skipped = (data?.results ?? []).filter((r: any) => r.status === 'skipped').length
      if (data?.generated > 0) toast.success(`Generated ${data.generated} listing draft(s) for ${client.name}${skipped ? ` (${skipped} already had content)` : ''}`)
      else if (skipped > 0 && failed === 0) toast.info(`All ${skipped} listings for ${client.name} already have content`)
      if (failed > 0) toast.error(`${failed} directory generation(s) failed`)
      setActiveTab('listings')
      fetchData()
    } catch {
      toast.error('Batch generation failed')
    } finally {
      setGeneratingAllFor(null)
    }
  }

  // Listing handlers
  const openNewListing = () => {
    setEditingListing(null)
    setListingDirectory('Psychology Today')
    setListingClientId(clients?.[0]?.id ?? '')
    setListingProfileUrl('')
    setListingStatus('draft')
    setListingContent('')
    setListingSpecialties('')
    setListingDialogOpen(true)
  }

  const openEditListing = (l: Listing) => {
    setEditingListing(l)
    setListingDirectory(l?.directory ?? 'Psychology Today')
    setListingClientId(l?.clientId ?? '')
    setListingProfileUrl(l?.profileUrl ?? '')
    setListingStatus(l?.status ?? 'draft')
    setListingContent(l?.content ?? '')
    setListingSpecialties((l?.specialties ?? []).join(', '))
    setListingDialogOpen(true)
  }

  const handleSaveListing = async () => {
    if (!listingDirectory || !listingClientId) { toast.error('Directory and client are required'); return }
    setSavingListing(true)
    try {
      const payload = {
        directory: listingDirectory,
        clientId: listingClientId,
        profileUrl: listingProfileUrl || null,
        status: listingStatus,
        content: listingContent,
        specialties: listingSpecialties.split(',').map((s: string) => s.trim()).filter(Boolean),
      }
      const url = editingListing ? `/api/admin/sitebot/listings/${editingListing.id}` : '/api/admin/sitebot/listings'
      const method = editingListing ? 'PUT' : 'POST'
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      if (!res.ok) throw new Error()
      toast.success(editingListing ? 'Listing updated' : 'Listing created')
      setListingDialogOpen(false)
      fetchData()
    } catch {
      toast.error('Failed to save listing')
    } finally {
      setSavingListing(false)
    }
  }

  const handleDeleteListing = async (id: string) => {
    if (!confirm('Delete this listing?')) return
    try {
      await fetch(`/api/admin/sitebot/listings/${id}`, { method: 'DELETE' })
      toast.success('Listing deleted')
      fetchData()
    } catch {
      toast.error('Failed to delete')
    }
  }

  const handleGenerateContent = async () => {
    const client = clients.find((c) => c.id === listingClientId)
    if (!client) { toast.error('Select a client first'); return }
    setGenerating(true)
    try {
      const res = await fetch('/api/admin/sitebot/listings/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: client.id,
          clientName: client.name,
          specialty: client.specialty ?? listingSpecialties,
          specialties: listingSpecialties,
          directory: listingDirectory,
          existingContent: listingContent || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error)
      setListingContent(data?.content ?? '')
      toast.success('Content generated!')
    } catch {
      toast.error('Failed to generate content')
    } finally {
      setGenerating(false)
    }
  }

  const copyContent = (text: string) => {
    navigator.clipboard?.writeText?.(text)
    toast.success('Copied to clipboard!')
  }

  const statusColor = (s: string): 'default' | 'secondary' | 'outline' | 'destructive' => {
    switch (s) {
      case 'active': return 'default'
      case 'pending': return 'secondary'
      case 'needs_update': return 'destructive'
      default: return 'outline'
    }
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

  return (
    <div className="space-y-6">
      <FadeIn>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Directory Listings</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage client profiles across directories. Templates live in <button type="button" onClick={onOpenSkills} className="text-primary underline-offset-2 hover:underline">Bot Skills</button>.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setClientDialogOpen(true)} className="gap-2">
              <UserPlus className="w-4 h-4" /> Add Client
            </Button>
            <Button onClick={openNewListing} className="gap-2" disabled={clients.length === 0}>
              <Plus className="w-4 h-4" /> New Listing
            </Button>
          </div>
        </div>
      </FadeIn>

      <FadeIn delay={0.1}>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="listings" className="gap-1.5"><Globe className="w-4 h-4" />Listings ({listings.length})</TabsTrigger>
            <TabsTrigger value="clients" className="gap-1.5"><Users className="w-4 h-4" />Clients ({clients.length})</TabsTrigger>
          </TabsList>

          {/* Listings Tab */}
          <TabsContent value="listings" className="mt-4">
            {listings.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <Globe className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground">No listings yet.{clients.length === 0 ? ' Add a client first!' : ' Create your first listing!'}</p>
                </CardContent>
              </Card>
            ) : (
              <Stagger className="space-y-3" staggerDelay={0.05}>
                {listings.map((l: Listing) => (
                  <StaggerItem key={l?.id}>
                    <Card className="hover:shadow-md transition-shadow">
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-medium">{l?.directory ?? 'Unknown'}</h3>
                              <Badge variant={statusColor(l?.status ?? 'draft')} className="capitalize">
                                {(l?.status ?? 'draft').replace('_', ' ')}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">Client: {l?.client?.name ?? 'Unknown'}</p>
                            {l?.content && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{l.content}</p>
                            )}
                            {(l?.specialties?.length ?? 0) > 0 && (
                              <div className="flex gap-1 mt-2">
                                {l.specialties.slice(0, 4).map((s: string) => (
                                  <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {l?.content && (
                              <Button variant="ghost" size="icon-sm" onClick={() => copyContent(l.content)} title="Copy content">
                                <Copy className="w-4 h-4" />
                              </Button>
                            )}
                            {l?.profileUrl && (
                              <a href={l.profileUrl} target="_blank" rel="noopener noreferrer">
                                <Button variant="ghost" size="icon-sm" title="Open profile">
                                  <ExternalLink className="w-4 h-4" />
                                </Button>
                              </a>
                            )}
                            <Button variant="ghost" size="icon-sm" onClick={() => openEditListing(l)} title="Edit">
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon-sm" onClick={() => handleDeleteListing(l?.id ?? '')} title="Delete" className="text-destructive hover:text-destructive">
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
          </TabsContent>

          {/* Clients Tab */}
          <TabsContent value="clients" className="mt-4">
            {clients.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground">No clients yet. Add your first client!</p>
                </CardContent>
              </Card>
            ) : (
              <Stagger className="grid grid-cols-1 md:grid-cols-2 gap-4" staggerDelay={0.05}>
                {clients.map((c: Client) => (
                  <StaggerItem key={c?.id}>
                    <Card className="hover:shadow-md transition-shadow">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base flex items-center gap-2">
                            {c?.name ?? 'Unknown'}
                          </CardTitle>
                          <Button variant="ghost" size="icon-sm" onClick={() => handleDeleteClient(c?.id ?? '')} className="text-destructive hover:text-destructive">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {c?.specialty && <p className="text-sm text-muted-foreground">{c.specialty}</p>}
                        {c?.email && <p className="text-xs text-muted-foreground">{c.email}</p>}
                        <div className="flex items-center justify-between gap-2 mt-3">
                          <Badge variant="secondary">{c?.listings?.length ?? 0} listing(s)</Badge>
                          <Button
                            size="sm"
                            className="gap-1.5"
                            onClick={() => handleGenerateAll(c)}
                            loading={generatingAllFor === c.id}
                            disabled={generatingAllFor !== null}
                            title="Run every active directory skill for this client"
                          >
                            <Wand2 className="w-3.5 h-3.5" /> Generate All
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </StaggerItem>
                ))}
              </Stagger>
            )}
          </TabsContent>
        </Tabs>
      </FadeIn>

      {/* Add Client Dialog */}
      <Dialog open={clientDialogOpen} onOpenChange={setClientDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add Client</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name *</Label>
              <Input value={clientName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setClientName(e.target.value)} placeholder="Client name" />
            </div>
            <div className="space-y-2">
              <Label>Specialty</Label>
              <Input value={clientSpecialty} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setClientSpecialty(e.target.value)} placeholder="e.g. Clinical Psychology" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={clientEmail} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setClientEmail(e.target.value)} placeholder="email@example.com" />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input value={clientPhone} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setClientPhone(e.target.value)} placeholder="(555) 123-4567" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Background notes <span className="text-muted-foreground font-normal">(fed to every skill)</span></Label>
              <Textarea value={clientNotes} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setClientNotes(e.target.value)} rows={3} placeholder="Credentials, conditions treated, telehealth/in-person, location, years in practice, anything the bot should know" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClientDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveClient} loading={savingClient}>Add Client</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Listing Dialog */}
      <Dialog open={listingDialogOpen} onOpenChange={setListingDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>{editingListing ? 'Edit Listing' : 'Create Listing'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Directory *</Label>
                <Select value={listingDirectory} onValueChange={setListingDirectory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DIRECTORIES.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Client *</Label>
                <Select value={listingClientId} onValueChange={setListingClientId}>
                  <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                  <SelectContent>
                    {clients.map((c: Client) => <SelectItem key={c?.id} value={c?.id ?? ''}>{c?.name ?? 'Unknown'}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={listingStatus} onValueChange={setListingStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="needs_update">Needs Update</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Profile URL</Label>
                <Input value={listingProfileUrl} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setListingProfileUrl(e.target.value)} placeholder="https://..." />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Specialties (comma separated)</Label>
              <Input value={listingSpecialties} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setListingSpecialties(e.target.value)} placeholder="Anxiety, Depression, PTSD" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Profile Content</Label>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={handleGenerateContent} loading={generating}>
                  <Sparkles className="w-3.5 h-3.5" /> AI Generate
                </Button>
              </div>
              <Textarea
                value={listingContent}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setListingContent(e.target.value)}
                placeholder="Write or generate the listing profile content..."
                rows={8}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setListingDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveListing} loading={savingListing}>{editingListing ? 'Update' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
