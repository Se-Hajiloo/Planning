import { useLang } from "../context/LangContext.jsx";
import SessionCard from "./SessionCard.jsx";

// The history of one day, as a friend shared it
function SharedDay({ history, open }) {
  const { t, n } = useLang();
  const { events, tasks, runs } = history;
  return (
    <details className="shared-day" open={open}>
      <summary>{t("shared.summary", { events: events.length, tasks: tasks.length, runs: runs.length })}</summary>
      {runs.map((r, i) => <SessionCard key={r.id} run={r} no={i + 1} plain />)}
      <ul className="plain-list">
        {events.map((e, i) => (
          <li key={`e${i}`}><span dir="auto">{e.title}</span><span className="muted" dir="ltr">{n(e.start)} – {n(e.end)}</span></li>
        ))}
        {tasks.map((x, i) => (
          <li key={`t${i}`}><span dir="auto">{x.text}</span><span className="muted">{t("history.task")}</span></li>
        ))}
      </ul>
    </details>
  );
}

export default SharedDay;
