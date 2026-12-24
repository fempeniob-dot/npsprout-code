/**
 * Site Agent capability registry — the single source of truth for what the
 * website assistant can do. Client- AND server-safe (no server imports).
 *
 * The registry drives: the model's tool list (server), validation of every
 * step the model proposes (server + tests), the client executor's action
 * types, the "what can you do?" answer, and the registry-driven quick chips.
 *
 * Safety: a step can only ever write a field listed in its capability's
 * `fields`, after passing that field's validator. Testimonials, the provider
 * headshot, slug, domain and publish state are never in any `fields` list.
 */
import { SECTION_VARIANTS } from '@/lib/website-section-variants';
import { FONT_PAIRINGS } from '@/lib/website-theme-presets';
import { STYLABLE_SECTIONS, sanitizeSectionStyle, sanitizeSectionStyles, sanitizeImageMeta } from '@/lib/website-section-styles';
import { parseVideoUrl, sanitizeVideoBlocks, VIDEO_SUPPORTED_HINT, type VideoBlock } from '@/lib/video-embed';
import { websitePlanAllows, UPGRADE_MESSAGES, type WebsiteFeature } from '@/lib/website-plan';
import { sectionName, type ScopeInfo } from '@/lib/website-editor-targets';
import { parseHttpsUrl } from '@/lib/website-embed-providers';
import { applyListOp } from '@/lib/website-list-ops';
import { applyStylePreset } from '@/lib/website-style-presets';
import { auditReport, changesReport } from '@/lib/website-site-ops';

export type CapabilityId =
  | 'copy.set' | 'copy.review' | 'copy.item'
  | 'list.op' | 'copy.rewriteAll'
  | 'section.toggle' | 'section.reorder' | 'section.variant'
  | 'style.background' | 'style.color' | 'style.font' | 'style.preset'
  | 'site.audit' | 'site.changes'
  | 'photo.generate' | 'photo.edit' | 'photo.meta'
  | 'video.add' | 'video.remove' | 'video.move'
  | 'booking.set' | 'embed.probe' | 'booking.sticky'
  | 'contact.set' | 'seo.set' | 'seo.page' | 'seo.local'
  | 'pages.create' | 'pages.update' | 'pages.nav' | 'reviews.open'
  | 'navigate' | 'site.publish' | 'site.unpublish'
  | 'capabilities.list' | 'help' | 'localNeed.add';

export type ConfirmTier = 'none' | 'cost' | 'irreversible';
export type CapabilityGroup = 'Copy' | 'Layout' | 'Style' | 'Media' | 'Booking' | 'Contact' | 'Search' | 'Pages' | 'Reviews' | 'Navigate' | 'Publish' | 'Help' | 'Local need';

export interface Capability {
  id: CapabilityId;
  group: CapabilityGroup;
  label: string;
  /** What it does + when to use it (goes into the model's tool list). */
  description: string;
  /** Compact parameter schema shown to the model. */
  params: string;
  /** Settings fields this capability may write. */
  fields: string[];
  planFeature: WebsiteFeature | null;
  confirm: ConfirmTier;
  side: 'server' | 'client';
  /** Example request — used for "what can you do" and quick chips. */
  example: string;
  /** Where this lives in the builder (navigate target) for "where is…" answers. */
  where?: string;
}

/** Sections the agent knows (builder order). 'localNeed' is off by default. */
export const AGENT_SECTIONS = ['hero', 'whatToExpect', 'credentials', 'about', 'services', 'localNeed', 'testimonials', 'insurance', 'faq', 'booking', 'contact'];
export const COPY_FIELDS = ['heroTitle', 'heroSubtitle', 'aboutContent', 'servicesContent', 'ctaLabel', 'faqItems', 'tone'] as const;
export const TONE_IDS = ['warm', 'professional', 'clinical', 'approachable', 'calm'];
export const PANEL_TARGETS = ['settings', 'settings.booking', 'settings.search', 'settings.mobile', 'pages', 'reviews', 'design', 'content'];
export const VIEW_TARGETS = ['edit', 'preview', 'style', 'results', 'domain'];
/** Never written by any capability (enforced by validateStep + tests). */
export const LOCKED_FIELDS = ['testimonials', 'providerPhotoUrl', 'slug', 'customDomain', 'published', 'publishedContent', 'publishedAt'];
export const MAX_STEPS = 10;

export const CAPABILITIES: Capability[] = [
  { id: 'copy.set', group: 'Copy', label: 'Rewrite page text', description: 'Change headline, subtitle, About, Services, appointment button text, FAQ list or writing tone. Only facts from the practice profile or current copy.', params: '{"changes":{"heroTitle"?:string(<=80),"heroSubtitle"?:string(<=220),"aboutContent"?:string,"servicesContent"?:string,"ctaLabel"?:string(2-5 words),"faqItems"?:[{"q","a"}] FULL list,"tone"?:warm|professional|clinical|approachable|calm}}', fields: [...COPY_FIELDS], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Make the headline warmer and shorter', where: 'section:hero' },
  { id: 'copy.review', group: 'Copy', label: 'Find what to improve', description: 'Review the whole page and suggest/apply up to 4 improvements. Use only when the user asks for a review or general improvements.', params: '{}', fields: [], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Find what to improve on my page' },
  { id: 'copy.item', group: 'Copy', label: 'Edit one highlighted item', description: 'Rewrite exactly ONE highlighted item named by its target key: a FAQ question/answer (faq:N:q|faq:N:a), one service (svc:N), one step (step:N), one credential (cred:N), one insurance (ins:N), a single copy field (heroTitle, heroSubtitle, aboutContent, servicesContent, ctaLabel, seoTitle, seoDescription), nav link or footer. Leaves every other item untouched. Testimonials are NOT allowed here (patients\' own words only).', params: '{"key":"faq:2:a"|"svc:1"|"step:0"|"cred:0"|"ins:0"|"heroTitle"|"ctaLabel"|"seoTitle"|"seoDescription"|...,"instruction":"what to change","text"?:"exact replacement text"}', fields: ['faqItems', 'servicesList', 'whatToExpect', 'processSteps', 'credentials', 'insurance', 'heroTitle', 'heroSubtitle', 'aboutContent', 'servicesContent', 'ctaLabel', 'seoTitle', 'seoDescription'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Make the second FAQ answer shorter' },
  { id: 'section.toggle', group: 'Layout', label: 'Show or hide a section', description: 'Turn a page section on or off. Hero and Contact always stay on.', params: '{"section":SECTION,"on":boolean}', fields: ['enabledSections'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Hide the insurance section', where: 'section:' },
  { id: 'section.reorder', group: 'Layout', label: 'Move a section', description: 'Move a section before/after another, or up/down one place. Hero stays first, Contact last.', params: '{"section":SECTION,"before"?:SECTION,"after"?:SECTION,"direction"?:"up"|"down"}', fields: ['enabledSections'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Move FAQ above Services' },
  { id: 'section.variant', group: 'Layout', label: 'Change a section layout', description: 'Pick a pre-built layout for a section.', params: '{"section":SECTION,"variant":VARIANT_ID}', fields: ['sectionVariants'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Use the split layout for the hero' },
  { id: 'style.background', group: 'Style', label: 'Section background colour', description: 'Calm colour or gradient behind a section (not the hero — its background is the photo). For a PHOTO background use photo.generate with target bg:<section>.', params: '{"section":STYLABLE,"type":"color"|"gradient"|"default","color"?:"#hex","color2"?:"#hex","tone"?:"auto"|"light"|"dark"}', fields: ['sectionStyles'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Soft blue background on Services' },
  { id: 'style.color', group: 'Style', label: 'Brand colour', description: 'Change the site brand colour.', params: '{"color":"#hex"}', fields: ['primaryColor'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Use a calm sage green as my brand colour', where: 'view:style' },
  { id: 'style.font', group: 'Style', label: 'Fonts', description: 'Change the font pairing.', params: '{"font":FONT_ID}', fields: ['fontPairing'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Use a warmer, friendlier font', where: 'view:style' },
  { id: 'photo.generate', group: 'Media', label: 'New AI photo', description: 'Generate a calm, healthcare-appropriate photo for the hero or as a section photo background. Uses the monthly AI-photo allowance (asks first). NEVER the provider headshot.', params: '{"target":"hero"|"bg:<STYLABLE>","prompt":"short visual description, no text/logos/patients"}', fields: ['heroImageUrl', 'sectionStyles'], planFeature: 'photo-uploads', confirm: 'cost', side: 'client', example: 'Make the hero photo a sunlit, calm office', where: 'section:hero' },
  { id: 'photo.edit', group: 'Media', label: 'Edit the hero photo', description: 'Adjust the existing hero photo (lighting, warmth, crop feel). Uses the AI-photo allowance (asks first).', params: '{"prompt":"what to change"}', fields: ['heroImageUrl'], planFeature: 'photo-uploads', confirm: 'cost', side: 'client', example: 'Make the hero photo brighter and warmer' },
  { id: 'photo.meta', group: 'Media', label: 'Photo alt text and focus', description: 'Set alt text (describe the image for screen readers) and/or focal point (0-100%) for the hero photo or your photo. Does not change the image.', params: '{"slot":"hero"|"provider","alt"?:string(<=160),"focalX"?:0-100,"focalY"?:0-100}', fields: ['imageMeta'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Write alt text for the hero photo' },
  { id: 'video.add', group: 'Media', label: 'Embed a video', description: `Embed a YouTube, Vimeo or Loom link after a section. ${VIDEO_SUPPORTED_HINT}`, params: '{"url":string,"after"?:SECTION|"end","title"?:string}', fields: ['videoBlocks'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Add my intro video under About' },
  { id: 'video.remove', group: 'Media', label: 'Remove a video', description: 'Remove an embedded video, by id or by the section it sits under.', params: '{"id"?:string,"after"?:SECTION|"end"}', fields: ['videoBlocks'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Remove the video under About' },
  { id: 'video.move', group: 'Media', label: 'Move a video', description: 'Move an embedded video to sit after another section.', params: '{"id"?:string,"from"?:SECTION|"end","after":SECTION|"end"}', fields: ['videoBlocks'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Move my video to the end of the page' },
  { id: 'booking.set', group: 'Booking', label: 'Booking button or embedded calendar', description: 'Use the scheduler link as an in-page calendar (mode "embed") or the Book button link (mode "button"). The server checks the link first and falls back to the button when the scheduler blocks embedding. Use for ANY scheduler link (Google appointment schedule, Calendly, Acuity, SimplePractice, IntakeQ, Jane).', params: '{"url":string,"mode":"embed"|"button"}', fields: ['bookingType', 'bookingUrl', 'bookingEmbedUrl'], planFeature: null, confirm: 'none', side: 'server', example: 'Embed my Calendly calendar on the page', where: 'section:booking' },
  { id: 'embed.probe', group: 'Booking', label: 'Check a scheduler link', description: 'Check whether a scheduler link can be shown inside the page, without changing anything.', params: '{"url":string}', fields: [], planFeature: null, confirm: 'none', side: 'server', example: 'Can my Google booking link be embedded?' },
  { id: 'booking.sticky', group: 'Booking', label: 'Sticky mobile Book button', description: 'Turn the sticky Book button on phones on or off (needs a booking link).', params: '{"on":boolean}', fields: ['stickyBooking'], planFeature: null, confirm: 'none', side: 'client', example: 'Turn on the sticky Book button on mobile', where: 'panel:settings.mobile' },
  { id: 'contact.set', group: 'Contact', label: 'Contact email and phone', description: 'Set contact email/phone ONLY to values the user typed. Never invent them; ask if missing.', params: '{"email"?:string,"phone"?:string}', fields: ['contactEmail', 'contactPhone'], planFeature: null, confirm: 'none', side: 'client', example: 'Change my contact email', where: 'section:contact' },
  { id: 'seo.set', group: 'Search', label: 'Search title and description', description: 'Write the Google search title (<=60 chars) and description (<=155 chars) from verified practice facts.', params: '{"title"?:string(<=60),"description"?:string(<=155)}', fields: ['seoTitle', 'seoDescription'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Write my search title and description', where: 'panel:settings.search' },
  { id: 'seo.local', group: 'Search', label: 'Local search suggestions', description: 'Suggest 10 local search phrases plus a city-aware search title/description and 3 local FAQ questions, grounded in the practice city/ZIP, specialties and verified local demand data. Estimates — shown as a preview the user approves. Use for "help me rank locally", "local SEO", "get found in <city>".', params: '{"focus"?:string}', fields: ['seoTitle', 'seoDescription', 'faqItems'], planFeature: 'ai-editing', confirm: 'none', side: 'server', example: 'Suggest local search keywords for my city', where: 'panel:settings.search' },
  { id: 'seo.page', group: 'Search', label: 'Service page search title and description', description: 'Write the Google search title (<=60 chars) and description (<=155 chars) for ONE service page, found by id or title, from verified facts. Use for "write the search title for my ADHD page".', params: '{"id"?:string,"match"?:string,"seoTitle"?:string(<=60),"seoDescription"?:string(<=155)}', fields: [], planFeature: 'service-pages', confirm: 'none', side: 'client', example: 'Write the search title for my ADHD page', where: 'panel:pages' },
  { id: 'pages.create', group: 'Pages', label: 'New service page', description: 'Create a dedicated service page with its own URL. Draft only from verified facts.', params: '{"title":string,"heroHeadline"?:string,"content"?:string}', fields: [], planFeature: 'service-pages', confirm: 'none', side: 'client', example: 'Create a service page for ADHD evaluations', where: 'panel:pages' },
  { id: 'pages.update', group: 'Pages', label: 'Update a service page', description: 'Change an existing service page found by id or title.', params: '{"id"?:string,"match"?:string,"title"?:string,"heroHeadline"?:string,"content"?:string}', fields: [], planFeature: 'service-pages', confirm: 'none', side: 'client', example: 'Shorten my medication management page', where: 'panel:pages' },
  { id: 'pages.nav', group: 'Pages', label: 'Show, hide or reorder service pages', description: 'Show or hide a service page in the site menu, or move it up, down, to the top or to the bottom of the menu order. Found by id or title. Does not change the page text. Use for "hide my ADHD page", "move medication management to the top".', params: '{"id"?:string,"match"?:string,"op":"show"|"hide"|"up"|"down"|"top"|"bottom"}', fields: [], planFeature: 'service-pages', confirm: 'none', side: 'client', example: 'Hide my ADHD page from the menu', where: 'panel:pages' },
  { id: 'reviews.open', group: 'Reviews', label: 'Open reviews', description: 'Open the reviews manager. The assistant NEVER writes a testimonial — patients\' own words only.', params: '{"name"?:string}', fields: [], planFeature: null, confirm: 'none', side: 'client', example: 'Add a testimonial', where: 'panel:reviews' },
  { id: 'navigate', group: 'Navigate', label: 'Go to a place', description: 'Scroll to a section, open a settings panel or switch view. Use for "show me…", "where is…", "open…" and after edits.', params: '{"to":"section:<SECTION>"|"panel:<settings|settings.booking|settings.search|settings.mobile|pages|reviews|design|content>"|"view:<edit|preview|style|results|domain>"}', fields: [], planFeature: null, confirm: 'none', side: 'client', example: 'Show me the booking settings' },
  { id: 'site.publish', group: 'Publish', label: 'Publish', description: 'Publish the current draft live (asks for confirmation).', params: '{}', fields: [], planFeature: null, confirm: 'irreversible', side: 'client', example: 'Publish my site' },
  { id: 'site.unpublish', group: 'Publish', label: 'Unpublish', description: 'Take the site offline (asks for confirmation).', params: '{}', fields: [], planFeature: null, confirm: 'irreversible', side: 'client', example: 'Take my site offline' },
  { id: 'capabilities.list', group: 'Help', label: 'What I can do', description: 'List everything the assistant can do on this plan.', params: '{}', fields: [], planFeature: null, confirm: 'none', side: 'server', example: 'What can you do?' },
  { id: 'help', group: 'Help', label: 'How do I…', description: 'Explain how to do something and where it lives.', params: '{"topic":string}', fields: [], planFeature: null, confirm: 'none', side: 'server', example: 'Where do I change fonts?' },
  { id: 'localNeed.add', group: 'Local need', label: 'Local need section', description: 'Turn on the "Local need" section showing the verified local demand figure for the practice ZIP (number is locked, never written by AI).', params: '{"on"?:boolean}', fields: ['enabledSections'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Add my local demand stat', where: 'section:localNeed' },
  { id: 'copy.rewriteAll', group: 'Copy', label: 'Rewrite the whole page in one voice', description: 'Rewrite ALL page copy together — headline, subtitle, About, Services and FAQ wording — to a new tone or reading level in one cohesive pass, keeping every fact unchanged. Use for "rewrite my whole site warmer", "make everything simpler". Never touches testimonials, credentials, insurance, prices or contact details. Shows a preview you approve first.', params: '{"tone"?:"warm"|"professional"|"clinical"|"approachable"|"calm","instruction"?:string}', fields: [...COPY_FIELDS], planFeature: 'ai-editing', confirm: 'none', side: 'server', example: 'Rewrite my whole page warmer and simpler' },
  { id: 'list.op', group: 'Layout', label: 'Add, remove or reorder a list item', description: 'Add, remove or move ONE item in a repeatable section: FAQ (faqItems), services (servicesList or servicesContent), or "what to expect" (whatToExpect). Use for "add a FAQ", "remove the 3rd service", "move that step up". Testimonials are NOT allowed (manage in Reviews).', params: '{"field":"faqItems"|"servicesList"|"whatToExpect"|"servicesContent","op":"add"|"remove"|"move","index"?:0-based,"to"?:number|"top"|"bottom","item"?:{"q","a"}|{"name","description"?}|{"title","description"?}|string}', fields: ['faqItems', 'servicesList', 'whatToExpect', 'servicesContent'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Add a FAQ about insurance' },
  { id: 'style.preset', group: 'Style', label: 'Spacing, corners and buttons', description: 'Adjust the overall feel: spacing (compact/comfortable/airy), corner rounding (crisp/soft/rounded) and button style (solid/outline). Renders instantly.', params: '{"spacing"?:"compact"|"comfortable"|"airy","corners"?:"crisp"|"soft"|"rounded","button"?:"solid"|"outline"}', fields: ['brandStyle'], planFeature: 'ai-editing', confirm: 'none', side: 'client', example: 'Make the layout more airy with rounded corners', where: 'view:style' },
  { id: 'site.audit', group: 'Help', label: 'Check my page before publishing', description: 'Review the whole page for blocking issues (missing headline, contact, booking link, placeholder or marketing-slop text, search title/description) and report them in plain English. Changes nothing.', params: '{}', fields: [], planFeature: null, confirm: 'none', side: 'server', example: 'Is my page ready to publish?' },
  { id: 'site.changes', group: 'Help', label: 'What will publish', description: 'Summarise what is different in the current draft compared with the last published version. Changes nothing.', params: '{}', fields: [], planFeature: null, confirm: 'none', side: 'server', example: 'What has changed since I last published?' },
];

export const CAPABILITY_BY_ID: Record<string, Capability> = Object.fromEntries(CAPABILITIES.map((c) => [c.id, c]));
/** Every field any capability may write. */
export const AGENT_FIELDS: string[] = Array.from(new Set(CAPABILITIES.flatMap((c) => c.fields)));

// ---------- actions returned to the client ----------

export type AgentAction =
  | { kind: 'patch'; tool: CapabilityId; patch: Record<string, unknown>; targets: string[]; label: string }
  | { kind: 'navigate'; tool: CapabilityId; to: string; label: string }
  | { kind: 'photo'; tool: 'photo.generate' | 'photo.edit'; target: string; mode: 'new' | 'edit'; prompt: string; label: string }
  | { kind: 'page'; tool: 'pages.create' | 'pages.update' | 'pages.nav' | 'seo.page'; op: 'create' | 'update' | 'show' | 'hide' | 'up' | 'down' | 'top' | 'bottom' | 'seo'; id?: string; title?: string; heroHeadline?: string; content?: string; seoTitle?: string; seoDescription?: string; label: string }
  | { kind: 'publish'; tool: 'site.publish' | 'site.unpublish'; op: 'publish' | 'unpublish'; label: string }
  | { kind: 'review'; tool: 'copy.review'; label: string }
  | { kind: 'watchEmbed'; tool: 'booking.set'; embedUrl: string; fallbackUrl: string; label: string }
  | { kind: 'message'; tool: CapabilityId; text: string; label: string };

export interface AgentStep { tool: string; params?: any; why?: string }

export interface AgentContext {
  plan: unknown;
  /** Working snapshot — validateStep mutates it so later steps build on earlier ones. */
  current: Record<string, any>;
  scope: (ScopeInfo & { keys: string[] }) | null;
  /** Text the user actually typed (this turn + remembered turns) — contact values must appear here. */
  userText: string;
  servicePages: Array<{ id: string; title: string }>;
  /** Whether a verified local-demand figure exists (Local need section). */
  localNeedAvailable?: boolean;
  /** Practice profile facts (for the audit's factual warnings). */
  profile?: any;
  /** Last published content snapshot (for the changes summary). */
  publishedContent?: any;
  /** Whether the site is currently published. */
  published?: boolean;
}

export type StepResult =
  | { ok: true; actions: AgentAction[]; note?: string; probe?: { url: string; mode: 'embed' | 'button' | 'check' }; rewriteAll?: { tone?: string; instruction?: string; fields: string[] }; seoLocal?: { focus?: string } }
  | { ok: false; error: string; gated?: WebsiteFeature; outOfScope?: boolean };

// ---------- helpers ----------

const HEX = /^#[0-9a-fA-F]{6}$/;
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
export const cleanText = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/[<>]/g, '').replace(/\s+\n/g, '\n').trim().slice(0, max) : '');
const isSection = (s: unknown): s is string => typeof s === 'string' && AGENT_SECTIONS.includes(s);

export function sanitizeFaq(val: unknown): Array<{ q: string; a: string }> {
  if (!Array.isArray(val)) return [];
  return val
    .map((item: any) => ({ q: cleanText(item?.q ?? item?.question, 200), a: cleanText(item?.a ?? item?.answer, 1200) }))
    .filter((item) => item.q && item.a)
    .slice(0, 12);
}

/** Trim to a limit at a word boundary (SEO lengths). */
export function trimToWords(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const i = cut.lastIndexOf(' ');
  return (i > max * 0.6 ? cut.slice(0, i) : s.slice(0, max)).replace(/[\s,;:–—-]+$/, '');
}

/** Hero first, Contact last, known sections only, no duplicates. */
export function normalizeSectionOrder(list: string[]): string[] {
  const mid = list.filter((s, i) => isSection(s) && s !== 'hero' && s !== 'contact' && list.indexOf(s) === i);
  return ['hero', ...mid, 'contact'];
}

function enabledOf(current: Record<string, any>): string[] {
  const list = Array.isArray(current.enabledSections) ? current.enabledSections.filter((s: unknown) => typeof s === 'string') : [];
  return list.length ? list : ['hero', 'about', 'services', 'booking', 'contact'];
}

const digits = (s: string) => s.replace(/\D/g, '');

export function planGateMessage(feature: WebsiteFeature): string {
  return UPGRADE_MESSAGES[feature];
}

/** Capabilities usable with this selection (all when nothing is marked). */
export function capabilityInScope(cap: Capability, scope: AgentContext['scope']): boolean {
  if (!scope || !scope.keys.length) return true;
  if (['navigate', 'help', 'capabilities.list', 'reviews.open', 'copy.review', 'embed.probe', 'site.publish', 'site.unpublish', 'site.audit', 'site.changes'].includes(cap.id)) return true;
  if (cap.id === 'photo.generate' || cap.id === 'photo.edit') return scope.photoTargets.length > 0;
  if (cap.id.startsWith('video.')) return scope.keys.some((k) => k.startsWith('video:') || k.startsWith('section:'));
  if (cap.id === 'photo.meta') return scope.keys.some((k) => k.startsWith('img:'));
  return cap.fields.some((f) => scope.fields.includes(f));
}

/** Capabilities for the model's tool list, with plan gate flags. */
export function capabilitiesFor(plan: unknown, scope: AgentContext['scope']): Array<Capability & { locked: boolean }> {
  return CAPABILITIES.filter((c) => capabilityInScope(c, scope)).map((c) => ({ ...c, locked: !!c.planFeature && !websitePlanAllows(plan, c.planFeature) }));
}

/** "What can you do?" — generated from the registry, never hand-written. */
export function describeCapabilities(plan: unknown): string {
  const groups = new Map<string, string[]>();
  const locked: string[] = [];
  for (const c of CAPABILITIES) {
    if (c.id === 'capabilities.list' || c.id === 'help' || c.id === 'embed.probe') continue;
    if (c.planFeature && !websitePlanAllows(plan, c.planFeature)) { locked.push(c.label.toLowerCase()); continue; }
    const g = groups.get(c.group) || [];
    g.push(`${c.label.toLowerCase()} (“${c.example}”)`);
    groups.set(c.group, g);
  }
  const lines = Array.from(groups.entries()).map(([g, items]) => `${g}: ${items.join('; ')}.`);
  if (locked.length) lines.push(`On the Starter website: ${Array.from(new Set(locked)).join(', ')}.`);
  lines.push('I never write testimonials, never change your headshot, slug or domain, and only embed approved scheduler or video links.');
  return lines.join('\n');
}

/** Pick the capability that best answers a "how do I / where is" topic. */
export function helpFor(topic: string): { text: string; to?: string } {
  const t = (topic || '').toLowerCase();
  const words = t.split(/[^a-z]+/).filter((w) => w.length > 2);
  let best: Capability | null = null;
  let bestScore = 0;
  for (const c of CAPABILITIES) {
    if (c.id === 'help' || c.id === 'capabilities.list') continue;
    const hay = `${c.label} ${c.description} ${c.example} ${c.group}`.toLowerCase();
    const score = words.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0);
    if (score > bestScore) { best = c; bestScore = score; }
  }
  if (!best) return { text: 'Tell me what you want to change in your own words — for example “make the headline warmer” or “embed my booking calendar” — and I’ll do it and show you where it lives.' };
  const to = best.where && best.where !== 'section:' ? best.where : undefined;
  return { text: `${best.label}: ${best.description} Try: “${best.example}”.`, to };
}

function gate(cap: Capability, plan: unknown): StepResult | null {
  if (cap.planFeature && !websitePlanAllows(plan, cap.planFeature)) return { ok: false, error: planGateMessage(cap.planFeature), gated: cap.planFeature };
  return null;
}

const patch = (tool: CapabilityId, p: Record<string, unknown>, targets: string[], label: string): AgentAction => ({ kind: 'patch', tool, patch: p, targets, label });

// ---------- validation ----------

/**
 * Validate one model-proposed step. On success returns the client actions and
 * applies the change to ctx.current so later steps build on it. Never throws.
 */
export function validateStep(step: AgentStep, ctx: AgentContext): StepResult {
  try {
    return validateInner(step, ctx);
  } catch {
    return { ok: false, error: 'That step could not be read.' };
  }
}

function validateInner(step: AgentStep, ctx: AgentContext): StepResult {
  const cap = step && typeof step.tool === 'string' ? CAPABILITY_BY_ID[step.tool] : undefined;
  if (!cap) return { ok: false, error: `Unknown tool “${String(step?.tool).slice(0, 40)}”. Use only the listed tools.` };
  const p = step.params && typeof step.params === 'object' && !Array.isArray(step.params) ? step.params : {};
  if (!capabilityInScope(cap, ctx.scope)) return { ok: false, error: `${cap.label} is outside what you marked on the page.`, outOfScope: true };
  const cur = ctx.current;

  switch (cap.id) {
    case 'copy.set': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const raw = p.changes && typeof p.changes === 'object' ? p.changes : p;
      const out: Record<string, unknown> = {};
      const allowed = ctx.scope && ctx.scope.keys.length ? COPY_FIELDS.filter((f) => ctx.scope!.fields.includes(f) || (f === 'tone' && ctx.scope!.fields.length > 0)) : [...COPY_FIELDS];
      for (const key of Object.keys(raw)) {
        if (!(COPY_FIELDS as readonly string[]).includes(key)) return { ok: false, error: `copy.set cannot change “${key.slice(0, 40)}”.` };
        if (!allowed.includes(key as any)) continue;
        const v = (raw as any)[key];
        if (key === 'tone') { if (TONE_IDS.includes(v)) out.tone = v; continue; }
        if (key === 'faqItems') {
          let items = sanitizeFaq(v);
          if (!items.length) continue;
          const faqKeys = (ctx.scope?.keys || []).filter((k) => k.startsWith('faq:'));
          if (faqKeys.length && !(ctx.scope?.keys || []).includes('section:faq')) {
            const base = sanitizeFaq(cur.faqItems);
            for (const k of faqKeys) {
              const [, idxRaw, part] = k.split(':');
              const idx = Number(idxRaw);
              if (!base[idx] || !items[idx]) continue;
              base[idx] = part === 'q' ? { ...base[idx], q: items[idx].q } : { ...base[idx], a: items[idx].a };
            }
            items = base;
          }
          out.faqItems = items;
          continue;
        }
        const max = key === 'heroTitle' ? 80 : key === 'heroSubtitle' ? 220 : key === 'ctaLabel' ? 40 : 4000;
        const s = cleanText(v, max);
        if (s) out[key] = s;
      }
      if (!Object.keys(out).length) return { ok: false, error: 'copy.set had no valid text changes.' };
      Object.assign(cur, out);
      return { ok: true, actions: [patch(cap.id, out, Object.keys(out).map((k) => (k === 'faqItems' ? 'section:faq' : k === 'tone' ? 'section:hero' : k)), 'Updated the text')] };
    }

    case 'copy.review': {
      const g = gate(cap, ctx.plan); if (g) return g;
      return { ok: true, actions: [{ kind: 'review', tool: 'copy.review', label: 'Reviewing your page' }] };
    }

    case 'copy.item': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const key = typeof p.key === 'string' ? p.key : '';
      const text = cleanText(p.text ?? p.value, 4000);
      if (!key) return { ok: false, error: 'copy.item needs the target key of the item to edit.' };
      if (!text) return { ok: false, error: 'copy.item needs the replacement text. Write the new wording in "text".' };
      if (key.startsWith('testimonial')) return { ok: false, error: 'Testimonials are the patients\' own words — they cannot be rewritten.' };
      // Single plain-copy fields.
      const singleMax: Record<string, number> = { heroTitle: 80, heroSubtitle: 220, ctaLabel: 40, aboutContent: 4000, servicesContent: 4000, seoTitle: 60, seoDescription: 155 };
      if (key in singleMax) {
        const s = cleanText(text, singleMax[key]);
        if (!s) return { ok: false, error: `copy.item produced empty text for ${key}.` };
        cur[key] = s;
        return { ok: true, actions: [patch(cap.id, { [key]: s }, [key], `Updated ${key}`)] };
      }
      const parts = key.split(':');
      // FAQ question / answer — merge one line into the full list.
      if (parts[0] === 'faq') {
        const idx = Number(parts[1]);
        const part = parts[2];
        const base = sanitizeFaq(cur.faqItems);
        if (!base[idx]) return { ok: false, error: `There is no FAQ item ${idx + 1} to edit.` };
        base[idx] = part === 'q' ? { ...base[idx], q: cleanText(text, 200) } : { ...base[idx], a: cleanText(text, 1200) };
        cur.faqItems = base;
        return { ok: true, actions: [patch(cap.id, { faqItems: base }, ['section:faq'], `Updated FAQ ${idx + 1}`)] };
      }
      // A single service line (servicesContent is a newline list).
      if (parts[0] === 'svc') {
        const idx = Number(parts[1]);
        const lines = String(cur.servicesContent || '').split('\n');
        if (lines[idx] == null) return { ok: false, error: `There is no service ${idx + 1} to edit.` };
        lines[idx] = cleanText(text, 200);
        const next = lines.join('\n');
        cur.servicesContent = next;
        return { ok: true, actions: [patch(cap.id, { servicesContent: next }, ['servicesContent'], `Updated service ${idx + 1}`)] };
      }
      return { ok: false, error: `copy.item does not edit "${key.slice(0, 30)}" — those values are set from your practice profile, not rewritten.` };
    }

    case 'section.toggle':
    case 'localNeed.add': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const section = cap.id === 'localNeed.add' ? 'localNeed' : p.section;
      if (!isSection(section)) return { ok: false, error: `Unknown section “${String(section).slice(0, 30)}”. Use one of: ${AGENT_SECTIONS.join(', ')}.` };
      if (section === 'hero' || section === 'contact') return { ok: false, error: `${sectionName(section)} always stays on.` };
      if (section === 'localNeed' && ctx.localNeedAvailable === false) return { ok: false, error: 'There is no verified local demand figure for your ZIP yet, so the Local need section would be empty. Add your practice ZIP in your profile first.' };
      const on = cap.id === 'localNeed.add' ? p.on !== false : p.on !== false;
      const list = enabledOf(cur).filter((s) => s !== section);
      if (on) {
        const order = AGENT_SECTIONS.indexOf(section);
        const idx = list.findIndex((s) => AGENT_SECTIONS.indexOf(s) > order);
        list.splice(idx < 0 ? list.length : idx, 0, section);
      }
      const next = normalizeSectionOrder(list);
      cur.enabledSections = next;
      const actions: AgentAction[] = [patch(cap.id, { enabledSections: next }, on ? [`section:${section}`] : [], on ? `Showed ${sectionName(section)}` : `Hid ${sectionName(section)}`)];
      if (on) actions.push({ kind: 'navigate', tool: cap.id, to: `section:${section}`, label: `Showing ${sectionName(section)}` });
      return { ok: true, actions };
    }

    case 'section.reorder': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const section = p.section;
      if (!isSection(section) || section === 'hero' || section === 'contact') return { ok: false, error: 'Pick a section to move (Hero stays first and Contact last).' };
      let list = enabledOf(cur);
      if (!list.includes(section)) list = normalizeSectionOrder([...list.slice(0, -1), section, 'contact']);
      const without = list.filter((s) => s !== section);
      let idx: number;
      if (isSection(p.before)) idx = without.indexOf(p.before);
      else if (isSection(p.after)) idx = without.indexOf(p.after) + 1;
      else if (p.direction === 'up' || p.direction === 'down') idx = list.indexOf(section) + (p.direction === 'up' ? -1 : 1);
      else return { ok: false, error: 'section.reorder needs before, after or direction.' };
      if (idx < 0) return { ok: false, error: 'The section to move next to is not on the page.' };
      without.splice(Math.max(1, Math.min(idx, without.length - 1)), 0, section);
      const next = normalizeSectionOrder(without);
      cur.enabledSections = next;
      return { ok: true, actions: [patch(cap.id, { enabledSections: next }, [`section:${section}`], `Moved ${sectionName(section)}`), { kind: 'navigate', tool: cap.id, to: `section:${section}`, label: '' }] };
    }

    case 'section.variant': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const options = SECTION_VARIANTS[p.section] || [];
      if (!options.length) return { ok: false, error: `“${String(p.section).slice(0, 30)}” has no layout options. Sections with layouts: ${Object.keys(SECTION_VARIANTS).join(', ')}.` };
      if (!options.some((v) => v.id === p.variant)) return { ok: false, error: `Layout for ${p.section} must be one of: ${options.map((v) => v.id).join(', ')}.` };
      if (ctx.scope?.keys.length && ctx.scope.sections.length && !ctx.scope.sections.includes(p.section)) return { ok: false, error: 'That section is outside what you marked.', outOfScope: true };
      const next = { ...(cur.sectionVariants && typeof cur.sectionVariants === 'object' ? cur.sectionVariants : {}), [p.section]: p.variant };
      cur.sectionVariants = next;
      return { ok: true, actions: [patch(cap.id, { sectionVariants: next }, [`section:${p.section}`], `Changed the ${sectionName(p.section)} layout`), { kind: 'navigate', tool: cap.id, to: `section:${p.section}`, label: '' }] };
    }

    case 'style.background': {
      const g = gate(cap, ctx.plan); if (g) return g;
      if (!STYLABLE_SECTIONS.includes(p.section)) return { ok: false, error: `Backgrounds can be set on: ${STYLABLE_SECTIONS.join(', ')}. The hero background is its photo — use photo.generate target "hero".` };
      if (ctx.scope?.keys.length && ctx.scope.sections.length && !ctx.scope.sections.includes(p.section)) return { ok: false, error: 'That section is outside what you marked.', outOfScope: true };
      const base = sanitizeSectionStyles(cur.sectionStyles, { allowImage: true });
      if (p.type === 'default') delete base[p.section];
      else {
        const s = sanitizeSectionStyle({ type: p.type, color: p.color, color2: p.color2, tone: p.tone }, { allowImage: false });
        if (!s) return { ok: false, error: 'style.background needs type color (with color "#hex") or gradient (color + color2), or default.' };
        base[p.section] = s;
      }
      cur.sectionStyles = base;
      return { ok: true, actions: [patch(cap.id, { sectionStyles: base }, [`bg:${p.section}`], `Changed the ${sectionName(p.section)} background`), { kind: 'navigate', tool: cap.id, to: `section:${p.section}`, label: '' }] };
    }

    case 'style.color': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const c = typeof p.color === 'string' ? p.color.trim() : '';
      if (!HEX.test(c)) return { ok: false, error: 'style.color needs a hex colour like "#4a7c6f".' };
      cur.primaryColor = c;
      return { ok: true, actions: [patch(cap.id, { primaryColor: c }, ['section:hero'], 'Changed the brand colour')] };
    }

    case 'style.font': {
      const g = gate(cap, ctx.plan); if (g) return g;
      if (!FONT_PAIRINGS.some((f) => f.id === p.font)) return { ok: false, error: `Font must be one of: ${FONT_PAIRINGS.map((f) => f.id).join(', ')}.` };
      cur.fontPairing = p.font;
      return { ok: true, actions: [patch(cap.id, { fontPairing: p.font }, ['section:hero'], 'Changed the fonts')] };
    }

    case 'photo.generate':
    case 'photo.edit': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const target = cap.id === 'photo.edit' ? 'hero' : p.target;
      const valid = target === 'hero' || (typeof target === 'string' && target.startsWith('bg:') && STYLABLE_SECTIONS.includes(target.slice(3)));
      if (!valid) return { ok: false, error: `Photo target must be "hero" or bg:<${STYLABLE_SECTIONS.join('|')}>. Your own headshot is never AI-generated.` };
      if (ctx.scope?.keys.length && !ctx.scope.photoTargets.includes(target)) return { ok: false, error: 'That photo is outside what you marked.', outOfScope: true };
      const prompt = cleanText(p.prompt, 400);
      if (!prompt) return { ok: false, error: 'Describe the photo in a few words.' };
      const mode = cap.id === 'photo.edit' ? 'edit' : 'new';
      if (mode === 'edit' && !cur.heroImageUrl) return { ok: false, error: 'There is no hero photo to edit yet — use photo.generate instead.' };
      return { ok: true, actions: [{ kind: 'photo', tool: cap.id, target, mode, prompt, label: target === 'hero' ? 'New hero photo' : `Photo background for ${sectionName(target.slice(3))}` }] };
    }

    case 'photo.meta': {
      const g = gate(cap, ctx.plan); if (g) return g;
      if (p.slot !== 'hero' && p.slot !== 'provider') return { ok: false, error: 'photo.meta slot must be "hero" or "provider".' };
      const merged = sanitizeImageMeta({ ...(cur.imageMeta || {}), [p.slot]: { ...((cur.imageMeta || {})[p.slot] || {}), ...(typeof p.alt === 'string' ? { alt: p.alt } : {}), ...(p.focalX !== undefined ? { focalX: p.focalX } : {}), ...(p.focalY !== undefined ? { focalY: p.focalY } : {}) } });
      if (!merged[p.slot]) return { ok: false, error: 'photo.meta needs alt text or a focal point.' };
      cur.imageMeta = merged;
      return { ok: true, actions: [patch(cap.id, { imageMeta: merged }, [`img:${p.slot}`], p.slot === 'hero' ? 'Updated the hero photo details' : 'Updated your photo details')] };
    }

    case 'video.add': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const parsed = parseVideoUrl(typeof p.url === 'string' ? p.url : '');
      if (!parsed.ok || !parsed.embedUrl || !parsed.host) return { ok: false, error: parsed.error || VIDEO_SUPPORTED_HINT };
      const after = isSection(p.after) ? p.after : '';
      const id = `vid_${Math.random().toString(36).slice(2, 10)}`;
      const block: VideoBlock = { id, host: parsed.host, embedUrl: parsed.embedUrl, after, ...(cleanText(p.title, 120) ? { title: cleanText(p.title, 120) } : {}) };
      const next = sanitizeVideoBlocks([...(Array.isArray(cur.videoBlocks) ? cur.videoBlocks : []), block]);
      cur.videoBlocks = next;
      return { ok: true, actions: [patch(cap.id, { videoBlocks: next }, [`video:${id}`], after ? `Embedded the video after ${sectionName(after)}` : 'Embedded the video at the bottom'), { kind: 'navigate', tool: cap.id, to: `video:${id}`, label: '' }] };
    }

    case 'video.remove':
    case 'video.move': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const list = sanitizeVideoBlocks(cur.videoBlocks);
      if (!list.length) return { ok: false, error: 'There are no videos on the page yet.' };
      const from = cap.id === 'video.move' ? p.from : p.after;
      const scoped = (ctx.scope?.keys || []).filter((k) => k.startsWith('video:')).map((k) => k.slice(6));
      const norm = (a: string) => (a === 'end' ? '' : a);
      const match = list.find((v) => (p.id && v.id === p.id) || (scoped.length === 1 && v.id === scoped[0]))
        || (typeof from === 'string' ? list.find((v) => norm(v.after) === norm(from)) : undefined)
        || (list.length === 1 ? list[0] : undefined);
      if (!match) return { ok: false, error: 'Which video? Tell me the section it sits under.' };
      let next: VideoBlock[];
      if (cap.id === 'video.remove') next = list.filter((v) => v.id !== match.id);
      else {
        const to = p.after === 'end' ? '' : isSection(p.after) ? p.after : null;
        if (to === null) return { ok: false, error: 'Where should the video go? Name a section or "end".' };
        next = list.map((v) => (v.id === match.id ? { ...v, after: to } : v));
      }
      cur.videoBlocks = next;
      return { ok: true, actions: [patch(cap.id, { videoBlocks: next }, cap.id === 'video.move' ? [`video:${match.id}`] : [], cap.id === 'video.remove' ? 'Removed the video' : 'Moved the video')] };
    }

    case 'booking.set':
    case 'embed.probe': {
      const u = parseHttpsUrl(p.url);
      if (!u) return { ok: false, error: 'A scheduler link must be a complete https:// address.' };
      const mode = cap.id === 'embed.probe' ? 'check' : p.mode === 'button' ? 'button' : 'embed';
      return { ok: true, actions: [], probe: { url: u.toString(), mode } };
    }

    case 'booking.sticky': {
      const on = p.on !== false;
      if (on && !(typeof cur.bookingUrl === 'string' && /^https?:\/\//.test(cur.bookingUrl))) return { ok: false, error: 'The sticky Book button needs a booking link first — paste your scheduler link and I’ll set both.' };
      cur.stickyBooking = on;
      return { ok: true, actions: [patch(cap.id, { stickyBooking: on }, ['bookingUrl'], on ? 'Turned on the sticky mobile Book button' : 'Turned off the sticky mobile Book button')] };
    }

    case 'contact.set': {
      const out: Record<string, string> = {};
      const said = ctx.userText.toLowerCase();
      if (typeof p.email === 'string' && p.email.trim()) {
        const e = p.email.trim();
        if (!EMAIL.test(e)) return { ok: false, error: 'That email address does not look complete.' };
        if (!said.includes(e.toLowerCase())) return { ok: false, error: 'I only set contact details you type yourself. What email should visitors use?' };
        out.contactEmail = e;
      }
      if (typeof p.phone === 'string' && p.phone.trim()) {
        const ph = cleanText(p.phone, 30);
        const d = digits(ph);
        if (d.length < 7 || d.length > 15) return { ok: false, error: 'That phone number does not look complete.' };
        if (!digits(ctx.userText).includes(d)) return { ok: false, error: 'I only set contact details you type yourself. What phone number should visitors use?' };
        out.contactPhone = ph;
      }
      if (!Object.keys(out).length) return { ok: false, error: 'What email or phone number should visitors use?' };
      Object.assign(cur, out);
      return { ok: true, actions: [patch(cap.id, out, Object.keys(out), 'Updated your contact details'), { kind: 'navigate', tool: cap.id, to: 'section:contact', label: '' }] };
    }

    case 'seo.set': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const out: Record<string, string> = {};
      const title = trimToWords(cleanText(p.title, 200), 60);
      const desc = trimToWords(cleanText(p.description, 400), 155);
      if (title) out.seoTitle = title;
      if (desc) out.seoDescription = desc;
      if (!Object.keys(out).length) return { ok: false, error: 'seo.set needs a title and/or description.' };
      Object.assign(cur, out);
      return { ok: true, actions: [patch(cap.id, out, [], 'Updated your search title and description'), { kind: 'navigate', tool: cap.id, to: 'panel:settings.search', label: '' }] };
    }

    case 'pages.create':
    case 'pages.update': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const title = cleanText(p.title, 120);
      const heroHeadline = cleanText(p.heroHeadline, 160) || undefined;
      const content = cleanText(p.content, 6000) || undefined;
      if (cap.id === 'pages.create') {
        if (!title) return { ok: false, error: 'What should the new service page be called?' };
        return { ok: true, actions: [{ kind: 'page', tool: cap.id, op: 'create', title, heroHeadline, content, label: `Created the “${title}” page` }, { kind: 'navigate', tool: cap.id, to: 'panel:pages', label: '' }] };
      }
      const needle = cleanText(p.match || p.title, 120).toLowerCase();
      const page = ctx.servicePages.find((s) => s.id === p.id) || ctx.servicePages.find((s) => needle && s.title.toLowerCase().includes(needle)) || ctx.servicePages.find((s) => needle && needle.includes(s.title.toLowerCase()));
      if (!page) return { ok: false, error: ctx.servicePages.length ? `Which page? You have: ${ctx.servicePages.map((s) => s.title).join(', ')}.` : 'You have no service pages yet — I can create one.' };
      if (!(p.match && title) && !heroHeadline && !content) return { ok: false, error: 'What should change on that page?' };
      return { ok: true, actions: [{ kind: 'page', tool: cap.id, op: 'update', id: page.id, title: p.match ? title || undefined : undefined, heroHeadline, content, label: `Updated the “${page.title}” page` }, { kind: 'navigate', tool: cap.id, to: 'panel:pages', label: '' }] };
    }

    case 'pages.nav': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const op = cleanText(p.op, 20).toLowerCase();
      const OPS = ['show', 'hide', 'up', 'down', 'top', 'bottom'];
      if (!OPS.includes(op)) return { ok: false, error: 'Should I show, hide, or move that page up, down, to the top or to the bottom?' };
      const needle = cleanText(p.match || p.title, 120).toLowerCase();
      const page = ctx.servicePages.find((s) => s.id === p.id) || ctx.servicePages.find((s) => needle && s.title.toLowerCase().includes(needle)) || ctx.servicePages.find((s) => needle && needle.includes(s.title.toLowerCase()));
      if (!page) return { ok: false, error: ctx.servicePages.length ? `Which page? You have: ${ctx.servicePages.map((s) => s.title).join(', ')}.` : 'You have no service pages yet — I can create one.' };
      const label = op === 'show' ? `Showed "${page.title}" in the menu` : op === 'hide' ? `Hid "${page.title}" from the menu` : op === 'top' ? `Moved "${page.title}" to the top of the menu` : op === 'bottom' ? `Moved "${page.title}" to the bottom of the menu` : `Moved "${page.title}" ${op} one place`;
      return { ok: true, actions: [{ kind: 'page', tool: cap.id, op: op as any, id: page.id, label }, { kind: 'navigate', tool: cap.id, to: 'panel:pages', label: '' }] };
    }

    case 'seo.page': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const needle = cleanText(p.match || p.title, 120).toLowerCase();
      const page = ctx.servicePages.find((s) => s.id === p.id) || ctx.servicePages.find((s) => needle && s.title.toLowerCase().includes(needle)) || ctx.servicePages.find((s) => needle && needle.includes(s.title.toLowerCase()));
      if (!page) return { ok: false, error: ctx.servicePages.length ? `Which page? You have: ${ctx.servicePages.map((s) => s.title).join(', ')}.` : 'You have no service pages yet — I can create one.' };
      const seoTitle = trimToWords(cleanText(p.seoTitle, 200), 60) || undefined;
      const seoDescription = trimToWords(cleanText(p.seoDescription, 400), 155) || undefined;
      if (!seoTitle && !seoDescription) return { ok: false, error: 'What should the search title or description say for that page?' };
      return { ok: true, actions: [{ kind: 'page', tool: cap.id, op: 'seo', id: page.id, seoTitle, seoDescription, label: `Updated the search title and description for "${page.title}"` }, { kind: 'navigate', tool: cap.id, to: 'panel:pages', label: '' }] };
    }
    case 'reviews.open': {
      const who = cleanText(p.name, 60);
      return { ok: true, actions: [{ kind: 'navigate', tool: cap.id, to: 'panel:reviews', label: 'Opened your reviews' }, { kind: 'message', tool: cap.id, text: `Testimonials must be in your patients’ own words, so I won’t write one${who ? ` for ${who}` : ''}. I opened Reviews — paste ${who ? `${who}’s` : 'their'} words there (with their permission) and I’ll keep them exactly as written.`, label: '' }] };
    }

    case 'copy.rewriteAll': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const tone = typeof p.tone === 'string' ? cleanText(p.tone, 24) : '';
      const instruction = typeof p.instruction === 'string' ? cleanText(p.instruction, 200) : '';
      // Scope the rewrite to the selection if one is present, else all copy fields.
      const fields = ctx.scope && ctx.scope.keys.length
        ? COPY_FIELDS.filter((f) => f !== 'tone' && ctx.scope!.fields.includes(f))
        : COPY_FIELDS.filter((f) => f !== 'tone');
      if (!fields.length) return { ok: false, error: 'Select some page text first, or ask me to rewrite the whole page.' };
      // The actual rewrite happens server-side (stronger model); route.ts fills it in.
      return { ok: true, actions: [], rewriteAll: { tone, instruction, fields: [...fields] } };
    }

    case 'seo.local': {
      const g = gate(cap, ctx.plan); if (g) return g;
      // Drafted server-side (route.ts) from profile + local demand data.
      return { ok: true, actions: [], seoLocal: { focus: typeof p.focus === 'string' ? cleanText(p.focus, 120) : '' } };
    }

    case 'list.op': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const res = applyListOp(cur, { field: typeof p.field === 'string' ? p.field : '', op: p.op, index: p.index, to: p.to, item: p.item });
      if (!res.ok) return { ok: false, error: res.error };
      Object.assign(cur, res.patch);
      const actions: AgentAction[] = [patch(cap.id, res.patch, res.targets, res.label)];
      if (res.targets[0]) actions.push({ kind: 'navigate', tool: cap.id, to: res.targets[0], label: res.label });
      return { ok: true, actions };
    }

    case 'style.preset': {
      const g = gate(cap, ctx.plan); if (g) return g;
      const res = applyStylePreset(cur, { spacing: p.spacing, corners: p.corners, button: p.button });
      if (!res.ok) return { ok: false, error: res.error };
      cur.brandStyle = res.value;
      return { ok: true, actions: [patch(cap.id, { brandStyle: res.value }, ['view:style'], res.label), { kind: 'navigate', tool: cap.id, to: 'view:style', label: res.label }] };
    }

    case 'site.audit':
      return { ok: true, actions: [{ kind: 'message', tool: cap.id, text: auditReport(cur, ctx.profile), label: '' }] };

    case 'site.changes':
      return { ok: true, actions: [{ kind: 'message', tool: cap.id, text: changesReport(cur, ctx.publishedContent), label: '' }] };

    case 'navigate': {
      const to = typeof p.to === 'string' ? p.to.trim() : '';
      const [kind, id] = [to.split(':')[0], to.slice(to.indexOf(':') + 1)];
      const ok = (kind === 'section' && isSection(id)) || (kind === 'panel' && PANEL_TARGETS.includes(id)) || (kind === 'view' && VIEW_TARGETS.includes(id));
      if (!ok) return { ok: false, error: `navigate.to must be section:<${AGENT_SECTIONS.join('|')}>, panel:<${PANEL_TARGETS.join('|')}> or view:<${VIEW_TARGETS.join('|')}>.` };
      return { ok: true, actions: [{ kind: 'navigate', tool: cap.id, to, label: kind === 'section' ? `Showing ${sectionName(id)}` : kind === 'panel' ? `Opened ${id.replace('settings.', 'settings → ')}` : `Switched to ${id}` }] };
    }

    case 'site.publish':
    case 'site.unpublish':
      return { ok: true, actions: [{ kind: 'publish', tool: cap.id, op: cap.id === 'site.publish' ? 'publish' : 'unpublish', label: cap.id === 'site.publish' ? 'Publish your site' : 'Unpublish your site' }] };

    case 'capabilities.list':
      return { ok: true, actions: [{ kind: 'message', tool: cap.id, text: describeCapabilities(ctx.plan), label: '' }] };

    case 'help': {
      const h = helpFor(typeof p.topic === 'string' ? p.topic : '');
      const actions: AgentAction[] = [{ kind: 'message', tool: cap.id, text: h.text, label: '' }];
      if (h.to) actions.push({ kind: 'navigate', tool: cap.id, to: h.to, label: '' });
      return { ok: true, actions };
    }
  }
  return { ok: false, error: 'Unsupported step.' };
}

/** Fields a list of actions would write (used by tests and the server guard). */
export function fieldsWritten(actions: AgentAction[]): string[] {
  const out = new Set<string>();
  for (const a of actions) if (a.kind === 'patch') Object.keys(a.patch).forEach((k) => out.add(k));
  return Array.from(out);
}

/** Final guard: drop any patch key that is not an agent field or is locked. */
export function guardActions(actions: AgentAction[]): AgentAction[] {
  return actions.map((a) => {
    if (a.kind !== 'patch') return a;
    const allowed = CAPABILITY_BY_ID[a.tool]?.fields || [];
    const clean = Object.fromEntries(Object.entries(a.patch).filter(([k]) => allowed.includes(k) && AGENT_FIELDS.includes(k) && !LOCKED_FIELDS.includes(k)));
    return { ...a, patch: clean };
  }).filter((a) => a.kind !== 'patch' || Object.keys(a.patch).length > 0);
}

// ---------- booking decision (pure; probe result comes from the server) ----------

export interface ProbeLike { ok: boolean; embeddable: boolean; embedUrl: string | null; finalUrl: string | null; providerLabel: string; reason?: string; help?: string }

/**
 * Decide what a booking step does given the probe result and plan. Always
 * returns something useful: an embed, or the Book button with the reason.
 */
export function bookingActionsFromProbe(probe: ProbeLike, opts: { mode: 'embed' | 'button' | 'check'; inputUrl: string; plan: unknown; current: Record<string, any> }): { actions: AgentAction[]; explain: string; path: 'embed' | 'button' | 'check' } {
  const linkUrl = probe.finalUrl && /^https:\/\//.test(probe.finalUrl) && !/calendar\.app\.google/i.test(opts.inputUrl) ? probe.finalUrl : opts.inputUrl;
  if (opts.mode === 'check') {
    const text = probe.embeddable ? `Yes — your ${probe.providerLabel} link can be shown inside your page. Say “embed it” and I’ll add it.` : `That ${probe.providerLabel} link can’t be shown inside your page because ${probe.reason || 'the scheduler blocks it'}. ${probe.help || ''}`.trim();
    return { actions: [{ kind: 'message', tool: 'booking.set', text, label: '' }], explain: text, path: 'check' };
  }
  const canEmbed = websitePlanAllows(opts.plan, 'embedded-booking');
  const enabled = enabledOf(opts.current);
  const withBooking = enabled.includes('booking') ? enabled : normalizeSectionOrder([...enabled.filter((s) => s !== 'contact'), 'booking', 'contact']);
  const sectionPatch = withBooking !== enabled ? { enabledSections: withBooking } : {};
  if (opts.mode === 'embed' && probe.embeddable && probe.embedUrl && canEmbed) {
    const p = { bookingType: 'embed', bookingEmbedUrl: probe.embedUrl, bookingUrl: linkUrl, ...sectionPatch };
    Object.assign(opts.current, p);
    const explain = `Set up an embedded ${probe.providerLabel} calendar from your link and placed it in the Book an Appointment section. Your Book button uses the same link.`;
    return {
      actions: [
        { kind: 'patch', tool: 'booking.set', patch: p, targets: ['bookingUrl', 'section:booking'], label: 'Embedded your booking calendar' },
        { kind: 'navigate', tool: 'booking.set', to: 'section:booking', label: 'Showing Book an Appointment' },
        { kind: 'watchEmbed', tool: 'booking.set', embedUrl: probe.embedUrl, fallbackUrl: linkUrl, label: '' },
      ],
      explain,
      path: 'embed',
    };
  }
  const p = { bookingType: 'link', bookingUrl: linkUrl, ...sectionPatch };
  Object.assign(opts.current, p);
  let why = '';
  if (opts.mode === 'embed' && !canEmbed) why = ` ${planGateMessage('embedded-booking')}`;
  else if (opts.mode === 'embed' && !probe.embeddable) why = ` ${probe.providerLabel} doesn’t allow that page inside another site (${probe.reason || 'it blocks framing'}), so I linked it from the Book button instead.${probe.help ? ` ${probe.help} I’ll switch to the in-page calendar when you paste it.` : ''}`;
  const explain = `Your Book button now opens your ${probe.providerLabel} link.${why}`.trim();
  return {
    actions: [
      { kind: 'patch', tool: 'booking.set', patch: p, targets: ['bookingUrl', 'section:booking'], label: 'Linked your Book button' },
      { kind: 'navigate', tool: 'booking.set', to: 'section:booking', label: 'Showing Book an Appointment' },
    ],
    explain,
    path: 'button',
  };
}

/** Compact tool list for the model prompt. */
export function toolListForPrompt(plan: unknown, scope: AgentContext['scope']): string {
  const variantList = Object.entries(SECTION_VARIANTS).map(([sec, vs]) => `${sec}(${vs.map((v) => v.id).join('|')})`).join(', ');
  const fonts = FONT_PAIRINGS.map((f) => f.id).join('|');
  const lines = capabilitiesFor(plan, scope).map((c) => `- ${c.id}${c.locked ? ' [LOCKED on this plan — still call it if asked; the user gets an upgrade note]' : ''}: ${c.description} params ${c.params}`);
  return `${lines.join('\n')}\nSECTION = ${AGENT_SECTIONS.join('|')}\nSTYLABLE = ${STYLABLE_SECTIONS.join('|')}\nVARIANT_ID by section: ${variantList}\nFONT_ID = ${fonts}`;
}
