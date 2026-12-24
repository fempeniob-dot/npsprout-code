'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Zap, Plus, Trash2, Edit2, ChevronDown, ChevronUp,
  AlertTriangle, Mail, Bell, Target, Activity, Clock
} from 'lucide-react';
import { toast } from 'sonner';
import { CoachTour, GuideMeButton, emitCoachEvent } from '@/components/coach-tour';

interface Trigger {
  id: string;
  name: string;
  description: string | null;
  condition: { metric: string; operator: string; threshold: number; planFilter?: string };
  action: { type: string; template: string; channel: string };
  enabled: boolean;
  priority: number;
  cooldownDays: number;
  firedCount: number;
  lastFiredAt: string | null;
  createdAt: string;
}

const ACTION_ICONS: Record<string, any> = {
  email: Mail,
  in_app: Bell,
  reengagement: Activity,
};

const OPERATOR_LABELS: Record<string, string> = {
  gte: '≥',
  gt: '>',
  lte: '≤',
  lt: '<',
  eq: '=',
};

export function AdminTriggersClient({ embedded = false }: { embedded?: boolean } = {}) {
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newTrigger, setNewTrigger] = useState({
    name: '',
    description: '',
    metric: 'health_score',
    operator: 'lt',
    threshold: 40,
    actionType: 'email',
    template: '',
    channel: 'notification',
    priority: 5,
    cooldownDays: 7,
  });

  const fetchTriggers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/triggers');
      const data = await res.json();
      setTriggers(data.triggers || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTriggers(); }, []);

  const toggleEnabled = async (id: string, enabled: boolean) => {
    const res = await fetch('/api/admin/triggers', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, enabled: !enabled }),
    });
    if (res.ok) {
      setTriggers(prev => prev.map(t => t.id === id ? { ...t, enabled: !enabled } : t));
      toast.success(enabled ? 'Trigger disabled' : 'Trigger enabled');
    }
  };

  const deleteTrigger = async (id: string) => {
    if (!confirm('Delete this trigger?')) return;
    const res = await fetch('/api/admin/triggers', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setTriggers(prev => prev.filter(t => t.id !== id));
      toast.success('Trigger deleted');
    }
  };

  const createTrigger = async () => {
    if (!newTrigger.name) { toast.error('Name required'); return; }
    const res = await fetch('/api/admin/triggers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newTrigger.name,
        description: newTrigger.description,
        condition: { metric: newTrigger.metric, operator: newTrigger.operator, threshold: newTrigger.threshold },
        action: { type: newTrigger.actionType, template: newTrigger.template, channel: newTrigger.channel },
        priority: newTrigger.priority,
        cooldownDays: newTrigger.cooldownDays,
      }),
    });
    if (res.ok) {
      toast.success('Trigger created');
      emitCoachEvent('trigger-created');
      setShowCreate(false);
      fetchTriggers();
    } else {
      toast.error('Could not create trigger');
    }
  };

  if (loading) return <div className="py-20 text-center text-gray-400">Loading triggers...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          {embedded ? (
            <h2 className="text-lg font-semibold text-gray-900">Behavioral Triggers</h2>
          ) : (
            <h1 className="text-2xl font-bold text-gray-900">Behavioral Triggers</h1>
          )}
          <p className="text-sm text-gray-500 mt-1">Automated actions based on user behavior patterns.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GuideMeButton tourId="triggers-create-rule" />
          <Button onClick={() => setShowCreate(!showCreate)} className="bg-[#23864f] hover:bg-[#1c6d41]" data-coach="tr-new">
            <Plus className="h-4 w-4 mr-1" /> New Trigger
          </Button>
        </div>
      </div>
      <CoachTour tourId="triggers-create-rule" />

      {/* Create Form */}
      {showCreate && (
        <Card className="border-[#23864f] border-2" data-coach="tr-form">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Create New Trigger</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-gray-600">Name</label>
                <Input
                  value={newTrigger.name}
                  onChange={(e) => setNewTrigger(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., Low Health Score Alert"
                  data-coach="tr-name"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Description</label>
                <Input
                  value={newTrigger.description}
                  onChange={(e) => setNewTrigger(p => ({ ...p, description: e.target.value }))}
                  placeholder="What this trigger does"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Metric</label>
                <select
                  data-coach="tr-metric"
                  className="w-full border rounded-md px-3 py-2 text-sm"
                  value={newTrigger.metric}
                  onChange={(e) => setNewTrigger(p => ({ ...p, metric: e.target.value }))}
                >
                  <option value="health_score">Health Score</option>
                  <option value="referral_contacts">Referral Contacts</option>
                  <option value="courses_completed_7d">Courses (7d)</option>
                  <option value="bios_without_website">Bios Without Website</option>
                  <option value="first_referring_contact">First Referring Contact</option>
                  <option value="unlocked_unused_7d">Unlocked Unused (7d)</option>
                  <option value="days_inactive">Days Inactive</option>
                  <option value="streak_days">Streak Days</option>
                </select>
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-600">Operator</label>
                  <select
                    className="w-full border rounded-md px-3 py-2 text-sm"
                    value={newTrigger.operator}
                    onChange={(e) => setNewTrigger(p => ({ ...p, operator: e.target.value }))}
                  >
                    <option value="gte">≥ Greater or equal</option>
                    <option value="gt">&gt; Greater than</option>
                    <option value="lte">≤ Less or equal</option>
                    <option value="lt">&lt; Less than</option>
                    <option value="eq">= Equal</option>
                  </select>
                </div>
                <div className="w-24">
                  <label className="text-xs font-medium text-gray-600">Threshold</label>
                  <Input
                    type="number"
                    value={newTrigger.threshold}
                    onChange={(e) => setNewTrigger(p => ({ ...p, threshold: Number(e.target.value) }))}
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Action Type</label>
                <select
                  data-coach="tr-action"
                  className="w-full border rounded-md px-3 py-2 text-sm"
                  value={newTrigger.actionType}
                  onChange={(e) => setNewTrigger(p => ({ ...p, actionType: e.target.value }))}
                >
                  <option value="email">Email Notification</option>
                  <option value="in_app">In-App Nudge</option>
                  <option value="reengagement">Re-engagement Sequence</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Template Key</label>
                <Input
                  value={newTrigger.template}
                  onChange={(e) => setNewTrigger(p => ({ ...p, template: e.target.value }))}
                  placeholder="e.g., upgrade_nudge"
                />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-600">Priority (1-10)</label>
                  <Input
                    type="number" min={1} max={10}
                    value={newTrigger.priority}
                    onChange={(e) => setNewTrigger(p => ({ ...p, priority: Number(e.target.value) }))}
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-600">Cooldown (days)</label>
                  <Input
                    type="number" min={1}
                    value={newTrigger.cooldownDays}
                    onChange={(e) => setNewTrigger(p => ({ ...p, cooldownDays: Number(e.target.value) }))}
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button onClick={createTrigger} disabled={!newTrigger.name.trim()} className="bg-[#23864f] hover:bg-[#1c6d41]" data-coach="tr-create">Create Trigger</Button>
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Trigger List */}
      <div className="space-y-3">
        {triggers.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-gray-400">
              No behavioral triggers configured yet. Click "New Trigger" to create one.
            </CardContent>
          </Card>
        ) : (
          triggers.map(trigger => {
            const ActionIcon = ACTION_ICONS[trigger.action?.type] || Zap;
            const isExpanded = expandedId === trigger.id;

            return (
              <Card key={trigger.id} className={`transition-all ${!trigger.enabled ? 'opacity-60' : ''}`}>
                <CardContent className="pt-4 pb-3">
                  {/* Header Row */}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => toggleEnabled(trigger.id, trigger.enabled)}
                      className={`relative w-10 h-5 rounded-full transition-colors ${
                        trigger.enabled ? 'bg-[#23864f]' : 'bg-gray-300'
                      }`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${
                        trigger.enabled ? 'translate-x-5' : ''
                      }`} />
                    </button>

                    <ActionIcon className="h-4 w-4 text-[#23864f] shrink-0" />

                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm">{trigger.name}</div>
                      {trigger.description && (
                        <div className="text-xs text-gray-500 truncate">{trigger.description}</div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="text-xs font-mono">
                        {trigger.condition?.metric} {OPERATOR_LABELS[trigger.condition?.operator] || trigger.condition?.operator} {trigger.condition?.threshold}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        P{trigger.priority}
                      </Badge>
                      {trigger.firedCount > 0 && (
                        <Badge className="text-xs bg-green-100 text-green-700">
                          {trigger.firedCount}x fired
                        </Badge>
                      )}
                      <button onClick={() => setExpandedId(isExpanded ? null : trigger.id)}>
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="text-gray-500">Condition</span>
                          <div className="font-mono mt-0.5">{trigger.condition?.metric} {OPERATOR_LABELS[trigger.condition?.operator]} {trigger.condition?.threshold}</div>
                          {trigger.condition?.planFilter && <div className="text-gray-400">Plan: {trigger.condition.planFilter}</div>}
                        </div>
                        <div>
                          <span className="text-gray-500">Action</span>
                          <div className="capitalize mt-0.5">{trigger.action?.type?.replace(/_/g, ' ')}</div>
                          <div className="text-gray-400">{trigger.action?.template}</div>
                        </div>
                        <div>
                          <span className="text-gray-500">Cooldown</span>
                          <div className="mt-0.5">{trigger.cooldownDays} days</div>
                        </div>
                        <div>
                          <span className="text-gray-500">Last Fired</span>
                          <div className="mt-0.5">{trigger.lastFiredAt ? new Date(trigger.lastFiredAt).toLocaleDateString() : 'Never'}</div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="destructive" size="sm" onClick={() => deleteTrigger(trigger.id)}>
                          <Trash2 className="h-3 w-3 mr-1" /> Delete
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
