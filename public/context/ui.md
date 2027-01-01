# UI

## Page frame

`src/components/Layout.jsx` renders, in order: `Navbar`, `SessionBar`, the page inside `<main className="page">`, `AlarmPopups`, `RunPrompt` and `CelebrationWatcher`. Edit dialogs and their toast come from `EditorProvider`.

- Content is one centred column, at most 900px wide (`#root` in `src/index.css`).
- Pages slide in from the side matching tab order. A new tab must be added to `ORDER` in `Layout.jsx` and `links` in `Navbar.jsx`.
- Login has its own frame (`.auth-wrap`) without the navbar.

## Navigation

`src/components/Navbar.jsx` has a header (logo, profile, sync dot, language, fullscreen, notifications, theme, logout; the last two are hidden up to 480px and also in Settings) and a separate tab bar: Dashboard, Schedule, Tasks, Session, History, Friends.

- The highlight is an element positioned from the active link's measured size.
- At 720px and below the tab bar is fixed to the bottom.
- The Session tab is left out when `screen.width` is below 500. This is read once when the module loads, so it does not respond to resizing or rotation.

## Pages

| Page | Main parts |
| --- | --- |
| `src/pages/Dashboard.jsx` | Greeting, banners, stat grid, `ProgressRing`, `EventList`, `TaskList` |
| `src/pages/Schedule.jsx` | `DateNav`, `EventForm`, `EventList`, `Toast` |
| `src/pages/Tasks.jsx` | `DateNav`, inline form, `SuggestionChips`, `TaskList` |
| `src/pages/Run.jsx` | Day progress, then start, active or review view; exports `RunItems` |
| `src/pages/History.jsx` | Filters and cards; reuses `RunItems` |
| `src/pages/Settings.jsx` | Appearance, breaks, alarms, `PushSettings`, account |
| `src/pages/Login.jsx` | Log in and sign up tabs |

## Reusable components (`src/components/`)

| Component | Use |
| --- | --- |
| `Modal.jsx` | Dialog with focus trap, Escape, outside click and focus return. A bottom sheet on phones |
| `Toast.jsx` | Message with optional action; closes after 9 seconds |
| `EventList.jsx`, `EventCard.jsx` | One day's events, gaps and overlap badges |
| `TaskList.jsx`, `TaskItem.jsx` | Task rows |
| `Reveal.jsx` | Animated list row; calls `onGone` after the exit animation |
| `DateNav.jsx` | Previous, next, date picker, today |
| `TimerRing.jsx`, `ProgressRing.jsx`, `CountUp.jsx` | Session timer, day progress, animated number |
| `SuggestionChips.jsx` | Suggestions for a `kind` and query |
| `Icons.jsx` | All line icons; accept `size` |
| `Logo.jsx` | Logo in the theme's colours |

`Form.jsx`, `Header.jsx`, `Plans.jsx` and `PlanCard.jsx` are dead code.

## Stylesheets

- `src/index.css`: tokens, themes, reset, `.glass`, `.btn`, `.input`, page motion, celebration
- `src/pages.css`: shared layout classes and page styles
- `src/components/*.module.css`: component styles
- `src/social.css`: friends, sharing, notifications, profile, admin
- `EventForm` uses `EventForm.module.css`; `RunPrompt` uses `AlarmPopups.module.css`; `EditModals` and `StartSessionModal` use `Modal.module.css`

## Responsive behaviour

Read from the CSS; not checked in a browser.

| Condition | Change |
| --- | --- |
| ≤ 800px | Dashboard's two columns become one |
| ≤ 760px | Stats go from four columns to two |
| ≤ 720px | Bottom tab bar, raised toast, stacked event form fields |
| ≤ 640px | Session view becomes one centred column |
| ≤ 560px | Settings rows wrap; style options become one column |
| ≤ 520px | Dialogs become bottom sheets |
| ≤ 480px | User name hidden, short language label |
| ≤ 400px | App name hidden |
| ≤ 340px | Stats become one column |
| Event list ≤ 560px wide | Event cards stack (a container query, not screen width) |

## Layering (z-index)

Mobile fade 40, tab bar 50, dialogs 80, toast 90, alarms and run prompt 100, confetti 400, celebration 500.

## Direction and language

- `LangContext.jsx` sets `lang` and `dir` on `<html>`.
- User text uses `dir="auto"`; times use `dir="ltr"`.
- `DateNav` and page transitions mirror in Persian.
