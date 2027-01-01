# Rules

## Documented rules

Stated in project files:

- Every key in `src/i18n/en.js` needs an entry in `src/i18n/fa.js`. English plurals use `_one` and `_other`; Persian uses the plain key (comment in `fa.js`)
- Every colour comes from the variables in `src/index.css`; a new style needs new blocks there (comment in `index.css`)
- API addresses have one segment after `/api` (comment in `server/core.js`)
- Do not add a `crons` entry to `vercel.json` on Vercel's Hobby plan (`README.md`)
- Use HTTPS in production and back up `server/data/db.json` when using the file store (`README.md`)
- `.env` and `server/data` are never committed (`.gitignore`)
- ESLint's recommended, React Hooks and React Refresh rules apply (`eslint.config.js`)

There is no CLAUDE.md, contributing guide or formatter configuration.

## Conventions inferred from the code

**Structure**
- Function components with a default export; hooks and providers are named exports
- Context files hold the provider and its `useX` hook, with an ESLint disable comment for React Refresh
- Logic without React goes in `src/lib/`
- Imports normally include the file extension
- Comments are short and explain why

**Data**
- All user data changes go through `src/context/DataContext.jsx`
- Changes set `updatedAt`; deletions use `kill()` to leave a tombstone
- Call `snapshot()` before a change that offers Undo
- Operations that can fail return `{ ok, error }` with a translation key, shown through `t(error)`
- Dates are `YYYY-MM-DD` and times `HH:MM`, in local time; use `src/lib/time.js`
- `localStorage` keys start with `planning-`; access is guarded against errors

**Runs**
- Functions in `src/lib/run.js` are pure: pass the time in and return the same object if nothing changed
- Use `nowMs()` from `src/lib/clock.js` for session time. `__planningClock(ms)` in the browser console shifts it for testing

**UI**
- No hard-coded text: use `t()`, `n()` for digits, `dur()` for durations and `fmtDate()` for dates
- `dir="auto"` on user text and `dir="ltr"` on time ranges
- Prefer logical CSS properties such as `inset-inline` and `margin-inline`
- Reuse global classes first; use a CSS Module for component-specific styles
- Icon buttons need `aria-label`; toggles use `aria-pressed`
- Script-driven animation checks `prefersReducedMotion()`

**Formatting** is mixed between files. Match the file being edited and avoid unrelated reformatting.

## Where to make changes

| Change | Look at |
| --- | --- |
| New data field or setting | `DataContext.jsx`, `src/lib/defaults.js`, **and the whitelist in `server/core.js`** |
| New kind of data | The above, plus `src/lib/merge.js` |
| New page | `src/App.jsx`, `links` in `Navbar.jsx`, `ORDER` in `Layout.jsx`, both dictionaries |
| Text | `en.js` and `fa.js` |
| Server error code | `server/core.js`, `KNOWN_ERRORS` in `AuthContext.jsx`, `err.*` in both dictionaries |
| Alarm timing | `AlarmContext.jsx` or `RunContext.jsx`, **and `server/push.js`** |
| Push wording | `MSG` in `server/push.js` (separate from the dictionaries) |
| Break rules | `resolveDay` in `src/lib/schedule.js` |
| Session behaviour | `src/lib/run.js`, then `RunContext.jsx`, `Run.jsx`, `SessionBar.jsx`, `RunPrompt.jsx` |
| Colours or a new style | See `design-system.md` |
| API route | `server/core.js`, including its `KNOWN` list for logged-in routes |

## Before editing

- Work in `src/`. Root `App.jsx` and `main.jsx` are not used
- Check the dead code list in `architecture.md` before changing a component
- Do not delete dead files without the owner's agreement
- Ids in a CSS Module are renamed like classes: use `styles.name` in JSX, not a plain string
- Files in `public/` are published as they are, including this folder

## Before finishing

- Run `npm test`, `npm run lint` and `npm run build`; all must pass
- There are no automated tests of the UI, so check it by hand: both languages, light and dark, a glass and a non-glass style, and phone width
- In CSS write `-webkit-backdrop-filter` before `backdrop-filter`. In the other order the production build drops the second one and Chrome shows no blur
