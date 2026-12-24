'use client';

import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Trash2, ChevronUp, ChevronDown } from 'lucide-react';

type Step = { title: string; description?: string };
export function WebsiteStepsEditor({ steps, onChange }: { steps: Step[]; onChange: (steps: Step[]) => void }) {
  const prefix = useId();
  const update = (index: number, patch: Partial<Step>) => onChange(steps.map((step, i) => i === index ? { ...step, ...patch } : step));
  const move = (index: number, offset: number) => {
    const next = [...steps];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  };
  return <div className="space-y-3" data-testid="expect-steps-editor">
    <p className="text-sm font-semibold">What to expect</p>
    {!steps.length && <p className="text-xs text-muted-foreground">Add a step, then enter its heading and description. Only the details you enter appear on your website.</p>}
    {steps.map((step, index) => <div key={index} className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-1">
        <span className="text-xs font-medium">Step {index + 1}</span>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Move step ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}><ChevronUp className="h-4 w-4" /></Button>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Move step ${index + 1} down`} disabled={index === steps.length - 1} onClick={() => move(index, 1)}><ChevronDown className="h-4 w-4" /></Button>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Remove step ${index + 1}`} onClick={() => onChange(steps.filter((_, i) => i !== index))}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>
      <Label htmlFor={`${prefix}-${index}-title`}>Heading</Label>
      <Input id={`${prefix}-${index}-title`} maxLength={200} value={step.title} onChange={e => update(index, { title: e.target.value })} />
      <Label htmlFor={`${prefix}-${index}-description`}>Description</Label>
      <Textarea id={`${prefix}-${index}-description`} maxLength={5000} rows={3} value={step.description || ''} onChange={e => update(index, { description: e.target.value })} />
    </div>)}
    <Button type="button" size="sm" variant="outline" disabled={steps.length >= 20} onClick={() => onChange([...steps, { title: '', description: '' }])}><Plus className="mr-1.5 h-4 w-4" />Add step</Button>
  </div>;
}
