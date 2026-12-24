'use client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Palette, ChevronDown, LayoutTemplate } from 'lucide-react';
import { FONT_PAIRINGS, THEME_PALETTES } from '@/lib/website-theme-presets';
import { type GalleryTemplate } from '@/lib/website-template-gallery';
import { TemplatePreviewFrame } from '@/components/template-preview-frame';

export function WebsiteStylePanel({
  form, onChange,
  featuredTemplates = [], onApplyTemplate, onPreviewTemplate, onBrowseAll, canUseAi = false,
}: {
  form: any;
  onChange: (patch: Record<string, any>) => void;
  featuredTemplates?: GalleryTemplate[];
  onApplyTemplate?: (t: GalleryTemplate) => void;
  onPreviewTemplate?: (t: GalleryTemplate) => void;
  onBrowseAll?: () => void;
  canUseAi?: boolean;
}) {
  const style = form.brandStyle || {};
  return (
    <section className="rounded-xl border bg-background p-5 space-y-4" aria-labelledby="brand-heading">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#23864f]/10" aria-hidden>
          <Palette className="h-4 w-4" style={{ color: '#23864f' }} />
        </span>
        <div>
          <h2 id="brand-heading" className="text-sm font-semibold text-[#14362a]">Choose look and feel</h2>
          <p className="text-xs text-muted-foreground">Start from a coordinated template, then fine-tune only what you need. Your words stay in place.</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {featuredTemplates.map(t => {
          const on = form.primaryColor === t.primaryColor;
          const locked = !!t.premium && !canUseAi;
          return (
            <div key={t.id}
              className={`group flex flex-col rounded-xl border-2 bg-background p-2.5 text-left transition hover:border-[#23864f]/40 ${on ? 'border-[#23864f] shadow-sm' : 'border-border'}`}>
              <button type="button" onClick={() => (locked ? onPreviewTemplate?.(t) : onApplyTemplate?.(t))}
                aria-pressed={on} aria-label={`Apply the ${t.name} look`}
                className="block w-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]">
                <div className="mb-2 h-24 overflow-hidden rounded-lg bg-muted"><TemplatePreviewFrame template={t} mode="thumb" className="h-full" /></div>
                <div className="flex items-center gap-2">
                  <span aria-hidden className="h-6 w-6 shrink-0 rounded-md" style={{ backgroundColor: t.primaryColor }} />
                  <span className="truncate text-sm font-semibold text-[#14362a]">{t.name}</span>
                </div>
              </button>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <Badge variant="secondary" className="h-4 text-[9px]">{t.premium ? 'Premium' : 'Essential'}</Badge>
                <button type="button" onClick={() => onPreviewTemplate?.(t)} className="text-xs font-medium text-[#23864f] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f] rounded">Preview</button>
              </div>
            </div>
          );
        })}
      </div>

      {onBrowseAll && (
        <Button variant="outline" className="w-full" onClick={onBrowseAll}>
          <LayoutTemplate className="mr-2 h-4 w-4" />View all templates
        </Button>
      )}

      <details className="group rounded-lg border bg-muted/30">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-4 py-3 text-sm font-medium text-[#14362a] hover:bg-muted/60">
          Fine-tune colours, fonts &amp; shapes
          <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-5 border-t p-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="brand-color">Accent colour</Label>
            <div className="mt-2 flex items-center gap-3">
              <Input id="brand-color" type="color" className="h-11 w-16 p-1" value={form.primaryColor} onChange={e => onChange({ primaryColor: e.target.value })} />
              <span className="text-sm">{form.primaryColor}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {THEME_PALETTES.map(palette => (
                <button key={palette.id} title={palette.name} aria-label={`Use ${palette.name}`} aria-pressed={form.primaryColor === palette.primaryColor}
                  className={`h-10 w-10 rounded-lg border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f] ${form.primaryColor === palette.primaryColor ? 'border-[#14362a]' : 'border-white outline outline-1 outline-border'}`}
                  style={{ background: palette.primaryColor }} onClick={() => onChange({ primaryColor: palette.primaryColor })} />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="brand-font">Typography</Label>
            <select id="brand-font" className="h-11 w-full rounded-lg border bg-background px-3 text-sm" value={form.fontPairing} onChange={e => onChange({ fontPairing: e.target.value })}>
              {FONT_PAIRINGS.map(font => <option key={font.id} value={font.id}>{font.name}</option>)}
            </select>
            <p className="text-xs text-muted-foreground">Your draft preview shows the selected font pairing.</p>
          </div>
          {([{ key: 'button', label: 'Button style', options: [['solid', 'Solid'], ['outline', 'Outlined']] }, { key: 'corners', label: 'Corner shape', options: [['crisp', 'Crisp'], ['soft', 'Soft'], ['rounded', 'Rounded']] }, { key: 'spacing', label: 'Section spacing', options: [['compact', 'Compact'], ['comfortable', 'Comfortable'], ['airy', 'Airy']] }]).map(group => (
            <div key={group.key}>
              <p className="mb-2 text-sm font-medium">{group.label}</p>
              <div className="flex flex-wrap gap-2">
                {group.options.map(([value, label]) => (
                  <Button key={value} variant={style[group.key] === value ? 'default' : 'outline'} aria-pressed={style[group.key] === value} onClick={() => onChange({ brandStyle: { ...style, [group.key]: value } })}>{label}</Button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </details>

      <p className="text-xs text-muted-foreground">Use Undo for recent changes, or save a version before experimenting. Advanced styling does not change your account-wide brand kit.</p>
    </section>
  );
}
