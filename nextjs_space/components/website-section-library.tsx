'use client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { SECTION_VARIANTS, variantOf } from '@/lib/website-section-variants';
import { isPremiumDesign } from '@/lib/website-template-gallery';
import { Check, Plus } from 'lucide-react';

// Every section that can live on "Your page", in page order. Sections with
// entries in SECTION_VARIANTS show their layout choices; the rest show a single
// card so the whole page is represented and can be added/jumped to from here.
const sections = [
  { id: 'hero', name: 'Introduction', hint: 'Help visitors recognize who you help.' },
  { id: 'whatToExpect', name: 'What to expect', hint: 'Set expectations for the first visit.' },
  { id: 'credentials', name: 'Credentials', hint: 'Show your license, training and experience.' },
  { id: 'about', name: 'About you', hint: 'Give a human introduction to your practice.' },
  { id: 'services', name: 'Services', hint: 'Make it easy to see the care you offer.' },
  { id: 'testimonials', name: 'Testimonials', hint: 'Let patient words build trust.' },
  { id: 'insurance', name: 'Insurance & payment', hint: 'Answer "do you take my plan?" up front.' },
  { id: 'faq', name: 'Common questions', hint: 'Reduce uncertainty before the first appointment.' },
  { id: 'booking', name: 'Book appointment', hint: 'Give visitors a direct way to schedule.' },
  { id: 'contact', name: 'Contact', hint: 'Give visitors a clear next step.' },
];
function MiniLayout({ id }: { id: string }) {
  return <svg viewBox="0 0 180 90" className="mb-3 h-24 w-full rounded-md bg-muted" aria-hidden="true"><rect x="12" y="10" width="55" height="5" rx="2" fill="currentColor" opacity=".45" />{id === 'split' || id === 'photo-left' ? <><rect x="12" y="24" width="56" height="52" rx="6" fill="currentColor" opacity=".16" /><path d="M82 28h82M82 40h70M82 52h78M82 64h44" stroke="currentColor" strokeWidth="5" opacity=".3" /></> : id === 'cards' || id === 'columns' || id === 'side-by-side' ? <>{[12,68,124].map(x => <rect key={x} x={x} y="27" width="44" height="49" rx="5" fill="currentColor" opacity=".2" />)}</> : id === 'accordion' ? <>{[27,45,63].map(y => <g key={y}><rect x="12" y={y} width="156" height="12" rx="3" fill="currentColor" opacity=".14" /><path d={`M150 ${y+4}h8m-4 -4v8`} stroke="currentColor" /></g>)}</> : id === 'stacked' || id === 'centered' ? <><rect x="58" y="23" width="64" height="24" rx="4" fill="currentColor" opacity=".2" /><path d="M35 59h110M50 71h80" stroke="currentColor" strokeWidth="5" opacity=".3" /></> : <path d="M12 30h150M12 45h130M12 60h145M12 75h100" stroke="currentColor" strokeWidth="6" opacity=".2" />}</svg>;
}
export function WebsiteSectionLibrary({ open, onClose, form, onChange, onSelect }: { open:boolean; onClose:()=>void; form:any; onChange:(patch:any)=>void; onSelect:(id:string)=>void }) {
  const addToPage = (id: string) => form.enabledSections.includes(id) ? form.enabledSections : [...form.enabledSections.filter((s:string) => s !== 'contact'), id, 'contact'];
  return <Dialog open={open} onOpenChange={value => { if (!value) onClose(); }}><DialogContent className="max-w-4xl max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>Your page sections</DialogTitle><DialogDescription>Every section your page can include. Pick a layout to restyle a section, or add one that is not on your page yet. Your existing text stays intact.</DialogDescription></DialogHeader><div className="space-y-7">{sections.map(section => {
    const onPage = form.enabledSections.includes(section.id);
    const variants = SECTION_VARIANTS[section.id] || [];
    return <section key={section.id}>
      <div className="flex items-center gap-2"><h3 className="font-semibold">{section.name}</h3>{onPage ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"><Check className="h-3 w-3" />On your page</span> : <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Not added</span>}</div>
      <p className="mb-3 text-sm text-muted-foreground">{section.hint}</p>
      {section.id === 'hero' && isPremiumDesign(form.designStyle) ? <p className="rounded-lg bg-muted p-4 text-sm">Your premium template has its own introduction layout. Change templates to try another, or personalize the sections below.</p>
      : variants.length > 0 ? <div className="grid gap-3 sm:grid-cols-3">{variants.map(variant => { const active = onPage && variantOf(form.sectionVariants, section.id) === variant.id; return <button key={variant.id} aria-pressed={active} onClick={() => { onChange({ enabledSections:addToPage(section.id), sectionVariants:{ ...form.sectionVariants, [section.id]:variant.id } }); onSelect(section.id); onClose(); }} className={`rounded-xl border p-3 text-left focus-visible:ring-2 focus-visible:ring-ring ${active ? 'border-primary bg-muted' : 'bg-background hover:bg-muted'}`}><MiniLayout id={variant.id} /><span className="block font-medium text-sm">{variant.name}{active ? ' · Selected' : ''}</span><span className="mt-1 block text-xs text-muted-foreground">{variant.hint}</span></button>; })}</div>
      : <div className="grid gap-3 sm:grid-cols-3"><button aria-pressed={onPage} onClick={() => { onChange({ enabledSections:addToPage(section.id) }); onSelect(section.id); onClose(); }} className={`rounded-xl border p-3 text-left focus-visible:ring-2 focus-visible:ring-ring ${onPage ? 'border-primary bg-muted' : 'bg-background hover:bg-muted'}`}><MiniLayout id="default" /><span className="block font-medium text-sm">{onPage ? 'Standard layout · Selected' : 'Standard layout'}</span><span className="mt-1 block inline-flex items-center gap-1 text-xs text-muted-foreground">{onPage ? 'Open to edit this section' : <><Plus className="h-3 w-3" />Add to your page</>}</span></button></div>}
    </section>;
  })}</div><Button variant="outline" onClick={onClose}>Back to my page</Button></DialogContent></Dialog>;
}
