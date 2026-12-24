# NP Sprout Website Builder (Stage)

Self-hosted, zero third-party engine dependency.
All builder logic lives under `public/builder/` — nothing loads from Zymplify's CDN.

## Files

| Path | Purpose |
|---|---|
| `app/website-builder/[id]/stage/page.tsx` | Stage-only route (404 in production, including when `NEXT_PUBLIC_STAGE=true`) |
| `app/api/website-builder/[id]/save/route.ts` | POST `{ html }`, stage-guarded and owner-authorized; saves sanitized HTML |
| `components/WebsiteBuilder/SproutBuilder.tsx` | Topbar, canvas, engine bootstrap (Preview / Save / Exit) |
| `components/WebsiteBuilder/SproutBuilderSidebar.tsx` | "Add Section" panel: search, category tabs, section cards |
| `public/builder/sprout-sections.js` | 10 Sprout sections (Hero, Features, CTA, Text, Image+Text, Testimonial, Pricing, Contact, Divider, Footer) |
| `public/builder/sprout-builder-engine.js` | **Self-hosted builder engine** — selection, inline editing, drag-to-reorder, preview, clean HTML export |
| `styles/sprout-builder.css` | Sprout green theme, engine toolbar & selection chrome |

The earlier Zymplify adapter and shim files have been removed.

## CDN dependencies (only one)

FontAwesome 5.15.4 is loaded from `cdnjs.cloudflare.com` for icons — no engine code from any external host.

## Integration

1. Copy files into the same relative paths. `@/` resolves to your project root.
2. Stage env flag: `NEXT_PUBLIC_STAGE=true`.
3. Integrated with the existing `WebsiteSettings.builderHtml` nullable text column using the project's additive schema-push workflow. Page and API enforce website ownership and block account-preview writes. This is independent from existing drafts and publication. Production is intentionally disabled regardless of the stage flag until approved.
4. Open `/website-builder/<websiteId>/stage`.

## Functionality

| User action | What happens |
|---|---|
| Click a **section** | Green outline appears; section toolbar shows (Move up / Move down / Duplicate / Bg colour / Delete) |
| Click an **element** (text, button, image…) | Element toolbar shows (Edit text / Change image / Duplicate / Delete) |
| **Double-click** a text element | Inline `contenteditable` edit begins; click away to commit |
| Hover a section | Drag handle (grip icon) appears at top-centre |
| Drag the **handle** | Reorders section in the canvas |
| Sidebar card click | Appends the section at the end; drag handle auto-attached |
| **Preview** button | All builder chrome hidden; page looks as published |
| **Save** button | Calls `destroyEditors()` + `getCleanHTML()` → POSTs to `/api/website-builder/[id]/save` |

## How Sprout-only naming is guaranteed

All section HTML uses only `sprout-*` classes. The engine never injects any third-party class names. The `getCleanHTML()` export strips all builder state (`sprout-selected`, `sprout-drag-handle`, `draggable`, `contenteditable`) before saving, so the database receives clean, portable HTML.

## What was trimmed vs. Zymplify

The ported engine intentionally omits: CKEditor (uses `contenteditable` instead), NanoScroller (CSS overflow), jQuery/jQuery UI, email-builder modes, ajaxSubmit image upload (URL prompt for now — replace with an `/api/upload` endpoint), and all Zymplify dashboard chrome.
