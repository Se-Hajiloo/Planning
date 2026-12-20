import { useState } from "react";
import DateNav from "../components/DateNav.jsx";
import { StarIcon } from "../components/Icons.jsx";
import SuggestionChips from "../components/SuggestionChips.jsx";
import TaskItem from "../components/TaskItem.jsx";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { sortTasks } from "../lib/schedule.js";
import { todayStr } from "../lib/time.js";

function Tasks() {
  const { tasks, addTask, toggleTask, toggleImportant, deleteTask, carryOver } = useData();
  const { t } = useLang();
  const [date, setDate] = useState(() => todayStr());
  const [text, setText] = useState("");
  const [important, setImportant] = useState(false);
  const [error, setError] = useState(""); // a translation key

  const today = todayStr();
  const list = sortTasks(tasks.filter((x) => x.date === date));
  const done = list.filter((x) => x.done).length;
  const overdue = tasks.filter((x) => !x.done && x.date < today).length;

  const submit = (e) => {
    e.preventDefault();
    const result = addTask({ text, date, important });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setText("");
    setImportant(false);
    setError("");
  };

  return (
    <>
      <DateNav date={date} onChange={setDate} />

      <form className="glass panel task-form" onSubmit={submit}>
        <input
          className="input"
          dir="auto"
          placeholder={t("task.placeholder")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label={t("task.newAria")}
        />
        <button
          type="button"
          className={`btn icon-btn ${important ? "on" : ""}`}
          onClick={() => setImportant((v) => !v)}
          aria-pressed={important}
          aria-label={t("task.markImportant")}
          title={t("task.important")}
        >
          <StarIcon filled={important} />
        </button>
        <button type="submit" className="btn primary">{t("task.add")}</button>
      </form>
      <SuggestionChips kind="task" query={text} onPick={(s) => setText(s.title)} />
      {error && <p className="form-error" role="alert">{t(error)}</p>}

      {date === today && overdue > 0 && (
        <section className="glass banner">
          <p>{t("task.overdue", { count: overdue })}</p>
          <button type="button" className="btn small" onClick={() => carryOver(today)}>
            {t("task.moveToday")}
          </button>
        </section>
      )}

      {list.length > 0 && <p className="muted">{t("task.progress", { done, total: list.length })}</p>}

      {list.length === 0 ? (
        <p className="empty-text">{t("task.none")}</p>
      ) : (
        <ul className="task-list">
          {list.map((x) => (
            <TaskItem
              key={x.id}
              task={x}
              onToggle={() => toggleTask(x.id)}
              onImportant={() => toggleImportant(x.id)}
              onDelete={() => deleteTask(x.id)}
            />
          ))}
        </ul>
      )}
    </>
  );
}

export default Tasks;
