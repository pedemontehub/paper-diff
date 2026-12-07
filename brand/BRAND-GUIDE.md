# paper-diff.io — Brand starter kit
## Concept 08: Modular Difference Matrix

### Brand idea
A modular field of offset blocks represents the comparison of research material: individual evidence units, changed passages, and patterns that emerge when two papers are examined side by side. The orange tile is the visual signal for a meaningful difference.

### Core palette
| Token | Hex | Use |
|---|---|---|
| Ink | `#171717` | Primary text, primary mark |
| Mid Gray | `#777777` | Secondary evidence / neutral tile |
| Light Gray | `#D9D9D9` | Background evidence / quiet tile |
| Signal Orange | `#F36B21` | Difference, highlight, action |
| White | `#FFFFFF` | Canvas |

### Typography
Use **Inter** (or a metrically similar sans-serif) for product UI and wordmarks.
- Wordmark: SemiBold / 650, tight tracking.
- UI headings: SemiBold.
- Body: Regular.
- Data labels: Medium.

### Logo usage
- Use `paper-diff-logo-horizontal.svg` on light backgrounds.
- Use `paper-diff-icon.svg` for app navigation and social avatars.
- Use `paper-diff-icon-white.svg` on dark backgrounds.
- Keep clear space around the icon at least the width of one small tile.
- Do not stretch, rotate, add shadows, or recolor individual tiles outside the supplied variants.

### Product color semantics
Reserve Signal Orange for detected changes, novel claims, or meaningful differences. Use gray for unchanged or contextual material. Do not use orange as a generic decoration.

### Included assets
- `paper-diff-icon.svg` — primary symbol
- `paper-diff-logo-horizontal.svg` — icon + wordmark
- `paper-diff-wordmark.svg` — wordmark only
- `paper-diff-icon-monochrome.svg` — single-color mark
- `paper-diff-icon-white.svg` — reverse mark
- `paper-diff-icon-orange.svg` — accent mark
- `paper-diff-app-icon-dark.svg` / `paper-diff-app-icon-light.svg` — app tiles
- `paper-diff-favicon.svg` — simplified small-size mark

All logo artwork is supplied as editable vector SVG.


## Digital product design system
See `design-system.css`, `design-tokens.json`, and `design-system-preview.html`. Use orange only for meaningful differences and primary actions; gray communicates unchanged/contextual content. Semantic green, yellow, and red are reserved for review statuses.
