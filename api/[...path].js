// Vercel serverless function: every /api/... request ends up here.
// Data is kept in Upstash Redis (Vercel dashboard -> Storage -> Upstash Redis).
// Push notifications need VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and CRON_SECRET (see README).
import { createApiHandler } from "../server/core.js";
import { pusherFromEnv } from "../server/push.js";
import { storeFromEnv } from "../server/store.js";

let handler;

export default async function (req, res) {
  // Vercel's disk is read-only, so without a database the API says "notConfigured"
  handler ||= createApiHandler({
    store: storeFromEnv({ allowFile: false }),
    pusher: pusherFromEnv(),
    cronSecret: process.env.CRON_SECRET || "",
    admins: process.env.ADMIN_USERNAMES || "",
    corsOrigin: process.env.CORS_ORIGIN || "",
    trustProxy: true,
  });
  return handler(req, res);
}
