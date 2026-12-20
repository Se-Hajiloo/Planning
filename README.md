# React + Vite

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

Settings (environment variables):

| Variable      | Meaning                                                                 |
| ------------- | ----------------------------------------------------------------------- |
| `PORT`        | Port of the server (default 3001)                                       |
| `DATA_FILE`   | Where accounts and data are stored (default `server/data/db.json`)      |
| `TRUST_PROXY` | Set to `1` behind a hosting platform / reverse proxy                    |
| `CORS_ORIGIN` | Only if the website is hosted somewhere else, e.g. `https://me.github.io` |
| `VITE_API_URL`| Build-time: address of the server when the website is hosted elsewhere  |

Notes
- Use HTTPS in production (hosting platforms do this for you), because the password is sent to the server when you log in.
- Back up `server/data/db.json`; it is the whole database. Passwords are stored only as scrypt hashes.
- GitHub Pages can only host the website. The server needs a Node host (Render, Railway, Fly.io, a VPS, ...) or Vercel (below).

## Deploying on Vercel (connected to GitHub)

Vercel has no always-running server and no writable disk, so here the API runs as
Vercel functions (`api/[...path].js`) and the data lives in Upstash Redis.

1. Push the project to GitHub and import it in Vercel (framework: Vite). Every push deploys.
2. In the Vercel project open **Storage → Create Database → Upstash (Redis)** (free plan is enough), and **connect it to this project**.
   Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` by itself.
3. **Redeploy** (Deployments → ⋯ → Redeploy), because variables are only read by new deployments.
4. Open `https://your-site.vercel.app/api/health`. It should show `{"ok":true,"database":true}`.

If login says *"The server has no database yet"*, step 2 or 3 is missing. If it says *"server was not found"*, the `api` folder was not deployed.
Locally, `npm run dev` still uses a file (`server/data/db.json`), so accounts made locally are separate from the ones on Vercel.
