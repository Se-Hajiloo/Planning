import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { storeFromEnv } from "./store.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 3001;

const dataFile = process.env.DATA_FILE || path.join(here, "data", "db.json");

const app = createApp({
  store: storeFromEnv({ dataFile }), // a file here, unless Upstash variables are set
  dataFile,
  staticDir: process.env.STATIC_DIR || path.join(here, "..", "dist"),
  corsOrigin: process.env.CORS_ORIGIN || "", // e.g. https://me.github.io (only if the website is hosted elsewhere)
  trustProxy: process.env.TRUST_PROXY === "1", // set behind a reverse proxy / hosting platform
});

app.listen(port, () => console.log(`Planning server on http://localhost:${port}`));

const stop = () => {
  app.flush();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
