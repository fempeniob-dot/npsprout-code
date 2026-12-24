---
name: "NPSprout — Quiet Practice (forest + clay)"
colors:
  primary: "#23864F"
  primary-hover: "#1C6D41"
  primary-soft: "#E6F1EA"
  primary-tint: "#F1F7F3"
  forest: "#14362A"
  forest-2: "#1D4636"
  accent: "#C2714F"
  accent-deep: "#A35A3B"
  accent-soft: "#F6EAE2"
  accent-on-dark: "#E3A887"
  ink: "#2B2824"
  neutral: "#6B655C"
  background: "#FAF8F4"
  background-alt: "#F2F6F2"
  surface: "#FFFFFF"
  line: "#E7E1D6"
  line-sage: "#DCE5DC"
  warning: "#B7791F"
  error: "#B42318"
  error-tint: "#FBEFEC"
  error-line: "#F2D9D3"
  dark:
    background: "#0F1F19"
    background-alt: "#132820"
    surface: "#18302A"
    surface-raised: "#1F3A31"
    ink: "#EEF0EA"
    neutral: "#A9B3AA"
    line: "#28423A"
    primary: "#3FA56C"
    primary-hover: "#57B880"
    primary-soft: "#1B3A2D"
    accent: "#E3A887"
typography:
  display:
    fontFamily: Outfit
    fontSize: 4.5rem
    fontWeight: 500
    letterSpacing: "-0.03em"
    color: forest
  accent:
    fontFamily: Instrument Serif (italic)
    usage: at most 2–3 phrases per page, in clay
  heading:
    fontFamily: Outfit
    fontSize: 2.75rem
    fontWeight: 500
    color: forest
  body:
    fontFamily: DM Sans
    fontSize: 1.0625rem
    fontWeight: 400
    lineHeight: 1.65
    color: ink (warm charcoal)
  handwriting:
    fontFamily: Caveat
    usage: handwritten-mail note previews only
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  section: "112px"
rounded:
  sm: "10px"
  md: "14px"
  lg: "20px"
  xl: "28px"
  full: "9999px"
---

## Overview
NPSprout as a quiet, editorial practice brand: the feel of a well-run therapy practice rather than a SaaS landing page. Readers are psychiatric nurse practitioners, not marketers. Every screen should feel calm, considered and trustworthy. Warm paper canvas, soft layered white surfaces, deep forest structure, one confident green action and a small warm clay accent.

**No blue anywhere in the interface.** The only blue on any screen lives inside the untouched logo SVG (leaf gradient #62AC56 → #3DA383 → #2D93CC and the #0B3565 wordmark). Never recolour, outline or re-typeset the logo. On forest backgrounds the logo sits on a white tile.

## Color usage
- **Brand green #23864F** (hover #1C6D41) is the only action colour. **Exactly one filled green button per viewport**; every other action is outline (forest 1px border on white), ghost or a green text link. The header "Start free" is outline so the hero owns the filled button. Cookie banners never use a filled button.
- **Forest #14362A** takes the structural role: display and section headings, the demo band, the final CTA band, the footer, dark tiles and the user avatar. Forest-2 #1D4636 for hairlines/raised tiles on forest.
- **Clay #C2714F** is the single warm accent, used sparingly: the serif-italic emphasis phrase (max 2–3 per page), small highlights (a status dot, a postmark, a key number), the second series in charts and handwritten-mail moments. Clay-deep #A35A3B for small clay text on paper (AA). Clay-on-dark #E3A887 on forest.
- **Paper #FAF8F4** canvas, **Sage mist #F2F6F2** alternate sections, **white** cards. Hairlines are warm (#E7E1D6) on paper, sage (#DCE5DC) on mist.
- **Ink #2B2824** warm charcoal for body text; **neutral #6B655C** for helper text and metadata (never lighter than this for readable copy). No blue-grey text.
- Charts: green primary, clay secondary, forest tertiary, soft warm gridlines.
- Product UI: clay marks only the Contacts metric and trend icons. Negative alerts use the warm error tint (#FBEFEC bg, #F2D9D3 line, #B42318 icon) — never clay. Positive alerts use primary-tint.
- Dark mode is a token set only (no separate screens) and stays blue-free: every dark token is forest/green/warm-neutral; no navy, slate, or blue-grey.
- No purple, no rainbow course colours, no neon gradients. The only gradient in the product is the logo leaf.
- Dark mode: deep forest #0F1F19 canvas, surfaces #18302A / #1F3A31, text #EEF0EA, primary lifts to #3FA56C, accent clay #E3A887. Never navy, slate or pure black.

## Typography
- **Outfit 500** for display and headings in forest, tight tracking (-0.02 to -0.035em). Display 72–76px hero, H2 40–44px, H3 20–24px.
- **Instrument Serif italic** is punctuation, not a pattern: two or three phrases per page, in clay. Most headings are plain Outfit.
- **DM Sans** for everything else: body 17px / 1.65 in warm charcoal, UI 14–15px, meta 13px.
- Eyebrow labels (dash + small caps) are dropped by default. Use a small-caps label only where it carries information (stage numbers, "Course 1 of 10", table headers).
- **Caveat** only inside handwritten-note previews, inked in forest.

## Layout
- Desktop: 1200px column on a 12-column grid, 24px gutters. Section padding 112px; 80px for compact bands. Phone: 20px side padding, 64px section padding.
- Pages are edited, not exhaustive: merge sections that repeat the same promise. Stats appear once per page, as a quiet inline row or sentence — no repeated four-column stat strips, no floating stat badges or avatar pills.
- Testimonials: one featured quote plus at most a compact row of three. Cards size to their content (align-start); the author block sits directly under the quote — never stretched to match a neighbour.
- Process steps render as a horizontal numbered timeline on a single hairline (no card boxes). KPI rows are one hairline-divided strip, not separate boxed cards; every cell carries the same 28px inner padding as the cards below so edges align. The hero trust strip is a single four-column row with hairline dividers (number above, label below) — never a wrapping sentence. Supporting stats inside cards are inline sentences, not big stat tiles.
- Cookie notices are a compact bottom-right card that never covers page content; outline/text buttons only.
- Alternate paper and mist sections instead of borders. Product UI uses a 264px sidebar and a 1040px main column.

## Imagery
- Calm practice-space or detail photography in natural light, muted sage and warm tones, no people smiling at laptops. Current assets: consulting room (practice-room.png), study desk detail (study-detail.png).
- No decorative layered shapes behind hero content; use plain space or something meaningful.

## Components
- **Buttons**: 48px (large) / 40px (default), radius full. Primary: green fill, white text, hover #1C6D41. Secondary: white, 1px forest/20 border, forest text. Tertiary: green text link with arrow.
- **Cards**: white, 1px warm line, radius 20px, shadow `0 1px 2px rgba(31,28,22,.04), 0 12px 32px -16px rgba(31,28,22,.12)`. Feature panels radius 28px.
- **Icon tiles**: one size everywhere — 40px (radius 12px, 15px icon), whether inline with a heading, in a list or standalone. Primary-soft bg, green icon (Font Awesome solid). Clay-soft tile only for mail/handwritten items. Editorial feature rows: one shared hairline, then icon tile + heading on one line, body below.
- **Inputs**: 48px, radius 12px, white, warm line border, focus ring 3px green at 15%.
- **Pills**: radius full, 12px, primary-tint/green or white with line border.
- **Tables**: no zebra; quiet warm dividers (#EFEAE1), 56px rows, 12px uppercase muted header.

## Motion
200–350ms ease-out (`cubic-bezier(.16,1,.3,1)`), fade-and-rise 8px, 2px lift on card hover. No bounces, no auto-playing carousels. Respect reduced motion.

## Do's and Don'ts
- Do keep copy and numbers word-for-word from the product; never invent stats or testimonials.
- Do use whitespace instead of boxes; hairlines instead of heavy borders.
- Do keep one filled green button per viewport.
- Don't use any blue outside the logo SVG.
- Don't put a serif-italic phrase in every heading or an eyebrow on every section.
- Don't use emoji, glassmorphism, glowing orbs or full-bleed gradients.

## Implementation notes (applied)

- Tokens live in `app/globals.css` (`:root` and `.dark`) and `tailwind.config.ts` (`paper`, `mist`, `forest`, `clay`, `ink`, `line`, `shadow-soft/lift`, `font-serif`, `font-hand`). `blue/sky/cyan` utilities alias to the green brand scale; `slate` aliases warm stone.
- Marketing shell: `components/marketing-glass/*` (nav, footer, closing CTA with optional aside, page shell). Home page: `components/landing-page-redesign.tsx`.
- Phone layout is the desktop section order stacked naturally (`px-5`, `py-16`); no separate phone components.
- Member website templates/palettes, brand logo files and transactional email HTML are intentionally outside this design contract.
