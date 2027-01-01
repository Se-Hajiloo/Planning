# Architecture

## Layout of the repository

| Path | Contents |
| --- | --- |
| `index.html` | Entry page; loads `/src/main.jsx` |
| `src/main.jsx` | Registers the service worker, loads global CSS, mounts `src/App.jsx` |
| `src/pages/` | One component per route |
| `src/components/` | Shared UI |
| `src/context/` | State providers and their hooks |
| `src/hooks/` | Clock, fullscreen, scroll and list-animation hooks |
| `src/lib/` | Logic without React: time, scheduling, runs, merging, API, push, sound |
| `src/i18n/` | `en.js` and `fa.js` dictionaries |
| `server/` | API, storage, push, Node entry point |
| `api/[...path].js` | Vercel entry point using the same API handler |
| `public/` | Static files and the service worker |

## Routing

`src/App.jsx` uses `HashRouter`, so URLs look like `/#/tasks`.

| Route | Component |
| --- | --- |
| `/login` | `src/pages/Login.jsx` (redirects to `/` when logged in) |
| `/` | `src/pages/Dashboard.jsx` |
| `/schedule` | `src/pages/Schedule.jsx` |
| `/tasks` | `src/pages/Tasks.jsx` |
| `/run` | `src/pages/Run.jsx` |
| `/history` | `src/pages/History.jsx` |
| `/friends` | `src/pages/Friends.jsx` |
| `/profile`, `/settings` | `src/pages/Profile.jsx` (two tabs; the second is `Settings.jsx`) |
| `/admin`, `/admin/user/:id` | `src/pages/Admin.jsx` (administrators only) |
| anything else | Redirects to `/` |

All routes except login sit behind `Protected` and share `src/components/Layout.jsx`.

## Provider order

```
LangProvider > ThemeProvider > AuthProvider > HashRouter
  Protected: DataProvider (keyed by user) > AlarmProvider > Layout
    Layout: EditorProvider > RunProvider > Navbar, SessionBar, page, popups
```

Order matters: `RunContext` uses alarms, data, language and the router; `EditorContext` uses data and language.

| Hook | Owns |
| --- | --- |
| `useLang` | Language, `t`, `n`, `dur`, `fmtDate`, `dir` |
| `useTheme` | Light/dark, style, recoloured logo |
| `useAuth` | User, token, login, register, logout |
| `useData` | All user data, every mutation, sync status |
| `useAlarms` | Visible alarms and sound |
| `useEditor` | Opens the task and event dialogs; their Undo toast |
| `useRun` | Current run, its actions, and the one-second driver |

## Data flow

1. A page calls a `useData` function, such as `addEvent`. Functions that can fail return `{ ok, error?, moved? }`; `error` is a translation key.
2. State changes and is written to `localStorage` under `planning-data:<user>`.
3. About 800 ms later the whole data set goes to `POST /api/sync`.
4. The server merges it with its copy and returns the result, which is merged back into local state.

It also syncs on open, every minute, when the tab becomes visible, and when the network returns.

**Merging** (`src/lib/merge.js`, used by client and server): each item is matched by `id`, and the newer `updatedAt` wins. Settings are merged as one object using `settingsUpdatedAt`. Consequences:

- Every change to an item must set a new `updatedAt`.
- Deletions must write a tombstone; filtering an item out would let it come back.
- `useData` exposes only live items; tombstones stay internal.

### Shape of stored data

```
events:      id, title, date, start, end, done, updatedAt
tasks:       id, text, date, done, important, updatedAt
suggestions: id, kind, title, uses, lastUsed, start?, end?, suggestTime?, updatedAt
runs:        id, date, status, items[], phase, breaks[], pauses[], stoppedAt, pausedAt, pausedRemainingMs,
             createdAt, startedAt, endedAt, completedAt, updatedAt
settings:    see src/lib/defaults.js
```

`server/core.js` keeps only whitelisted fields (`cleanItem`, `cleanRun`, `SETTING_TYPES`). **A new field or setting must be added there or the server drops it.**

## Runs

`src/lib/run.js` holds pure functions that take a run and a time and return a new run, or the same object when nothing changed. `tick()` catches up on elapsed time. `src/context/RunContext.jsx` calls it every second, saves the result, ticks off finished events and raises alarms.

## API

`server/core.js` contains all routes. `server/app.js` wraps it for Node and serves `dist/`; `api/[...path].js` wraps it for Vercel.

| Route | Auth |
| --- | --- |
| `GET /api/health` | None |
| `POST /api/register`, `POST /api/login` | None; rate limited per address |
| `GET /api/me`, `POST /api/logout`, `POST /api/sync` | Bearer token |
| `GET /api/push-key` | None |
| Accounts, profile, admin (`server/accounts.js`) | Bearer token; `admin-*` also needs the admin role |
| Friends, sharing, notifications (`server/social.js`) | Bearer token |
| `GET /api/avatar?id=` | Public, unguessable id |
| `POST /api/push-subscribe`, `push-unsubscribe`, `push-test` | Bearer token |
| `GET` or `POST /api/tick` | `CRON_SECRET` |

Keep each route to one segment after `/api`; the code notes that some hosts do not pass deeper paths to the catch-all function.

**Storage** (`server/store.js`): a JSON file or Upstash Redis, behind the same interface. Redis is used when its variables are set. Vercel never uses the file store.

**Push**: `server/push.js` decides what is due. The Node server checks every 30 seconds; Vercel needs an external scheduler to call the tick route each minute. `public/sw.js` hides a push while an app window is visible.

## Shared between client and server

`server/` imports `src/lib/merge.js`, `src/lib/defaults.js` and `src/lib/time.js`. Keep these free of browser-only APIs.

Alarm rules exist twice and must stay in step: `src/context/AlarmContext.jsx` with `RunContext.jsx` for the open app, and `server/push.js` for push. Notification keys match so the same alarm replaces itself.

## Dead code

Not reachable from `src/main.jsx`:

- Root `App.jsx` and `main.jsx` (an older app; note the same names as the live files in `src/`)
- `src/App.module.css`
- `src/components/Form.jsx`, `Header.jsx`, `Header.module.css`, `Plans.jsx`, `Plans.module.css`, `PlanCard.jsx`, `PlanCard.module.css`
- `src/lib/auth.js` (older browser-only accounts; live auth is `src/context/AuthContext.jsx`)

Git also tracks both `PlanCard.jsx` and `planCard.jsx` with identical content, which collide on case-insensitive systems such as Windows.

`Ratio.jsx`, `Ratio.module.css` and `Form.module.css` are no longer used since `EventForm.jsx` has its own `EventForm.module.css`.
