import { useEffect, useState } from "react";
import ConfirmModal from "../components/ConfirmModal.jsx";
import LoadState from "../components/LoadState.jsx";
import Person from "../components/Person.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { useSocial } from "../context/SocialContext.jsx";
import { errorKey } from "../lib/api.js";

// What you can do with somebody, depending on how you know each other
function Actions({ user, relation, run, busy }) {
  const { t } = useLang();
  if (relation === "friend") return <span className="badge badge-done">{t("friends.isFriend")}</span>;
  if (relation === "outgoing") {
    return <button type="button" className="btn small" disabled={busy} onClick={() => run("/api/friend-cancel", { key: user.key })}>{t("friends.cancel")}</button>;
  }
  if (relation === "incoming") {
    return (
      <>
        <button type="button" className="btn small primary" disabled={busy} onClick={() => run("/api/friend-respond", { key: user.key, accept: true })}>{t("friends.accept")}</button>
        <button type="button" className="btn small" disabled={busy} onClick={() => run("/api/friend-respond", { key: user.key, accept: false })}>{t("friends.reject")}</button>
      </>
    );
  }
  return <button type="button" className="btn small primary" disabled={busy} onClick={() => run("/api/friend-request", { key: user.key })}>{t("friends.add")}</button>;
}

function Friends() {
  const { request } = useAuth();
  const { friends, incoming, outgoing, sharesOut, status, refresh, change, openShare } = useSocial();
  const { t, fmtDate } = useLang();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState(null); // { q, users } | { q, error }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(null);
  const q = query.trim();

  // search a moment after the last key
  useEffect(() => {
    if (q.length < 2) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      let next;
      try {
        next = { q, users: (await request(`/api/friend-search?q=${encodeURIComponent(q)}`)).users };
      } catch (e) {
        next = { q, error: errorKey(e) };
      }
      if (!cancelled) setFound(next);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [q, request]);

  const run = async (path, body) => {
    setBusy(true);
    const r = await change(path, body);
    setError(r.ok ? "" : r.error);
    setBusy(false);
  };
  // the lists are always up to date, the search result may be older
  const has = (list, key) => list.some((x) => x.key === key);
  const relation = (key) => (has(friends, key) ? "friend" : has(incoming, key) ? "incoming" : has(outgoing, key) ? "outgoing" : "none");

  return (
    <>
      <h2>{t("nav.friends")}</h2>
      <section className="glass panel" role="search">
        <label className="field">
          <span>{t("friends.find")}</span>
          <input className="input flat" type="search" dir="auto" placeholder={t("friends.placeholder")} value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        </label>
        {error && <p className="form-error" role="alert">{t(error)}</p>}
        {q.length >= 2 && (
          <div aria-live="polite">
            {found?.q !== q ? <p className="muted small-note">{t("load.loading")}</p>
              : found.error ? <p className="form-error">{t(found.error)}</p>
              : found.users.length === 0 ? <p className="muted small-note">{t("friends.nobody")}</p>
              : found.users.map((u) => (
                <Person key={u.key} user={u}><Actions user={u} relation={relation(u.key)} run={run} busy={busy} /></Person>
              ))}
          </div>
        )}
      </section>

      {status !== "ready" ? <LoadState status={status} onRetry={refresh} /> : (
        <>
          {incoming.length + outgoing.length > 0 && (
            <section className="glass panel">
              <h2>{t("friends.requests")}</h2>
              {incoming.map((u) => <Person key={u.key} user={u} sub={t("friends.wants")}><Actions user={u} relation="incoming" run={run} busy={busy} /></Person>)}
              {outgoing.map((u) => <Person key={u.key} user={u} sub={t("friends.waiting")}><Actions user={u} relation="outgoing" run={run} busy={busy} /></Person>)}
            </section>
          )}

          <section className="glass panel">
            <h2>{t("friends.mine")}</h2>
            {friends.length === 0 ? <p className="muted">{t("friends.none")}</p> : friends.map((u) => (
              <div key={u.key}>
                <Person user={u}>
                  <button type="button" className="btn small" onClick={() => openShare({ to: [u.key] })}>{t("share.button")}</button>
                  <button type="button" className="btn small danger" onClick={() => setRemoving(u)}>{t("friends.remove")}</button>
                </Person>
                {u.bio && <p className="muted person-bio" dir="auto">{u.bio}</p>}
              </div>
            ))}
          </section>

          {sharesOut.length > 0 && (
            <details className="glass panel">
              <summary>{t("shared.mine", { count: sharesOut.length })}</summary>
              <ul className="plain-list">
                {sharesOut.map((s) => (
                  <li key={s.id}>
                    <span dir="auto">{s.title || t("shared.day", { date: fmtDate(s.date) })}</span>
                    <span className="muted" dir="auto">@{s.to.name} · {fmtDate(s.date)}</span>
                    <button type="button" className="btn small" disabled={busy} onClick={() => run("/api/share-remove", { id: s.id })}>{t("shared.takeBack")}</button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      {removing && (
        <ConfirmModal
          title={t("friends.remove")}
          text={t("friends.removeText", { name: removing.name })}
          confirmLabel={t("friends.remove")}
          onConfirm={() => change("/api/friend-remove", { key: removing.key })}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}

export default Friends;
