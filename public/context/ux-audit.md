# UX audit

Based on reading the code, running its logic in Node and calculating contrast from the theme tokens. **No browser, device or screen reader was used.** Nothing was changed.

## Confirmed issues

### Navigation and discovery

- **The Session tab is missing on small screens.** `src/components/Navbar.jsx` hides it when `screen.width` is below 500. With no session open, those users can reach it only from Start on the event happening now, or from the link on an empty History page.

### Recovery

- **Deleting an event or task has no confirmation and no Undo:** `src/components/EventList.jsx`, `src/components/TaskList.jsx`. Edits and conversions do offer Undo.
- **"Move to today" has no Undo** although it can change many tasks: `src/pages/Tasks.jsx`.

### Contrast

Calculated from tokens. WCAG AA asks for 4.5:1 for normal text.

| Theme | Pair | Ratio |
| --- | --- | --- |
| glass/light | Primary button text on `--accent` | 3.14 |
| glass/dark | Primary button text on `--accent` | 3.30 |
| midnight/dark | Tab text on the desktop tab bar | 4.32 |

The other checked pairs passed: main and secondary text, danger text, primary buttons, and tab text on desktop and mobile bars. Glass results ignore the coloured background blobs, so they are approximate.

### Structure and semantics

- **Pages inside the app have no `h1`.** Only Login does; the app name in the navbar is a `span`.
- **Radio groups do not support arrow keys.** Style, mode and language choices in `src/pages/Settings.jsx` are buttons with `role="radio"`.
- **Login tabs have no associated panels or arrow keys:** `src/pages/Login.jsx`.

### Consistency

- Destructive confirmations use the browser's own dialog (`Settings.jsx`), while the app has `ConfirmModal`.
- Outside the glass styles, dark mode shows a near-white tab bar on phones because of token inheritance (see `design-system.md`). Whether this is intended needs confirmation.

## Needs manual review

- **Event form layout.** `Form.module.css` uses fixed row heights in centimetres and large offsets. Check long text, Persian, zoom and widths around 380px and 720px.
- **Horizontal overflow** from `.input` having both full width and a margin: login, dialogs, tasks.
- **Right-to-left details:** the switch knob, the title/both switch and the run list margins use left and right rather than logical directions.
- **Six tabs on a narrow phone** where `screen.width` is 500 or more, or with long labels.
- **Overlap** of a toast and `RunPrompt`, both placed near the bottom.
- **Fixed prompt position:** `RunPrompt` sits 96px from the bottom on every screen size.
- **Alarm announcements:** several alerts at once with a screen reader.
- **Small targets:** the remove button on suggestion chips and the 28px task checkbox.
- **Offline first load** of fonts, which come from Google Fonts.

## Working well in the code

- Dialogs trap focus, close on Escape and return focus: `src/components/Modal.jsx`
- Visible focus outlines, and labels on icon buttons
- Reduced motion is respected in CSS and scripts
- Errors use `role="alert"`; server failures at login say what failed
