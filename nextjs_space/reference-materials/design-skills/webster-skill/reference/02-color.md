# Color, gradients and patterns
Use for: color, colors, palette, brand colors, logo colors, gradient, fade, glow, pattern, texture, contrast, background, warm, cool, dark, light.

## Color
- Give each color one job: page, soft area, bold area, dark area, words, booking button. A starting balance is 60 percent calm, 30 percent main color, 10 percent button color.
- In your CSS use the website's color settings: `var(--primary)`, `--secondary`, `--accent`, `--background`, `--surface`, `--tint`, `--text`, `--muted`, `--border`, `--on-primary`, `--on-dark`, `--wash`, `--wash-deep`, `--art-a` to `--art-e`. Then one change later recolors every page. `color-mix(in oklch, ...)` makes tints from them.
- Write `:root` only in the shared look. Any other color you type becomes a setting too, so one change later still reaches it.
- Tint greys toward the main color. Neighbors on the color wheel feel gentle, opposites feel strong.
- The member always gets the color they picked. Hard to read? Use it, say so and offer the nearest shade that reads well.
- Contrast to aim for: 4.5 to 1 for text, 3 to 1 for large text, field borders and the keyboard outline. Never explain something with color alone.

## Gradients
Ask what the gradient is: sky, light on a surface, depth, water, heat. One with a reason looks designed.

| Type | Good for |
|---|---|
| Linear | skies, first screens, a change of time or mood |
| Radial | a light source, focus behind something important |
| Mesh, several radials | soft living backgrounds |
| Conic | dials, badges, borders |
| Hard stops | bold graphic bands |
| Moving, with `@property` | one slow special background |

Ready gradient recipes: `horizon`, `mesh`, `spotlight`, `bands`, `sweep`, `gradient-edge`, `living-gradient`.

- Blend `in oklch`, or add a middle color, so the middle does not turn grey.
- 3 or 4 related colors, uneven stops, and a change in lightness as well as color.
- Let one gradient be the star. Plain sections make it stronger.
- Check the words at the weakest point under them, on a phone too. Move the words, shift a stop or add a soft layer behind them. Do not put a gradient over a face.

## Patterns
- Take it from the direction: contour lines from hills, rings from water, a weave from cloth, dots from paper.
- CSS gradients make dots, grids, stripes and rings. SVG makes waves, contours and your own marks.
- Put it on a `::before` layer behind the words. Fade it near words with `mask-image`.
- One very large shape is often better than many small ones. If you notice it before the message, turn it down.

Ready pattern recipes: `dots`, `grid`, `weave`, `rings`, `scallop`, `waves`, `grain`.

## What members say
| They say | Consider |
|---|---|
| warmer | shift everything toward yellow or red, neutrals too |
| it feels flat | more light and dark, one light source, bigger changes in size |
| too busy | remove one pattern or effect first |
| more modern | often it is spacing, then letters, then color |
| use my logo colors | give each a job, and say if you offer another shade |
| a new main color | the colors that belong to it follow. A color they set on its own stays |
