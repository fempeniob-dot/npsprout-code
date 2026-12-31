# Movement and JavaScript
Use for: 3d, three.js, lottie, motion graphics, animation, animate, motion, moving, movement, hover, scroll, parallax, drawing, mist, waves, javascript, script, interactive, calculator, quiz.

Movement explains, guides or sets a mood. Aim for one special moment that belongs to the idea, and small answers everywhere else.

| Need | Use |
|---|---|
| Hover, press, open | CSS transitions, 120 to 220 ms |
| Entrances | `@keyframes`, once, 400 to 800 ms, for pictures and artwork |
| Ambient loops | `@keyframes`, 12 seconds or slower |
| Lines that draw themselves | SVG with `stroke-dashoffset` |
| Scenes and diagrams | inline SVG with groups that move |
| A moving gradient | a registered `@property` |
| A small tool that answers a question | your own JavaScript in the sealed frame |

## Worth making
- A landscape, room or object in SVG, with layers that move at different speeds.
- A path that draws itself from "first call" to "first visit".
- Contour lines, waves or light that drift behind a section.

Plan it like a short film: what is first, what changes, where it rests. The resting picture must look good alone, because some people see only that. Ease out on arrival. Stagger by 60 to 100 ms.

## Aim for
- Animate `transform` and `opacity`. Nothing flashes. No taking over the scrolling, no sound.
- The headline, the main button and the emergency notice are there from the start and do not move. Words never move while someone reads them.
- Movement that goes on for more than 5 seconds has a pause button, "Pause movement", at the bottom right of the moving part and away from words: put `<np-pause></np-pause>` there. The app adds one if you forget.
- `@media (prefers-reduced-motion: reduce)` shows the finished picture. The app stops loops for these visitors.
- Never animate a result, a chart or a number about patients.

## JavaScript
Most ideas work without it. Menus, tabs and questions that open are ready parts of the app.
You may use your own JavaScript on every page and in every section. Each piece goes in a sealed frame: a scene or tool with its own HTML, CSS and JavaScript. It cannot reach the page, the visitor's details or the internet. It works by keyboard and touch, it asks for no personal or health details, and it gives no medical advice or score. Always write the fallback: what visitors see without it.
If the sealed frame is switched off, say so honestly and build the closest version with CSS and SVG.
