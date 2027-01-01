import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { createFileStore } from "../server/store.js";
import { plan, startServer } from "./helpers.js";

let s;
before(async () => { s = await startServer({ admins: "boss" }); });
after(() => s.close());

test("registration needs a valid, unique e-mail address", async () => {
  const reg = (username, email, password = "secret1") => s.post("/api/register", null, { username, email, password });
  assert.equal((await reg("nomail")).error, "emailRequired");
  for (const bad of ["x", "a@b", "a b@c.de", "a@b..", "<a>@b.com"]) assert.equal((await reg("nomail", bad)).error, "emailInvalid", bad);
  assert.equal((await reg("a@b.com", "q@example.com")).error, "usernameChars");
  const ok = await reg("Nora", "Nora@Example.com");
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.user, { key: "nora", name: "Nora", role: "user", avatar: null });
  assert.equal((await reg("other", "nora@example.com")).error, "emailTaken");
  assert.equal((await reg("NORA", "free@example.com")).error, "usernameTaken");
  assert.equal((await reg("free", "free@example.com")).status, 200, "a failed try must not keep the address");
  for (const name of ["nora", "NORA", "nora@example.com"]) assert.equal((await s.post("/api/login", null, { username: name, password: "secret1" })).status, 200, name);
  assert.equal((await s.post("/api/login", null, { username: "nora", password: "wrong" })).error, "wrongLogin");
});

test("two registrations at the same moment: one wins", async () => {
  const all = await Promise.all([1, 2, 3, 4].map((i) => s.post("/api/register", null, { username: `race${i}`, email: "race@example.com", password: "secret1" })));
  assert.equal(all.filter((r) => r.status === 200).length, 1);
});

test("an account from before e-mail addresses keeps everything", async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "planning-")), "db.json");
  const salt = "aa".repeat(16);
  const old = { name: "OldTimer", salt, hash: crypto.scryptSync("oldpass", salt, 64).toString("hex"), createdAt: 1700000000000 };
  const data = JSON.stringify({ ...plan("old"), settings: { breakMinutes: 7 }, settingsUpdatedAt: 5 });
  const original = JSON.stringify({ entries: { "user:oldtimer": { v: JSON.stringify(old), exp: 0 }, "data:oldtimer": { v: data, exp: 0 } } });
  fs.writeFileSync(file, original);
  const store = createFileStore(file);
  const o = await startServer({ store });
  try {
    const { token, user } = await o.post("/api/login", null, { username: "oldtimer", password: "oldpass" });
    assert.equal(user.key, "oldtimer");
    const other = await o.join("newbie");
    assert.equal((await o.post("/api/profile-email", token, { email: "old@example.com", password: "nope" })).error, "wrongPassword");
    assert.equal((await o.post("/api/profile-email", token, { email: "newbie@example.com", password: "oldpass" })).error, "emailTaken");
    assert.equal((await o.post("/api/profile-email", token, { email: "old@example.com", password: "oldpass" })).profile.email, "old@example.com");
    assert.equal(await store.get("data:oldtimer"), data);
    assert.deepEqual(JSON.parse(await store.get("user:oldtimer")), { ...old, email: "old@example.com" });
    assert.equal((await o.post("/api/login", null, { username: "old@example.com", password: "oldpass" })).user.key, "oldtimer");
    // found by people who came later
    assert.equal((await o.get("/api/friend-search?q=oldt", other)).users[0].name, "OldTimer");
    // changing the address frees the old one
    await o.post("/api/profile-email", token, { email: "two@example.com", password: "oldpass" });
    assert.equal((await o.post("/api/login", null, { username: "old@example.com", password: "oldpass" })).status, 401);
    store.flush();
    assert.equal(fs.readFileSync(`${file}.before-accounts.json`, "utf8"), original, "a copy of the old database");
    assert.equal(await createFileStore(file).get("mail:two@example.com"), "oldtimer");
  } finally {
    await o.close();
    fs.rmSync(path.dirname(file), { recursive: true });
  }
});

test("a new username keeps the id and the data", async () => {
  const t = await s.join("walter");
  await s.post("/api/sync", t, { data: plan("w") });
  await s.join("taken");
  assert.equal((await s.post("/api/profile-username", t, { username: "Taken" })).error, "usernameTaken");
  const r = await s.post("/api/profile-username", t, { username: "Heisenberg" });
  assert.deepEqual([r.profile.key, r.profile.name], ["walter", "Heisenberg"]);
  assert.equal((await s.post("/api/sync", t, { data: {} })).data.events.length, 2);
  assert.equal((await s.post("/api/login", null, { username: "heisenberg", password: "secret1" })).user.key, "walter");
  for (const username of ["walter", "heisenberg"]) assert.equal((await s.post("/api/register", null, { username, email: "z@example.com", password: "secret1" })).error, "usernameTaken");
  const n = await s.join("seeker");
  assert.equal((await s.get("/api/friend-search?q=heisen", n)).users.length, 1);
  assert.equal((await s.get("/api/friend-search?q=walter", n)).users.length, 0);
});

test("profile and picture", async () => {
  const t = await s.join("paula");
  const p = (await s.post("/api/profile", t, { fullName: " Paula P ", bio: "x".repeat(900), birthday: "1990-02-03", location: "Here", role: "admin", email: "h@ck.er" })).profile;
  assert.deepEqual([p.fullName, p.bio.length, p.birthday, p.role, p.email], ["Paula P", 500, "1990-02-03", "user", "paula@example.com"]);
  assert.equal((await s.post("/api/profile", t, { birthday: "3000-01-01" })).error, "birthdayInvalid");
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(50)]);
  const url = (b, type = "png") => `data:image/${type};base64,${b.toString("base64")}`;
  assert.equal((await s.post("/api/avatar", t, { image: url(Buffer.from("<svg onload=alert(1)>")) })).error, "pictureType");
  assert.equal((await s.post("/api/avatar", t, { image: url(png, "svg+xml") })).error, "pictureType");
  assert.equal((await s.post("/api/avatar", t, { image: url(Buffer.concat([png, Buffer.alloc(400000)])) })).error, "pictureSize");
  const first = (await s.post("/api/avatar", t, { image: url(png) })).profile.avatar;
  const pic = await s.get(`/api/avatar?id=${first}`);
  assert.deepEqual([pic.status, pic.headers.get("content-type"), pic.headers.get("x-content-type-options")], [200, "image/png", "nosniff"]);
  await s.post("/api/avatar", t, { image: null });
  assert.equal((await s.get(`/api/avatar?id=${first}`)).status, 404);
  assert.equal((await s.get("/api/avatar?id=../user:paula")).status, 404);
});

test("the admin panel is for administrators only, and nobody locks themselves out", async () => {
  const boss = await s.join("boss");
  const ann = await s.join("anna");
  const bob = await s.join("bobby");
  for (const [m, url] of [["get", "/api/admin-users"], ["get", "/api/admin-user?key=anna"], ["get", "/api/admin-audit"], ["post", "/api/admin-update"]]) {
    assert.equal((await s[m](url, ann, { key: "anna", role: "admin" })).status, 403, url);
    assert.equal((await s[m](url, null, {})).status, 401, url);
  }
  const list = await s.get("/api/admin-users?q=anna%40example", boss);
  assert.deepEqual(list.users.map((u) => u.key), ["anna"]);
  const detail = await s.get("/api/admin-user?key=anna", boss);
  assert.equal(detail.status, 200);
  for (const text of [list.text, detail.text]) assert.doesNotMatch(text, /hash|salt|token/);

  const update = (who, body) => s.post("/api/admin-update", who, body);
  assert.equal((await update(boss, { key: "boss", role: "user" })).error, "selfAdmin");
  assert.equal((await update(boss, { key: "anna", role: "king" })).error, "badRequest");
  assert.equal((await update(boss, { key: "nobody", role: "admin" })).status, 404);
  assert.equal((await update(boss, { key: "anna", role: "admin" })).user.role, "admin");
  assert.equal((await update(ann, { key: "boss", status: "disabled" })).error, "fixedAdmin");
  assert.equal((await update(ann, { key: "anna", status: "disabled" })).error, "selfAdmin");
  await update(ann, { key: "bobby", role: "admin" });
  // both take the other's rights away at the same moment: one of them must stay
  await Promise.all([update(ann, { key: "bobby", role: "user" }), update(bob, { key: "anna", role: "user" })]);
  const roles = (await s.get("/api/admin-users", boss)).users.filter((u) => ["anna", "bobby"].includes(u.key) && u.role === "admin");
  assert.equal(roles.length, 1);

  assert.equal((await update(boss, { key: "bobby", status: "disabled" })).user.status, "disabled");
  assert.equal((await s.get("/api/me", bob)).status, 401);
  assert.equal((await s.post("/api/login", null, { username: "bobby", password: "secret1" })).error, "accountDisabled");
  await update(boss, { key: "bobby", status: "active" });
  assert.equal((await s.get("/api/me", bob)).status, 200);
  const { log } = await s.get("/api/admin-audit", boss);
  assert.deepEqual([log[0].what, log[0].to, log[0].byName, log[0].userName], ["status", "active", "boss", "bobby"]);
});

test("strange addresses don't stop the server", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "planning-"));
  fs.writeFileSync(path.join(dir, "index.html"), "home");
  const w = await startServer({ staticDir: dir });
  assert.equal((await w.get("/%")).status, 400);
  assert.equal((await w.get("/")).text, "home");
  await w.close();
  fs.rmSync(dir, { recursive: true });
});
