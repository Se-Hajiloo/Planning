import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import ConfirmModal from "../components/ConfirmModal.jsx";
import LoadState from "../components/LoadState.jsx";
import Person from "../components/Person.jsx";
import Tabs from "../components/Tabs.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { errorKey } from "../lib/api.js";
import { hhmm, todayStr } from "../lib/time.js";

const PERMISSIONS = ["friends", "share"];

// loads `path` and loads it again when it changes: { status, data, reload }
function useLoad(path) {
  const { request } = useAuth();
  const [got, setGot] = useState({});
  const load = useCallback(async () => {
    try {
      const data = await request(path);
      setGot({ path, data });
    } catch {
      setGot({ path, error: true });
    }
  }, [request, path]);
  useEffect(() => {
    let cancelled = false;
    const id = setTimeout(() => !cancelled && load(), 200);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [load]);
  const current = got.path === path;
  return { status: !current ? "loading" : got.error ? "error" : "ready", data: current ? got.data : null, reload: load };
}

function Users() {
  const { t, n, fmtDate } = useLang();
  const [q, setQ] = useState("");
  const [from, setFrom] = useState(0);
  const { status, data, reload } = useLoad(`/api/admin-users?q=${encodeURIComponent(q.trim())}&from=${from}`);
  return (
    <section className="glass panel">
      <label className="field">
        <span>{t("admin.search")}</span>
        <input className="input flat" type="search" dir="auto" value={q} onChange={(e) => { setQ(e.target.value); setFrom(0); }} />
      </label>
      {status !== "ready" ? <LoadState status={status} onRetry={reload} /> : data.users.length === 0 ? <p className="empty-text">{t("friends.nobody")}</p> : (
        <>
          <p className="muted small-note">{t("admin.total", { count: data.total })}</p>
          {data.users.map((u) => (
            <Person key={u.key} user={u} sub={`${u.email || t("admin.noEmail")} · ${u.createdAt ? fmtDate(todayStr(new Date(u.createdAt)), true) : "–"}`}>
              {u.role === "admin" && <span className="badge badge-active">{t("admin.role.admin")}</span>}
              {u.status === "disabled" && <span className="badge badge-stopped">{t("admin.status.disabled")}</span>}
              <Link className="btn small" to={`/admin/user/${encodeURIComponent(u.key)}`} aria-label={`${t("admin.manage")} @${u.name}`}>{t("admin.manage")}</Link>
            </Person>
          ))}
          {data.total > data.pageSize && (
            <div className="row-between">
              <button type="button" className="btn small" disabled={from === 0} onClick={() => setFrom(from - data.pageSize)}>{t("admin.prev")}</button>
              <span className="muted">{n(from + 1)} – {n(from + data.users.length)}</span>
              <button type="button" className="btn small" disabled={from + data.pageSize >= data.total} onClick={() => setFrom(from + data.pageSize)}>{t("admin.next")}</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function AuditLog() {
  const { t, n, fmtDate } = useLang();
  const { status, data, reload } = useLoad("/api/admin-audit");
  const word = (what, v) => (what === "denied" ? v.split(", ").filter(Boolean).map((p) => t(`admin.perm.${p}`)).join(", ") || t("dash.none") : t(`admin.${what}.${v}`));
  return (
    <section className="glass panel">
      <h2>{t("admin.log")}</h2>
      {status !== "ready" ? <LoadState status={status} onRetry={reload} /> : data.log.length === 0 ? <p className="muted">{t("admin.logEmpty")}</p> : (
        <ul className="plain-list">
          {data.log.map((x, i) => (
            <li key={i}>
              <span dir="auto">{t("admin.logLine", { by: x.byName, user: x.userName, what: t(`admin.${x.what}`), from: word(x.what, x.from), to: word(x.what, x.to) })}</span>
              <span className="muted">{fmtDate(todayStr(new Date(x.at)), true)} · {n(hhmm(x.at))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ManageUser({ id }) {
  const { request } = useAuth();
  const { t, n, fmtDate } = useLang();
  const { status, data, reload } = useLoad(`/api/admin-user?key=${encodeURIComponent(id)}`);
  const [ask, setAsk] = useState(null); // { text, change } waiting for "yes"

  const save = async (change) => {
    try {
      await request("/api/admin-update", { method: "POST", body: { key: id, ...change } });
      await reload();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: errorKey(e) };
    }
  };

  const back = <Link className="btn small admin-back" to="/admin">{t("admin.back")}</Link>;
  if (status !== "ready") return <>{back}<LoadState status={status} onRetry={reload} /></>;
  const { user: u, counts, self } = data;
  const locked = self || u.fixed;
  const admin = u.role === "admin";
  const active = u.status === "active";
  return (
    <>
      {back}
      <section className="glass panel">
        <Person user={u} sub={u.email || t("admin.noEmail")} />
        <dl className="facts">
          <div><dt>{t("profile.since")}</dt><dd>{u.createdAt ? fmtDate(todayStr(new Date(u.createdAt)), true) : "–"}</dd></div>
          <div><dt>{t("admin.status")}</dt><dd>{t(`admin.status.${u.status}`)}</dd></div>
          <div><dt>{t("admin.role")}</dt><dd>{t(`admin.role.${u.role}`)}</dd></div>
          {[["events", "nav.schedule"], ["tasks", "nav.tasks"], ["runs", "history.sessions"], ["friends", "nav.friends"]].map(([k, label]) => (
            <div key={k}><dt>{t(label)}</dt><dd>{n(counts[k])}</dd></div>
          ))}
        </dl>
      </section>
      <section className="glass panel">
        <h2>{t("admin.access")}</h2>
        {locked && <p className="muted">{t(self ? "err.selfAdmin" : "err.fixedAdmin")}</p>}
        <div className="setting">
          <div><strong>{t("admin.role")}</strong><p className="muted">{t("admin.roleHint")}</p></div>
          <button type="button" className={`btn small ${admin ? "danger" : ""}`} disabled={locked} onClick={() => setAsk({ text: t(admin ? "admin.askUser" : "admin.askAdmin", { name: u.name }), change: { role: admin ? "user" : "admin" } })}>
            {t(admin ? "admin.makeUser" : "admin.makeAdmin")}
          </button>
        </div>
        <div className="setting">
          <div><strong>{t("admin.status")}</strong><p className="muted">{t("admin.statusHint")}</p></div>
          <button type="button" className={`btn small ${active ? "danger" : ""}`} disabled={locked} onClick={() => setAsk({ text: t(active ? "admin.askOff" : "admin.askOn", { name: u.name }), change: { status: active ? "disabled" : "active" } })}>
            {t(active ? "admin.turnOff" : "admin.turnOn")}
          </button>
        </div>
        {PERMISSIONS.map((p) => {
          const on = !u.denied.includes(p);
          return (
            <div key={p} className="setting">
              <div><strong>{t(`admin.perm.${p}`)}</strong></div>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={on}
                aria-label={t(`admin.perm.${p}`)}
                onChange={() => setAsk({ text: t(on ? "admin.askDeny" : "admin.askAllow", { name: u.name, what: t(`admin.perm.${p}`) }), change: { denied: on ? [...u.denied, p] : u.denied.filter((x) => x !== p) } })}
              />
            </div>
          );
        })}
      </section>
      {ask && <ConfirmModal title={t("admin.confirm")} text={ask.text} confirmLabel={t("admin.yes")} danger={false} onConfirm={() => save(ask.change)} onClose={() => setAsk(null)} />}
    </>
  );
}

// The server checks every request again; hiding this page is only for tidiness.
function Admin() {
  const { user } = useAuth();
  const { t } = useLang();
  const { id } = useParams();
  const [tab, setTab] = useState("users");
  if (user.role !== "admin") return <Navigate to="/profile" replace />;
  if (id) return <ManageUser key={id} id={id} />;
  return (
    <>
      <h2>{t("admin.title")}</h2>
      <Tabs label={t("admin.title")} value={tab} onChange={setTab} tabs={[{ id: "users", label: t("admin.users") }, { id: "log", label: t("admin.log") }]} />
      {tab === "users" ? <Users /> : <AuditLog />}
    </>
  );
}

export default Admin;
