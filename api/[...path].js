// Vercel serverless function: every /api/... request ends up here.
// Data is kept in Upstash Redis (Vercel dashboard -> Storage -> Upstash Redis).
import { createApiHandler } from "../server/core.js";
import { storeFromEnv } from "../server/store.js";

let handler;

export default async function (req, res) {
  // Vercel's disk is read-only, so without a database the API says "notConfigured"
  handler ||= createApiHandler({
    store: storeFromEnv({ allowFile: false }),
    corsOrigin: process.env.CORS_ORIGIN || "",
    trustProxy: true,
  });
  return handler(req, res);
}
