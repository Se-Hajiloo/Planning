// npm run migrate            prepares an existing database for friends and the admin panel
// npm run migrate -- --check only looks, changes nothing
//
// It is optional (the server does the same by itself when it is first needed) and safe to
// repeat. It ONLY adds a search index (`set:names`, `meta:names`); accounts, events, tasks,
// sessions and settings are read, compared before and after, and never written.
// Stop the server first if you use the file database: it keeps the data in memory.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureIndex } from "./accounts.js";
import { loadEnv } from "./env.js";
import { storeFromEnv } from "./store.js";
import { sha256 } from "./util.js";

loadEnv();
const here = path.dirname(fileURLToPath(import.meta.url));
const store = storeFromEnv({ dataFile: process.env.DATA_FILE || path.join(here, "data", "db.json") });

async function fingerprint() {
  const keys = [...(await store.keys("user:")), ...(await store.keys("data:"))].sort();
  const values = [];
  for (let i = 0; i < keys.length; i += 50) values.push(...(await store.mget(keys.slice(i, i + 50))));
  return { users: keys.filter((k) => k.startsWith("user:")).length, data: keys.filter((k) => k.startsWith("data:")).length, hash: sha256(JSON.stringify([keys, values])) };
}

const before = await fingerprint();
console.log(`Found ${before.users} accounts and ${before.data} data sets.`);
if (process.argv.includes("--check")) {
  console.log((await store.get("meta:names")) ? "Already migrated." : "Not migrated yet. Nothing was changed.");
} else {
  const added = await ensureIndex(store, { force: true });
  store.flush?.();
  const same = (await fingerprint()).hash === before.hash;
  console.log(`Indexed ${added} accounts. Accounts and data are ${same ? "unchanged." : "DIFFERENT (was the server still running?)"}`);
  if (!same) process.exitCode = 1;
}
