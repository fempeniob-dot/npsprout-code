'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Calendar, Sparkles, ChevronLeft, ChevronRight, Plus, Trash2,
  Loader2, Copy, Check, Edit2, X, Linkedin, Facebook, Instagram, MapPin
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface CalendarItem {
  id: string;
  platform: string;
  category: string | null;
  content: string;
  hashtags: string[];
  scheduledDate: string;
  scheduledTime: string | null;
  status: string;
  aiGenerated: boolean;
}

const PLATFORM_CONFIG: Record<string, { label: string; color: string; icon: any; bg: string }> = {
  linkedin: { label: 'LinkedIn', color: 'text-blue-600', icon: Linkedin, bg: 'bg-blue-50 dark:bg-blue-950/30' },
  facebook: { label: 'Facebook', color: 'text-indigo-600', icon: Facebook, bg: 'bg-indigo-50 dark:bg-indigo-950/30' },
  instagram: { label: 'Instagram', color: 'text-pink-600', icon: Instagram, bg: 'bg-pink-50 dark:bg-pink-950/30' },
  google_business: { label: 'Google', color: 'text-emerald-600', icon: MapPin, bg: 'bg-emerald-50 dark:bg-emerald-950/30' },
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  draft: { label: 'Draft', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' },
  scheduled: { label: 'Scheduled', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  posted: { label: 'Posted', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ContentCalendarClient() {
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [currentDate, setCurrentDate] = useState(() => {
    const d = new Date();
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1));
  });
  const [viewMode, setViewMode] = useState<'month' | 'week'>('week');
  const [selectedItem, setSelectedItem] = useState<CalendarItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addDate, setAddDate] = useState<string>('');
  const [addPlatform, setAddPlatform] = useState('linkedin');
  const [addContent, setAddContent] = useState('');

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const start = new Date(currentDate);
      const end = new Date(currentDate);
      if (viewMode === 'month') {
        start.setDate(1);
        end.setMonth(end.getMonth() + 1);
        end.setDate(0);
      } else {
        const day = start.getDay();
        start.setDate(start.getDate() - day);
        end.setDate(start.getDate() + 6);
      }

      const res = await fetch(`/api/content-calendar?start=${start.toISOString()}&end=${end.toISOString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch { toast.error('Failed to load calendar'); }
    finally { setLoading(false); }
  }, [currentDate, viewMode]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const generateWeek = async () => {
    setGenerating(true);
    try {
      const monday = new Date(currentDate);
      if (viewMode === 'week') {
        const day = monday.getDay();
        monday.setDate(monday.getDate() - day + 1);
      }

      const res = await fetch('/api/content-calendar/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weekStartDate: monday.toISOString(),
          platforms: ['linkedin', 'facebook', 'instagram', 'google_business'],
        }),
      });

      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      toast.success(`Generated ${data.count} posts!`);
      fetchItems();
    } catch {
      toast.error('Failed to generate content');
    } finally {
      setGenerating(false);
    }
  };

  const updateItem = async (id: string, updates: Partial<CalendarItem>) => {
    try {
      const res = await fetch('/api/content-calendar', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates }),
      });
      if (res.ok) {
        setItems(prev => prev.map(i => i.id === id ? { ...i, ...updates } : i));
        toast.success('Updated!');
      }
    } catch { toast.error('Failed to update'); }
  };

  const deleteItem = async (id: string) => {
    try {
      await fetch('/api/content-calendar', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      setItems(prev => prev.filter(i => i.id !== id));
      if (selectedItem?.id === id) setSelectedItem(null);
      toast.success('Deleted');
    } catch { toast.error('Failed to delete'); }
  };

  const copyContent = (item: CalendarItem) => {
    const text = item.content + (item.hashtags.length ? '\n\n' + item.hashtags.map(h => `#${h}`).join(' ') : '');
    navigator.clipboard.writeText(text);
    setCopiedId(item.id);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const addItem = async () => {
    if (!addContent.trim() || !addDate) return;
    try {
      const res = await fetch('/api/content-calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: addPlatform,
          content: addContent,
          scheduledDate: addDate,
          status: 'draft',
        }),
      });
      if (res.ok) {
        toast.success('Post added!');
        setShowAddForm(false);
        setAddContent('');
        fetchItems();
      }
    } catch { toast.error('Failed to add post'); }
  };

  const navigate = (dir: number) => {
    const d = new Date(currentDate);
    if (viewMode === 'month') d.setMonth(d.getMonth() + dir);
    else d.setDate(d.getDate() + dir * 7);
    setCurrentDate(d);
  };

  // Get week days for current view
  const getWeekDays = () => {
    const start = new Date(currentDate);
    const day = start.getDay();
    start.setDate(start.getDate() - day);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      return d;
    });
  };

  const getMonthDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days: (Date | null)[] = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(new Date(year, month, i));
    return days;
  };

  const getItemsForDate = (date: Date) => {
    const dateStr = date.toISOString().split('T')[0];
    return items.filter(i => new Date(i.scheduledDate).toISOString().split('T')[0] === dateStr);
  };

  const weekDays = viewMode === 'week' ? getWeekDays() : [];
  const monthDays = viewMode === 'month' ? getMonthDays() : [];

  const formatDateRange = () => {
    if (viewMode === 'month') {
      return currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    }
    const days = getWeekDays();
    const start = days[0];
    const end = days[6];
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })} — ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`;
  };

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Content Calendar</h1>
          <p className="text-sm text-muted-foreground">Plan and schedule your social media content</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            onClick={generateWeek}
            disabled={generating}
            className="flex-1 sm:flex-none"
            size="sm"
          >
            {generating ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}
            AI Fill Week
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setShowAddForm(true); setAddDate(new Date().toISOString().split('T')[0]); }}>
            <Plus className="h-4 w-4 mr-1" /> Add Post
          </Button>
        </div>
      </div>

      {/* Calendar Nav */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="h-8 w-8">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-sm font-medium min-w-[180px] text-center">{formatDateRange()}</h2>
          <Button variant="ghost" size="icon" onClick={() => navigate(1)} className="h-8 w-8">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex bg-muted rounded-lg p-0.5">
          <button
            onClick={() => setViewMode('week')}
            className={cn('px-3 py-1 text-xs rounded-md transition-all', viewMode === 'week' ? 'bg-background shadow-sm font-medium' : 'text-muted-foreground')}
          >
            Week
          </button>
          <button
            onClick={() => setViewMode('month')}
            className={cn('px-3 py-1 text-xs rounded-md transition-all', viewMode === 'month' ? 'bg-background shadow-sm font-medium' : 'text-muted-foreground')}
          >
            Month
          </button>
        </div>
      </div>

      {/* Week View */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
          {weekDays.map((day, idx) => {
            const dayItems = getItemsForDate(day);
            const isToday = day.toISOString().split('T')[0] === new Date().toISOString().split('T')[0];
            return (
              <div
                key={idx}
                className={cn(
                  'border border-border rounded-xl p-2 min-h-[120px] md:min-h-[200px] transition-colors',
                  isToday && 'border-primary/40 bg-primary/5'
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">{DAYS[day.getDay()]}</p>
                    <p className={cn('text-sm font-semibold', isToday && 'text-primary')}>{day.getDate()}</p>
                  </div>
                  <button
                    onClick={() => { setShowAddForm(true); setAddDate(day.toISOString().split('T')[0]); }}
                    className="h-5 w-5 flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                <div className="space-y-1">
                  {dayItems.map(item => {
                    const pConfig = PLATFORM_CONFIG[item.platform] || PLATFORM_CONFIG.linkedin;
                    const PIcon = pConfig.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className={cn('w-full text-left p-1.5 rounded-lg text-[11px] leading-tight transition-colors', pConfig.bg, 'hover:opacity-80')}
                      >
                        <div className="flex items-center gap-1 mb-0.5">
                          <PIcon className={cn('h-3 w-3 shrink-0', pConfig.color)} />
                          <span className={cn('font-medium', pConfig.color)}>{pConfig.label}</span>
                        </div>
                        <p className="line-clamp-2 text-foreground/80">{item.content}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Month View */}
      {viewMode === 'month' && (
        <div className="grid grid-cols-7 gap-px bg-border rounded-xl overflow-hidden">
          {DAYS.map(d => (
            <div key={d} className="bg-muted/50 p-2 text-center text-[10px] font-medium text-muted-foreground uppercase">
              {d}
            </div>
          ))}
          {monthDays.map((day, idx) => {
            if (!day) return <div key={`e-${idx}`} className="bg-background p-1 min-h-[60px] md:min-h-[80px]" />;
            const dayItems = getItemsForDate(day);
            const isToday = day.toISOString().split('T')[0] === new Date().toISOString().split('T')[0];
            return (
              <div
                key={idx}
                className={cn('bg-background p-1 min-h-[60px] md:min-h-[80px]', isToday && 'bg-primary/5')}
              >
                <p className={cn('text-[10px] font-medium mb-1', isToday ? 'text-primary' : 'text-muted-foreground')}>
                  {day.getDate()}
                </p>
                <div className="space-y-0.5">
                  {dayItems.slice(0, 3).map(item => {
                    const pConfig = PLATFORM_CONFIG[item.platform] || PLATFORM_CONFIG.linkedin;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className={cn('w-full text-left px-1 py-0.5 rounded text-[9px] truncate', pConfig.bg, pConfig.color)}
                      >
                        {pConfig.label}
                      </button>
                    );
                  })}
                  {dayItems.length > 3 && (
                    <p className="text-[9px] text-muted-foreground text-center">+{dayItems.length - 3}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Platform legend */}
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {Object.entries(PLATFORM_CONFIG).map(([key, cfg]) => {
          const count = items.filter(i => i.platform === key).length;
          return (
            <div key={key} className="flex items-center gap-1">
              <cfg.icon className={cn('h-3 w-3', cfg.color)} />
              <span>{cfg.label}: {count}</span>
            </div>
          );
        })}
      </div>

      {/* Selected Item Detail */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4" onClick={() => setSelectedItem(null)}>
          <Card className="w-full md:max-w-lg rounded-t-2xl md:rounded-2xl max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {(() => {
                    const pConfig = PLATFORM_CONFIG[selectedItem.platform] || PLATFORM_CONFIG.linkedin;
                    const PIcon = pConfig.icon;
                    return (
                      <>
                        <div className={cn('p-1.5 rounded-lg', pConfig.bg)}>
                          <PIcon className={cn('h-4 w-4', pConfig.color)} />
                        </div>
                        <div>
                          <CardTitle className="text-sm">{pConfig.label}</CardTitle>
                          <p className="text-[10px] text-muted-foreground">
                            {new Date(selectedItem.scheduledDate).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })}
                            {selectedItem.scheduledTime && ` at ${selectedItem.scheduledTime}`}
                          </p>
                        </div>
                      </>
                    );
                  })()}
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedItem(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2">
                <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-medium', STATUS_CONFIG[selectedItem.status]?.color || STATUS_CONFIG.draft.color)}>
                  {STATUS_CONFIG[selectedItem.status]?.label || selectedItem.status}
                </span>
                {selectedItem.aiGenerated && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 font-medium flex items-center gap-1">
                    <Sparkles className="h-2.5 w-2.5" /> AI Generated
                  </span>
                )}
              </div>

              <div className="bg-muted/30 rounded-lg p-3 text-sm leading-relaxed whitespace-pre-wrap">
                {selectedItem.content}
              </div>

              {selectedItem.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {selectedItem.hashtags.map((h, i) => (
                    <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary">#{h}</span>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 pt-2 border-t border-border">
                <Button size="sm" variant="outline" onClick={() => copyContent(selectedItem)} className="flex-1">
                  {copiedId === selectedItem.id ? <Check className="h-3.5 w-3.5 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
                  {copiedId === selectedItem.id ? 'Copied' : 'Copy'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => updateItem(selectedItem.id, { status: selectedItem.status === 'draft' ? 'scheduled' : selectedItem.status === 'scheduled' ? 'posted' : 'draft' })}
                  className="flex-1"
                >
                  {selectedItem.status === 'draft' ? 'Schedule' : selectedItem.status === 'scheduled' ? 'Mark Posted' : 'Reset'}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => deleteItem(selectedItem.id)} className="px-3">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Post Modal */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4" onClick={() => setShowAddForm(false)}>
          <Card className="w-full md:max-w-md rounded-t-2xl md:rounded-2xl" onClick={e => e.stopPropagation()}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Add Post</CardTitle>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowAddForm(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Platform</label>
                <div className="flex gap-2">
                  {Object.entries(PLATFORM_CONFIG).map(([key, cfg]) => (
                    <button
                      key={key}
                      onClick={() => setAddPlatform(key)}
                      className={cn(
                        'flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs border transition-all',
                        addPlatform === key ? 'border-primary bg-primary/5 font-medium' : 'border-border hover:border-primary/30'
                      )}
                    >
                      <cfg.icon className={cn('h-3.5 w-3.5', cfg.color)} />
                      <span className="hidden sm:inline">{cfg.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Date</label>
                <input
                  type="date"
                  value={addDate}
                  onChange={e => setAddDate(e.target.value)}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Content</label>
                <textarea
                  value={addContent}
                  onChange={e => setAddContent(e.target.value)}
                  rows={4}
                  placeholder="Write your post content..."
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-background resize-none"
                />
              </div>
              <Button onClick={addItem} disabled={!addContent.trim()} className="w-full">
                Add to Calendar
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
