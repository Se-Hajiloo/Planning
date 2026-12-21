/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { EventEditor, TaskEditor } from "../components/EditModals.jsx";
import Toast from "../components/Toast.jsx";
import { useData } from "./DataContext.jsx";
import { useLang } from "./LangContext.jsx";

const EditorCtx = createContext(null);
export const useEditor = () => useContext(EditorCtx);

// Opens the edit dialogs from anywhere: openTask(id, { focus: "time" }) / openEvent(id).
// The item is looked up again on every render, so the dialog closes by itself if
// it disappears (for example when it is deleted on another device).
export function EditorProvider({ children }) {
  const { tasks, events, undo } = useData();
  const { t } = useLang();
  const [target, setTarget] = useState(null); // { kind, id, focus }
  const [toast, setToast] = useState(null);

  const close = useCallback(() => setTarget(null), []);
  const api = useMemo(
    () => ({
      openTask: (id, opts) => setTarget({ kind: "task", id, focus: opts?.focus }),
      openEvent: (id) => setTarget({ kind: "event", id }),
    }),
    [],
  );

  const saved = ({ kind, moved = [] }) => {
    const shifted = moved.length > 0;
    const message = {
      saved: shifted ? "edit.savedMoved" : "edit.saved",
      converted: shifted ? "edit.convertedMoved" : "edit.converted",
      toTask: "edit.eventToTask",
    }[kind];
    setToast({ message: t(message) });
  };

  const task = target?.kind === "task" ? tasks.find((x) => x.id === target.id) : null;
  const event = target?.kind === "event" ? events.find((x) => x.id === target.id) : null;

  return (
    <EditorCtx.Provider value={api}>
      {children}
      {task && <TaskEditor key={task.id} task={task} focus={target.focus} onClose={close} onSaved={saved} />}
      {event && <EventEditor key={event.id} event={event} onClose={close} onSaved={saved} />}
      {toast && (
        <Toast
          message={toast.message}
          actionLabel={t("toast.undo")}
          onAction={() => {
            undo();
            setToast(null);
          }}
          onClose={() => setToast(null)}
        />
      )}
    </EditorCtx.Provider>
  );
}
