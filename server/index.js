import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { pusherFromEnv, runTick } from "./push.js";
import { storeFromEnv } from "./store.js";

const here = path.dirname(fileURLToPath(import.meta.url));

// A file named .env next to package.json (see .env.example) is read at start-up.
// Real environment variables always win. (On Vercel you set them in the dashboard instead.)
try {
  for (const line of fs.readFileSync(path.join(here, "..", ".env"), "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  /* no .env file: fine */
}
const port = Number(process.env.PORT) || 3001;
const dataFile = process.env.DATA_FILE || path.join(here, "data", "db.json");
const store = storeFromEnv({ dataFile }); // a file here, unless Upstash variables are set
const pusher = pusherFromEnv(); // null until VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY are set

const app = createApp({
  store,
  dataFile,
  pusher,
  cronSecret: process.env.CRON_SECRET || "",
  staticDir: process.env.STATIC_DIR || path.join(here, "..", "dist"),
  corsOrigin: process.env.CORS_ORIGIN || "", // e.g. https://me.github.io (only if the website is hosted elsewhere)
  trustProxy: process.env.TRUST_PROXY === "1", // set behind a reverse proxy / hosting platform
});

app.listen(port, () => {
  console.log(`Planning server on http://localhost:${port}`);
  console.log(pusher?.enabled ? "Push notifications: on (checking every 30 seconds)" : pusher ? "Push notifications: OFF (see the warning above)" : "Push notifications: off (set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY, see README)");
});

// a normal Node server can send the due notifications by itself
if (pusher?.enabled) {
  setInterval(() => runTick({ store, pusher }).catch((e) => console.error("push tick failed:", e.message)), 30000).unref();
}

const stop = () => {
  app.flush();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
