import { useMemo } from "react";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";

// Things you added before, offered again while you type a new one.
// kind: "event" | "task". Clicking one calls onPick(suggestion).
function SuggestionChips({ kind, query, onPick }) {
  const { suggestions, deleteSuggestion } = useData();
  const { t, n } = useLang();
  const q = query.trim().toLowerCase();

  const list = useMemo(
    () =>
      suggestions
        .filter((s) => s.kind === kind && s.title.toLowerCase() !== q && (!q || s.title.toLowerCase().includes(q)))
        .sort((a, b) => b.uses - a.uses || b.lastUsed - a.lastUsed)
        .slice(0, 6),
    [suggestions, kind, q],
  );

  if (list.length === 0) return null;

  return (
    <div className="sug" role="group" aria-label={t("sug.title")}>
      <span className="sug-label muted">{t("sug.title")}</span>
      {list.map((s) => (
        <span key={s.id} className="sug-chip">
          <button type="button" className="sug-pick" onClick={() => onPick(s)}>
            <span dir="auto">{s.title}</span>
            {s.start && s.suggestTime !== false && <small dir="ltr">{n(s.start)}–{n(s.end)}</small>}
          </button>
          <button type="button" className="sug-x" onClick={() => deleteSuggestion(s.id)} aria-label={t("sug.forget", { title: s.title })}>
            ×
          </button>
        </span>
      ))}
    </div>
  );
}

export default SuggestionChips;
