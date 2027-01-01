# Project

Planning is a personal day planner: a React single-page app with a small Node API. Users sign up, plan timed events and untimed tasks per day, get alarms, and can play the day's events one after another as a timed "session".

Verified against the working tree on 2027-01-01, then extended the same day with e-mail accounts, friends, sharing, notifications, profiles and an admin panel.

## Audience

- Individuals planning their own day, who can share copies of items with friends. Administrators manage accounts.
- English and Persian speakers: the whole UI exists in both, with right-to-left layout for Persian (`src/i18n/`, `src/context/LangContext.jsx`).
- Any more specific target audience: Unknown.

## Concepts and terminology

| Term | Meaning | Where |
| --- | --- | --- |
| Event | Item with a title, day, start and end time | `src/context/DataContext.jsx` |
| Task | Item with text and a day, no time; may be `important` | `src/context/DataContext.jsx` |
| Break / gap | Minimum minutes kept between events. Events that start too early are pushed later | `resolveDay` in `src/lib/schedule.js` |
| Session | UI name for playing the day's events in order | `src/pages/Run.jsx` |
| Run | Code name for a session (`runs`, `useRun`, `/run`) | `src/lib/run.js` |
| Phase | Where a run is now: `ready`, `event`, `break`, `wait`, `done` | `src/lib/run.js` |
| Review | Finished session waiting for the user to save it | `src/pages/Run.jsx` |
| Suggestion | Previously added title (optionally with times) offered again | `src/components/SuggestionChips.jsx` |
| Streak | Consecutive planned days that were fully completed; empty days are skipped | `src/lib/streak.js` |
| Carry over | Move unfinished tasks from earlier days to today | `carryOver` in `src/context/DataContext.jsx` |
| Tombstone | Deleted item kept as `{ id, deleted, updatedAt }` for 60 days so deletion syncs | `src/lib/merge.js` |
| Share | A read-only copy of an event, a task or a day's history, sent to a friend | `server/social.js` |
| Outcome | How a session went: active, paused, stopped or completed | `runOutcome` in `src/lib/run.js` |
| Style / theme | Style is one of six looks; theme is `light` or `dark` | `src/lib/themes.js`, `src/index.css` |

## Product rules worth knowing

- Times are `HH:MM` on a single day; an event cannot cross midnight (`MAX_MIN` in `src/lib/time.js`).
- Done events never move when breaks are applied.
- Only an unfinished task dated today can become an event. An event can become a task on any day.
- Only one run can be `active` or in `review` at a time (`createRun`).
- Data is saved on the device first, then synced. The app opens offline once logged in.

## Known limitations

- Dead first-version code remains (see `architecture.md`).
- No e-mail service exists: addresses are not verified, and there is no password reset.
- No password change or account deletion exists in the UI or API.
- Shares are copies, not live.
- In-app alarms need the app open. Alarms with the app closed need Web Push keys on the server (`README.md`).

## Needs confirmation

- Whether the dead files are kept on purpose.
- Whether hiding the Session tab on small screens is intended (see `ux-audit.md`).
- The production host. The README documents Vercel and plain Node; the repo does not show which is live.
- These context files are in `public/`, so Vite copies them into the build and they are publicly reachable once deployed. Never put secrets here.
