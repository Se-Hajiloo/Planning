import { createApp } from "../server/app.js";
import { createFileStore } from "../server/store.js";

let ip = 0;
// A real server on a free port, with a database in memory (or the store you give it)
export async function startServer({ store = createFileStore(null), admins = "", staticDir } = {}) {
  const server = createApp({ store, admins, trustProxy: true, staticDir });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, token, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { "x-forwarded-for": `10.0.0.${ip++ % 250}-${ip}`, ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, headers: res.headers, text, ...(text.startsWith("{") ? JSON.parse(text) : {}) };
  };
  const join = async (username) => (await call("POST", "/api/register", null, { username, email: `${username}@example.com`, password: "secret1" })).token;
  return {
    base,
    store,
    join,
    get: (path, token) => call("GET", path, token),
    post: (path, token, body = {}) => call("POST", path, token, body),
    close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }),
  };
}

export const DAY = "2027-01-01";
export const plan = (owner) => ({
  events: [
    { id: `${owner}-e1`, title: `${owner} gym`, date: DAY, start: "09:00", end: "10:00", done: true, updatedAt: 1 },
    { id: `${owner}-e2`, title: `${owner} secret`, date: DAY, start: "11:00", end: "12:00", done: false, updatedAt: 1 },
  ],
  tasks: [{ id: `${owner}-t1`, text: `${owner} milk`, date: DAY, done: true, important: true, updatedAt: 1 }],
  suggestions: [], runs: [], settings: null, settingsUpdatedAt: 0,
});
