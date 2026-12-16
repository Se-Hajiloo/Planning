import { useState } from "react";
import DateNav from "../components/DateNav.jsx";
import { StarIcon } from "../components/Icons.jsx";
import TaskItem from "../components/TaskItem.jsx";
import { useData } from "../context/DataContext.jsx";
import { sortTasks } from "../lib/schedule.js";
import { todayStr } from "../lib/time.js";

function Tasks() {
  const { tasks, addTask, toggleTask, toggleImportant, deleteTask, carryOver } = useData();
  const [date, setDate] = useState(() => todayStr());
  const [text, setText] = useState("");
  const [important, setImportant] = useState(false);
  const [error, setError] = useState("");

  const today = todayStr();
  const list = sortTasks(tasks.filter((t) => t.date === date));
  const done = list.filter((t) => t.done).length;
  const overdue = tasks.filter((t) => !t.done && t.date < today).length;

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
          placeholder="Add a task for this day (no time needed)"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="New task"
        />
        <button
          type="button"
          className={`btn icon-btn ${important ? "on" : ""}`}
          onClick={() => setImportant((v) => !v)}
          aria-pressed={important}
          aria-label="Mark as important"
          title="Important"
        >
          <StarIcon filled={important} />
        </button>
        <button type="submit" className="btn primary">Add</button>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}

      {date === today && overdue > 0 && (
        <section className="glass banner">
          <p>{overdue} unfinished task{overdue > 1 ? "s" : ""} from earlier days.</p>
          <button type="button" className="btn small" onClick={() => carryOver(today)}>
            Move to today
          </button>
        </section>
      )}

      {list.length > 0 && <p className="muted">{done} of {list.length} done</p>}

      {list.length === 0 ? (
        <p className="empty-text">No tasks on this day yet.</p>
      ) : (
        <ul className="task-list">
          {list.map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              onToggle={() => toggleTask(t.id)}
              onImportant={() => toggleImportant(t.id)}
              onDelete={() => deleteTask(t.id)}
            />
          ))}
        </ul>
      )}
    </>
  );
}

export default Tasks;
