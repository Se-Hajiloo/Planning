# Planning

A day planner with events, tasks, sessions, history and friends. Start with "Planning: accounts and syncing" below.

## React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Planning: accounts and syncing

Accounts and data live on a small Node server (`server/`), so the same account
shows the same events and tasks on every device. The app also keeps a copy on
each device, so it keeps working offline and syncs when the network is back.

**Run it while developing**

```bash
npm install
npm run dev        # starts the website (http://localhost:5000) AND the server (port 3001)
```

**Run it for real (one process serves the website and the API)**

```bash
npm run build
npm start          # http://localhost:3001
```

Settings (environment variables; copy `.env.example` to `.env`, which is never committed):

| Variable       | Meaning                                                                   |
| -------------- | ------------------------------------------------------------------------- |
| `PORT`         | Port of the server (default 3001)                                         |
| `DATA_FILE`    | Where accounts and data are stored (default `server/data/db.json`)        |
| `ADMIN_USERNAMES` | Usernames that are always administrators, separated by commas (see "Administrators") |
| `TRUST_PROXY`  | Set to `1` behind a hosting platform / reverse proxy                      |
| `CORS_ORIGIN`  | Only if the website is hosted somewhere else, e.g. `https://me.github.io` |
| `VITE_API_URL` | Build-time: address of the server when the website is hosted elsewhere    |

Notes

- Use HTTPS in production (hosting platforms do this for you), because the password is sent to the server when you log in.
- Back up `server/data/db.json`; it is the whole database. Passwords are stored only as scrypt hashes.
- GitHub Pages can only host the website. The server needs a Node host (Render, Railway, Fly.io, a VPS, ...) or Vercel (below).

## Updating an existing installation

Accounts from before e-mail addresses keep working with their username and password. Nothing has to be created
again: log in, open your profile (your picture or name at the top) and use **Add an e-mail address**. The user id,
events, tasks, sessions, history and settings stay as they are.

1. Stop the server and back up the database (copy `server/data/db.json`; on Upstash use its backup/export).
2. `npm install`, then `npm run build`.
3. `npm run migrate -- --check` only looks. `npm run migrate` adds the search index for usernames and checks that
   accounts and data did not change. (Optional: the server does the same by itself when it is first needed. For
   Upstash, set `KV_REST_API_URL` and `KV_REST_API_TOKEN` in `.env` first; it then works on that database.)
4. Start the server.

With the file database, a copy named `db.json.before-accounts.json` is also made before the first change.

**Going back:** stop the server, put the backup in place of `db.json` and start the old version. The old version also
runs with the new database (it ignores what it does not know), but it does not know deactivated accounts, so those
could log in again, and accounts could not log in with an e-mail address or a changed username.

## Administrators

1. Create the account in the app **first** (otherwise somebody else could register the name).
2. Put its username in `ADMIN_USERNAMES` and restart (on Vercel: redeploy).
3. Profile → **Enter Admin Panel**: search users, change role, status and permissions, see the activity log.

These administrators can only be changed on the server, so there is always one left. The server checks every request;
passwords, hashes and login tokens are never sent to anyone.

## Friends and sharing

Friends are found by username. What you share is a **copy**: later changes are not sent, share it again to refresh it.
Friends see your picture, username, full name and bio, never your e-mail address. When a friendship ends, shared items
are hidden on both sides. There is no e-mail service in this project, so addresses are not verified and a forgotten
password cannot be reset by e-mail.

## Checks

```bash
npm test           # unit tests and tests of the API
npm run lint
npm run build
```

## Deploying on Vercel (connected to GitHub)

Vercel has no always-running server and no writable disk, so here the API runs as
Vercel functions (`api/[...path].js`) and the data lives in Upstash Redis.

1. Push the project to GitHub and import it in Vercel (framework: Vite). Every push deploys.
2. In the Vercel project open **Storage → Create Database → Upstash (Redis)** (free plan is enough), and **connect it to this project**.
   Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` by itself.
3. **Redeploy** (Deployments → ⋯ → Redeploy), because variables are only read by new deployments.
4. Open `https://your-site.vercel.app/api/health`. It should show `{"ok":true,"database":true}`.

If login says _"The server has no database yet"_, step 2 or 3 is missing. If it says _"server was not found"_, the `api` folder was not deployed.
Locally, `npm run dev` still uses a file (`server/data/db.json`), so accounts made locally are separate from the ones on Vercel.

## Notifications when the app is closed (Web Push)

Alarms normally ring only while Planning is open in a browser tab. To get them on your phone or
computer even when the app is closed or you are in another app, turn on Web Push:

1. Create a pair of keys once: `npm run vapid` (prints a public and a private key).
2. Set these environment variables (on your own server, or in Vercel → Settings → Environment Variables):

   | Variable            | Value                                            |
   | ------------------- | ------------------------------------------------ |
   | `VAPID_PUBLIC_KEY`  | the public key                                   |
   | `VAPID_PRIVATE_KEY` | the private key (keep it secret)                 |
   | `VAPID_SUBJECT`     | `mailto:you@example.com`                         |
   | `CRON_SECRET`       | a long random text (needed on Vercel, see below) |

3. **Your own Node server** (`npm start`): nothing else to do. It checks for due alarms every 30 seconds.
4. **Vercel**: functions cannot wait, so something has to knock every minute. Vercel's own cron is only daily on
   the free (Hobby) plan, so use a free external scheduler such as https://cron-job.org: create a job that calls
   `https://YOUR-SITE.vercel.app/api/tick?key=YOUR_CRON_SECRET` **every minute**. (Do not add a `crons`
   entry to `vercel.json` on the Hobby plan: the deployment would fail.) Redeploy after adding the variables.
5. On each device open **Settings → Notifications when the app is closed → Turn on**, allow notifications and use
   "Send a test". On an iPhone/iPad, first open the site in Safari, tap Share → **Add to Home Screen**, and
   turn it on from the installed app (iOS only allows push there).

What is sent: before / at the start / at the end of an event, and the end of an event or of a break inside a
session. Without these keys everything still works; alarms just ring while the app is open.

## Sessions

The **Session** tab plays today's events one after another: press Start on the event that is happening now (or
"Start session" and choose events). Each event counts down; when it ends it is ticked off and a break (the length
from Settings) starts; when the break ends an alarm asks you to start the next event or rest 5 more minutes.
You can skip an event, skip the break, pause or stop the session. Paused time is not counted as active time, and a
session you stop is kept with its real start and stop times. At the end you get a review (done / skipped, times);
**Complete today's work** shows the recorded day once more and, after you confirm, saves it to **History**, where every session is a card under its day.

### Notifications: if "Turn on" does not work

The Settings card says what went wrong (and shows the browser's own words in brackets):

| Message                                            | What to do                                                                                                                                                                                                   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| _The server has no push keys yet_                  | `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` are missing **on the server you are using**. On Vercel add them and **Redeploy**. On your own computer put them in a `.env` file (copy `.env.example`) and restart. |
| _The push keys on the server are not valid_        | A key was cut off or two values were mixed up. Copy the whole _Public Key_ and the whole _Private Key_ from `npm run vapid` again.                                                                           |
| _The background helper did not start_              | Reload the page (`/sw.js` must be reachable; use HTTPS or `localhost`).                                                                                                                                      |
| _Your browser's push service refused_ (AbortError) | Brave: Settings → Privacy → turn on "Use Google Services for Push Messaging". Check that no blocker or network filter stops the browser's push service (Chrome uses Google's, Firefox uses Mozilla's).       |
| _Notifications are blocked_                        | Allow notifications for the site in the browser's site settings.                                                                                                                                             |

"Send a test" shows the push service's answer if it rejects the message (for example a wrong `VAPID_SUBJECT`;
`mailto:` is added automatically when you only write an e-mail address).

### The every-minute job says "401" (cron-job.org)

Open the same address in a browser first (`https://YOUR-SITE.vercel.app/api/tick?key=YOUR_CRON_SECRET`; `/api/push-tick?key=...` works too). An address that does not exist answers `notFound`:

| You see                                                                                 | Meaning and fix                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{"error":"unauthorized","reason":"no key given ..."}`                                  | The address has no `?key=...` part.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `{"error":"unauthorized","reason":"the key ... does not match ..."}`                    | The key is not the same as `CRON_SECRET` in Vercel. Copy it again (no spaces). After changing the variable **Redeploy**. Use only letters and digits; characters like `#`, `&`, `+` or `%` break addresses. Check the Vercel log: it prints the length of the key it got and the length it expected.                                                                                                                                                  |
| A Vercel page that asks you to log in, or an HTML page saying "Authentication Required" | Vercel's **Deployment Protection** is blocking the request before it reaches Planning. In Vercel: Settings → Deployment Protection → set "Vercel Authentication" to "Only Preview Deployments" (or off) and use your production address. Or keep the protection and use _Protection Bypass for Automation_: create the secret there and add a header `x-vercel-protection-bypass: <that secret>` to the cron job (cron-job.org → Advanced → Headers). |
| `{"error":"pushNotConfigured"}` or `pushBadKeys`                                        | The VAPID keys are missing or wrong on the server (see above).                                                                                                                                                                                                                                                                                                                                                                                        |
| `{"users":1,"sent":0}`                                                                  | Everything works. `sent` is the number of notifications that were due in that minute.                                                                                                                                                                                                                                                                                                                                                                 |

The key can also be sent as `Authorization: Bearer <key>` or as a header `x-cron-secret`; any one being right is enough.
In cron-job.org leave "HTTP authentication" off and use the GET method.
