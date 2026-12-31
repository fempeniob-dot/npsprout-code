# Building with HTML and CSS
Use for: layout, section, page, order, structure, html, css, spacing, columns, grid, hero, first screen, headline size, phone, tablet, responsive, accessibility, menu, footer, font, letters.

## Compose
- Let the content choose the form. A list, table, timeline, scene, split view or one very large sentence may explain more than cards.
- Neighboring sections differ in shape, density or color. Strong, calm, strong.
- One thing leads on every screen. Things that belong together sit close. Share edges. Repeat one shape. Take one thing away before you finish.
- The first screen says who it is for and offers the next step, on a phone too. A good start: a headline of 3 to 9 words, one sentence, one main button.
- A useful order: first screen, quick facts, what you may be noticing, how I help, about me, first visit, questions, book. Change it freely.
- One label for the main action everywhere. No booking link? Every main button says "Call the office" and calls the number.

## What visitors look for
Who the practice helps, services, states served, video or in person, insurance or fees, new patients, the provider's background, how to book. Put the most decisive near the top. Leave out what you do not know.

## Starting numbers
| | Phone | Tablet | Computer |
|---|---|---|---|
| Above and below a section | 48 to 72 px | 64 to 88 px | 80 to 128 px |
| Side edges | 20 px | 32 px | 32 px |
| Between cards / inside a card | 16 / 24 px | 24 / 24 px | 24 to 32 / 32 px |

Heading to text 16 to 24 px, paragraphs 16 px apart, text to button 24 to 32 px. Lines of 45 to 75 characters, 35 to 60 on a phone. As many sections as the idea and the real facts need. Leave a number when the idea is better for it.

## Aim for
- Nothing scrolls sideways, overlaps or is cut off from 390 to 1440 px. Design the phone first: one column, heading, words, button, picture.
- Reading text 16 px or larger, buttons and menu links 44 px high, nothing with text has a fixed height, so it can grow to 200 percent.
- One h1, then h2 and h3 in order. header, nav, main, section, footer, real links. Alt text on pictures. A visible keyboard outline.

## Code that lasts
- Grid, flexbox and `clamp()` for sizes that flow. `svh` for a full first screen.
- Use classes of your own. Shared parts such as header, footer, buttons and type live in the website's shared CSS, so every page matches. Write header and footer once, with the shared look, never in a page.
- Allowed: all layout and paint properties, `@media`, `@supports`, `@container`, `@keyframes`, `@property`, `:hover`, `:nth-child()`, `:not()`, `::before`, inline `style`, inline SVG with gradients and masks.
- Not possible in the page itself: `on...` attributes, frames, your own `<form>`, `@import`, and pictures from other addresses. Your JavaScript goes in the sealed frame, see motion. Use the ready parts: `<np-menu></np-menu>` for the navigation menu, `<np-form></np-form>` for the contact form, `<np-book>Book a visit</np-book>` for booking (or `view="calendar"` for an approved calendar), `<np-notice></np-notice>` for the 988/911 notice, and `<np-pause></np-pause>` for the pause button. Tabs and switches use `<details name="...">` or `data-vb-toggle`, not a checkbox.
- `<np-menu></np-menu>` makes the links and the phone menu, and keeps them right when pages change. Style it as you like.
- Links: `page:home` or `page:<page id>` for a page of this website, `#name` for a place on the page, `tel:`, `mailto:` or a full https address.
- Fonts: any Google Font. Name it in the website's settings and use `var(--heading-font)` and `var(--body-font)`. The app loads only the fonts and weights the page uses.
