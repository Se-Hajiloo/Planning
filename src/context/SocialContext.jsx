/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import NotificationsModal from "../components/NotificationsModal.jsx";
import ShareModal from "../components/ShareModal.jsx";
import Toast from "../components/Toast.jsx";
import { errorKey } from "../lib/api.js";
import { useAuth } from "./AuthContext.jsx";
import { useLang } from "./LangContext.jsx";

const SocialCtx = createContext(null);
export const useSocial = () => useContext(SocialCtx);

const EMPTY = { friends: [], incoming: [], outgoing: [], sharesIn: [], sharesOut: [], notes: [] };

// Friends, things shared with you and notifications. The server is the only source of
// truth: every change answers with the new state of everything.
export function SocialProvider({ children }) {
  const { request } = useAuth();
  const { t } = useLang();
  const [data, setData] = useState(EMPTY);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [sharing, setSharing] = useState(null); // what the share dialog starts with
  const [notesOpen, setNotesOpen] = useState(false);
  const [toast, setToast] = useState("");
  const turn = useRef(0); // an answer that is older than the last request is ignored

  const refresh = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const next = await request("/api/social");
      if (mine !== turn.current) return;
      setData(next);
      setStatus("ready");
    } catch {
      if (mine === turn.current) setStatus((s) => (s === "ready" ? s : "error"));
    }
  }, [request]);

  // change something: -> { ok } or { ok: false, error: <translation key> }
  const change = useCallback(
    async (path, body) => {
      const mine = ++turn.current;
      try {
        const next = await request(path, { method: "POST", body });
        if (mine === turn.current) {
          setData(next);
          setStatus("ready");
        }
        return { ok: true };
      } catch (e) {
        refresh(); // somebody else may have changed it meanwhile
        return { ok: false, error: errorKey(e) };
      }
    },
    [request, refresh],
  );

  // when the app opens, every minute, and when you come back to the tab
  useEffect(() => {
    const kick = () => {
      if (document.visibilityState !== "hidden") refresh();
    };
    const first = setTimeout(kick, 0);
    const timer = setInterval(kick, 60000);
    window.addEventListener("online", kick);
    document.addEventListener("visibilitychange", kick);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("online", kick);
      document.removeEventListener("visibilitychange", kick);
    };
  }, [refresh]);

  const value = useMemo(
    () => ({
      ...data,
      status,
      unread: data.notes.filter((x) => !x.read).length,
      refresh,
      change,
      openShare: (start = {}) => setSharing(start),
      openNotes: () => setNotesOpen(true),
    }),
    [data, status, refresh, change],
  );

  return (
    <SocialCtx.Provider value={value}>
      {children}
      {sharing && <ShareModal start={sharing} onClose={() => setSharing(null)} onShared={() => setToast(t("share.sent"))} />}
      {notesOpen && <NotificationsModal onClose={() => setNotesOpen(false)} />}
      {toast && <Toast message={toast} onClose={() => setToast("")} duration={4000} />}
    </SocialCtx.Provider>
  );
}
