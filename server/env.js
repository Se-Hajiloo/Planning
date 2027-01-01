import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// A file named .env next to package.json (see .env.example) is read at start-up.
// Real environment variables always win. (On Vercel you set them in the dashboard instead.)
export function loadEnv() {
  try {
    const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".env");
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
      if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    /* no .env file: fine */
  }
}
