import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";

// Settings: everything that is offered again while you type, and a way to forget it
function SavedSuggestions() {
  const { suggestions, deleteSuggestion } = useData();
  const { t, n } = useLang();
  const list = [...suggestions].sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));
  return (
    <section className="glass panel">
      <h2>{t("sug.manage")}</h2>
      {list.length === 0 ? <p className="muted">{t("sug.none")}</p> : (
        <ul className="plain-list">
          {list.map((s) => (
            <li key={s.id}>
              <span dir="auto">{s.title}</span>
              <span className="muted">
                {t(s.kind === "event" ? "history.event" : "history.task")}
                {s.start && s.suggestTime !== false && <> · <span dir="ltr">{n(s.start)} – {n(s.end)}</span></>}
              </span>
              <button type="button" className="btn small" onClick={() => deleteSuggestion(s.id)} aria-label={t("sug.forget", { title: s.title })}>{t("ev.deleteBtn")}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default SavedSuggestions;
