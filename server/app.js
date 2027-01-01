// Planning on your own computer / any Node host: the API from core.js plus the
// built website from ../dist. (On Vercel this file is not used: see api/.)
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createApiHandler } from "./core.js";
import { createFileStore } from "./store.js";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

export function createApp({ dataFile, staticDir, corsOrigin = "", trustProxy = false, store, pusher = null, cronSecret = "", admins = "" } = {}) {
  const db = store || createFileStore(dataFile);
  const handleApi = createApiHandler({ store: db, pusher, cronSecret, corsOrigin, trustProxy, admins });

  function serveStatic(req, res, pathname) {
    const root = staticDir && fs.existsSync(path.join(staticDir, "index.html")) ? path.resolve(staticDir) : null;
    if (!root) {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end('{"error":"notFound"}');
    }
    let file;
    try {
      file = path.join(root, path.normalize(decodeURIComponent(pathname)));
    } catch {
      res.writeHead(400); // an address like "/%" can't be decoded
      return res.end();
    }
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(403);
      return res.end();
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html");
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file)] || "application/octet-stream",
      "Cache-Control": file.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    fs.createReadStream(file).pipe(res);
  }

  const server = http.createServer((req, res) => {
    let pathname;
    try {
      ({ pathname } = new URL(req.url, "http://localhost"));
    } catch {
      res.writeHead(400);
      return res.end();
    }
    if (pathname.startsWith("/api/") || req.method === "OPTIONS") return handleApi(req, res);
    return serveStatic(req, res, pathname);
  });
  server.flush = () => db.flush?.();
  server.store = db;
  return server;
}
