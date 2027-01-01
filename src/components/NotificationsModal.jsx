import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLang } from "../context/LangContext.jsx";
import { useSocial } from "../context/SocialContext.jsx";
import { hhmm, todayStr } from "../lib/time.js";
import Avatar from "./Avatar.jsx";
import LoadState from "./LoadState.jsx";
import Modal from "./Modal.jsx";
import Tabs from "./Tabs.jsx";

function text(note, t, fmtDate) {
  if (note.type === "friendRequest") return t(`notes.request.${note.state}`);
  if (note.type === "friendAccepted") return t("notes.accepted");
  if (note.date) return t("notes.history", { date: fmtDate(note.date) });
  if (note.events + note.tasks === 1) return t(note.events ? "notes.event" : "notes.task", { title: note.title });
  return t("notes.items", { events: note.events, tasks: note.tasks });
}

function NotificationsModal({ onClose }) {
  const { notes, unread, status, refresh, change } = useSocial();
  const { t, n, fmtDate } = useLang();
  const navigate = useNavigate();
  const [tab, setTab] = useState("unread");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (path, body) => {
    setBusy(true);
    const r = await change(path, body);
    setError(r.ok ? "" : r.error);
    setBusy(false);
  };
  const open = (note) => {
    if (!note.read) change("/api/notes-read", { ids: [note.id] });
    const page = note.type !== "share" ? "/friends" : `${note.date ? "/history" : note.events ? "/schedule" : "/tasks"}?tab=friends&share=${note.shares[0]}`;
    navigate(page);
    onClose();
  };

  const list = notes.filter((x) => tab === "all" || x.read === (tab === "read"));
  return (
    <Modal title={t("notes.title")} onClose={onClose}>
      <Tabs
        label={t("notes.title")}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "unread", label: t("notes.unread"), count: n(unread) },
          { id: "read", label: t("notes.read"), count: n(notes.length - unread) },
          { id: "all", label: t("notes.all"), count: n(notes.length) },
        ]}
      />
      {error && <p className="form-error" role="alert">{t(error)}</p>}
      {status !== "ready" ? (
        <LoadState status={status} onRetry={refresh} />
      ) : list.length === 0 ? (
        <p className="empty-text">{t(`notes.none.${tab}`)}</p>
      ) : (
        <ul className="notes">
          {list.map((x) => (
            <li key={x.id} className={`note ${x.read ? "" : "note-unread"}`}>
              <Avatar user={x.from} size={36} />
              <div className="note-text">
                <strong dir="auto">@{x.from.name}</strong>
                <span dir="auto">{text(x, t, fmtDate)}</span>
                <span className="muted small">{fmtDate(todayStr(new Date(x.at)))} · {n(hhmm(x.at))}</span>
                <div className="note-actions">
                  {x.type === "friendRequest" && x.state === "pending" && (
                    <>
                      <button type="button" className="btn small primary" disabled={busy} onClick={() => run("/api/friend-respond", { key: x.from.key, accept: true })}>{t("friends.accept")}</button>
                      <button type="button" className="btn small" disabled={busy} onClick={() => run("/api/friend-respond", { key: x.from.key, accept: false })}>{t("friends.reject")}</button>
                    </>
                  )}
                  {x.type === "share" && (x.shares.length > 0 ? (
                    <button type="button" className="btn small" onClick={() => open(x)}>{t("notes.open")}</button>
                  ) : (
                    <span className="muted small">{t("notes.gone")}</span>
                  ))}
                  {x.type === "friendAccepted" && <button type="button" className="btn small" onClick={() => open(x)}>{t("nav.friends")}</button>}
                  <button type="button" className="btn small" disabled={busy} onClick={() => run("/api/notes-read", { ids: [x.id], read: !x.read })}>
                    {t(x.read ? "notes.markUnread" : "notes.markRead")}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {unread > 0 && (
        <div className="actions-row">
          <button type="button" className="btn small" disabled={busy} onClick={() => run("/api/notes-read", { ids: "all" })}>{t("notes.markAll")}</button>
        </div>
      )}
    </Modal>
  );
}

export default NotificationsModal;
