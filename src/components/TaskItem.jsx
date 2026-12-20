import { useLang } from "../context/LangContext.jsx";
import { burst } from "../lib/motion.js";
import { StarIcon, TrashIcon } from "./Icons.jsx";

function TaskItem({ task, onToggle, onImportant, onDelete }) {
  const { t } = useLang();
  return (
    <div className={`task ${task.done ? "task-done" : ""}`}>
      <button
        type="button"
        className="task-check"
        onClick={(e) => {
          if (!task.done) burst(e.currentTarget); // confetti when you finish it
          onToggle();
        }}
        aria-pressed={task.done}
        aria-label={t(task.done ? "task.markUndone" : "task.markDone")}
      >
        {task.done ? "✓" : ""}
      </button>
      <span className="task-text" dir="auto">{task.text}</span>
      <button
        type="button"
        className={`task-icon ${task.important ? "task-star" : ""}`}
        onClick={onImportant}
        aria-pressed={!!task.important}
        aria-label={t(task.important ? "task.removeImportant" : "task.markImportant")}
      >
        <StarIcon filled={!!task.important} />
      </button>
      <button type="button" className="task-icon task-del" onClick={onDelete} aria-label={t("task.delete", { text: task.text })}>
        <TrashIcon />
      </button>
    </div>
  );
}

export default TaskItem;
