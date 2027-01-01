# Features

Everything under "Implemented" is wired into the running app. Behaviour was read from the code; items marked *executed* were also run in Node. The main flows were also run in Chrome.

## Implemented

### Accounts and sync
- Sign up, log in, log out: `src/pages/Login.jsx`, `src/context/AuthContext.jsx`, `server/core.js`
- Offline-first storage with background sync and a status dot: `src/context/DataContext.jsx`, `SyncBadge` in `src/components/Navbar.jsx`
- "Sync now" in `src/pages/Settings.jsx`

### Dashboard (`src/pages/Dashboard.jsx`)
- Greeting, streak, current or next event, day statistics, progress ring
- Banners for overdue tasks and for today's tasks without a time
- Today's events and up to six of today's tasks

### Schedule (`src/pages/Schedule.jsx`)
- Move between days; add, edit, complete and delete events
- Automatic breaks: adding or editing an event can push later ones. A toast reports it and offers Undo
- "Re-arrange with breaks" applies the rule to the whole day
- Gaps shown as break or free time; badges for the current and overlapping events
- "Start" on the current event begins a session from it, if none is open

### Tasks (`src/pages/Tasks.jsx`)
- Add, edit, star, complete and delete; unfinished and important tasks sort first
- Move overdue tasks to today

### Editing (`src/components/EditModals.jsx`, `src/context/EditorContext.jsx`)
- Convert today's unfinished task to an event by adding times, or an event to a task
- Undo toast after saving or converting

### Suggestions (`src/components/SuggestionChips.jsx`)
- Every added task is remembered
- An event added in the schedule is remembered only when the user turns it on in the form, as title only or title with times
- Each suggestion can be forgotten, in the form or in Settings

### Sessions (`src/pages/Run.jsx`, `src/context/RunContext.jsx`, `src/lib/run.js`)
1. Choose events in `StartSessionModal`, or press Start on the current event
2. Each event counts down; finishing it marks the real event done
3. A break follows; then the app waits for "Start next" or "+5 min rest"
4. Events and breaks can be skipped; the session can be paused or stopped. Pauses are recorded and not counted as active time
5. Review, then "Complete today's work" shows the recorded day (`DayReviewModal`) and saves after confirming

`SessionBar` shows progress on other pages. `RunPrompt` asks there what to do after a break.

### History (`src/pages/History.jsx`)
- Sessions, completed events and completed tasks, with type, order and date filters
- Paused sessions are listed too; each session shows its outcome
- Sessions can be deleted

### Alarms
- Before, at the start and at the end of events, with popup, sound and optional system notification: `src/context/AlarmContext.jsx`, `src/lib/sound.js`, `src/lib/notify.js`
- Web Push when the app is closed, if the server has keys: `src/components/PushSettings.jsx`, `src/lib/push.js`, `server/push.js`

### Personalisation and polish
- Six styles in light and dark, English and Persian, fullscreen
- Confetti on completion and a celebration when the day is done: `src/lib/motion.js`, `src/components/CelebrationWatcher.jsx`
- Installable through the web manifest. The service worker has no caching, so a cold start without a network is not provided by it

### Friends, sharing and notifications (`src/context/SocialContext.jsx`, `server/social.js`)
- `/friends`: search by username, requests (send, cancel, accept, reject), remove, stop sharing
- `ShareModal`: events and tasks, or the history of a day, to chosen friends
- "Friends" tabs in Schedule, Tasks and History show what was received (`SharedItems`), never mixed with your own
- `NotificationsModal` from the bell: unread, read, all. Refreshed every minute and when the tab becomes visible

### Profile and admin
- `/profile` and `/settings` are two tabs of `src/pages/Profile.jsx`: picture, personal information, bio, username, e-mail
- `/admin`: users, roles, status, permissions, activity log (`src/pages/Admin.jsx`, `server/accounts.js`). The server checks every request

## Incomplete or unused

- `history.waitingReview` is translated but not used
- `Ratio.jsx` is no longer used; `EventForm.jsx` has its own options
- `aos` is installed but not used
- `durationLabel` in `src/lib/time.js` is not used; the app uses `dur` from `useLang`
- No placeholder pages were found
