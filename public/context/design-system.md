# Design system

This records what exists. `src/index.css` is the source of truth for tokens; check it before using a value, as it had uncommitted colour changes when this was written.

## How themes work

`<html>` carries `data-style` (`glass`, `minimal`, `midnight`, `sand`, `harbor`, `slate`) and `data-theme` (`light`, `dark`). Each style has:

1. a shape block `[data-style="x"]`: blur, radii, font, weight
2. two colour blocks `[data-style="x"][data-theme="light|dark"]`

The default is `glass`, and light or dark follows the system until chosen. Settings previews set the same attributes on a small element, so tokens must stay keyed by attribute.

**Inheritance trap:** the glass/light colours are also defined on `:root`. A token missing from another theme silently uses the glass/light value. Today:

- `--nav-bg-strong` exists only in the glass themes, so the mobile tab bar is near-white in every other style, **including dark mode**
- `--nav-bg` is set only by both glass themes, minimal/dark and midnight/dark; the rest inherit translucent white
- Dark styles use dark `--nav-link-color` values that fit those light bars. Change bar and link colours together

**Adding a style** touches: `src/lib/themes.js`, three blocks in `src/index.css`, the inline script list in `index.html`, and `style.<id>.name` and `.desc` in both dictionaries.

## Colour tokens

| Tokens | Role |
| --- | --- |
| `--ink`, `--ink-soft` | Main and secondary text |
| `--page-color`, `--blob-1` to `--blob-4` | Page background; blobs are transparent except in glass |
| `--glass`, `--glass-strong`, `--glass-border` | Panels, stronger panels, borders |
| `--field` | Inputs, chips, secondary buttons |
| `--accent`, `--on-accent`, `--accent-soft`, `--accent-ink` | Primary action, text on it, soft fill, active text |
| `--done-glass`, `--done-ink` | Completed state; also the break tone |
| `--now`, `--now-ink` | Current event |
| `--warn`, `--warn-ink` | Overlap, waiting, skipped |
| `--danger` | Destructive actions and errors |
| `--star` | Importance and streak |
| `--focus` | Focus outline |
| `--nav-bg`, `--nav-bg-strong`, `--nav-link-color` | Tab bar |
| `--logo-1` to `--logo-3` | Logo, tab icon, progress gradient |

Accent per style:

| Style | Light | Dark |
| --- | --- | --- |
| glass | `#4d6a8c` | `#a7bad3` |
| minimal | `#0f766e` | `#2dd4bf` |
| midnight | `#1e3a6e` | `#f3c56f` |
| sand | `#b4502f` | `#e58a5c` |
| harbor | `#3f72af` | `#7fa9e3` |
| slate | `#526d82` | `#9db2bf` |

## Shape and effects

- Radii: `--r-lg` 24px (panels), `--r-md` 18px (cards; 14px in midnight), `--r-sm` 14px (controls). Pills use 99px
- Shadows: `--glass-shadow`, `--btn-shadow`, `--active-shadow`
- `--blur`: `blur(16px) saturate(160%)` in glass, `none` elsewhere. Panels become more solid where `backdrop-filter` is unsupported
- Dialogs and the mobile tab bar use their own fixed blur in every style

## Typography

- Glass: Comic Neue, weight 600. Other styles: Inter, weight 400. Vazirmatn is the Persian fallback and leads when the language is Persian
- `* { font-family; font-weight }` applies to every element, so weight is not inherited; set it on the element itself
- Headings and `strong` are 600 in non-glass styles
- Common sizes: 1rem for body and controls, 0.8 to 0.95rem for secondary text, 1.5rem for stats, 2rem for the timer
- There are no font-size tokens

## Spacing and control sizes

There are no spacing tokens. Recurring values:

- 14px between page sections; 8 to 12px inside components
- Panel padding 18px 22px
- Heights: `.btn` 42px, `.btn.small` 34px, `.input` 44px, card buttons 38px

`.input` has a 7px margin on all sides together with `width: 100%`, so its box is wider than its container. Keep this in mind when placing inputs.

## Shared classes

- `.glass` surface, usually with `.panel`
- `.btn` with `.primary`, `.danger`, `.small`; `.input`; `.chip`; `.switch`; `.tabs` and `.tab`
- `.stack`, `.row-between`, `.actions-row`, `.two-col`
- `.muted`, `.small-note`, `.form-error`, `.empty-box`, `.banner`, `.setting`
- Session tones set a local `--tone` through `.tone-event`, `.tone-break` and `.tone-wait`

## Motion

- Most movement uses `cubic-bezier(0.2, 0.8, 0.2, 1)`; bouncier curves mark small feedback
- `prefers-reduced-motion` turns off CSS animation globally in `src/pages.css`. Script-driven motion must check `prefersReducedMotion()` from `src/lib/motion.js`

## Exceptions to the token system

- `Form.module.css` sizes grid rows in centimetres
- `Modal.module.css` has a fixed backdrop and shadow colour
- `Header.module.css` and `src/App.module.css` have hard-coded colours but are dead code
