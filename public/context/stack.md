# Stack

JavaScript (ES modules) and JSX throughout. There is no TypeScript source; `@types/*` packages are only dev dependencies.

## Versions

Installed versions were read with `npm ls`; declared ranges are in `package.json`.

| Package | Declared | Installed | Use |
| --- | --- | --- | --- |
| react, react-dom | ^19.3.1 | 19.3.1 | UI |
| react-router-dom | ^7.18.7 | 7.18.7 | `HashRouter` routing |
| web-push | ^4.0.0 | 4.0.0 | Server-side push, loaded on first send |
| aos | ^2.3.4 | 2.3.4 | **Not imported anywhere** in `src/` |
| vite | ^8.3.6 | 8.3.8 | Dev server and build |
| @vitejs/plugin-react | ^6.1.2 | 6.3.0 | React support |
| eslint | ^10.14.0 | 10.14.0 | Lint |
| concurrently | ^10.1.0 | 10.1.0 | Runs web and API together |

- Node: `>=20` in `package.json`. The machine used for this analysis ran 24.12.0.
- The server uses Node built-ins only (`http`, `crypto`, `fs`), apart from `web-push`.
- Fonts come from Google Fonts through an `@import` in `src/index.css`.

## Commands

| Command | Does | Checked |
| --- | --- | --- |
| `npm run dev` | Vite on port 5000 and the API on 3001 | Not run |
| `npm run dev:web` | Vite only | Not run |
| `npm run server`, `npm start` | API on 3001; also serves `dist/` if built | Not run |
| `npm run build` | `vite build` into `dist/` | Passes (built to a temporary folder) |
| `npm run lint` | `eslint .` | Passes |
| `npm run preview` | Preview the build | Not run |
| `npm run vapid` | Generate push keys | Not run |

`npm test` runs `tests/` with Node's own test runner (`node --test`). `npm run migrate` prepares an older database.


## Configuration

- `vite.config.js`: port 5000; proxies `/api` to `API_URL` or `http://localhost:3001`
- `eslint.config.js`: recommended JS, React Hooks and React Refresh rules; Node globals for `server/`, `api/`, `tests/` and the Vite config; ignores `dist`
- `index.html`: applies saved theme, style and language before first paint
- `public/manifest.webmanifest`, `public/sw.js`: installable app and push notifications
- `.gitignore`: excludes `dist`, `server/data`, `.env`

There is no `vercel.json`, formatter config or CI config. The README refers to a `.env.example` file that **does not exist**.

## Environment variables (names only)

| Name | Read in | Purpose |
| --- | --- | --- |
| `PORT`, `DATA_FILE`, `STATIC_DIR`, `TRUST_PROXY` | `server/index.js` | Node server setup |
| `CORS_ORIGIN` | `server/index.js`, `api/[...path].js` | Allowed origins if the site is hosted elsewhere |
| `CRON_SECRET` | `server/index.js`, `api/[...path].js` | Protects the push tick endpoint |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | `server/push.js` | Web Push |
| `UPSTASH_REDIS_REST_URL` / `KV_REST_API_URL` | `server/store.js` | Redis address |
| `UPSTASH_REDIS_REST_TOKEN` / `KV_REST_API_TOKEN` | `server/store.js` | Redis token |
| `API_URL` | `vite.config.js` | Dev proxy target |
| `VITE_API_URL` | `src/lib/api.js` | Build-time API address; visible in the bundle |

`server/index.js` reads a root `.env` file itself; real environment variables win.
