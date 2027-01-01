import { useLang } from "../context/LangContext.jsx";
import { burst } from "../lib/motion.js";
import { ClockIcon, PencilIcon, ShareIcon, StarIcon, TrashIcon } from "./Icons.jsx";

// onSchedule is only given for tasks of today that are not done: it opens the dialog to give them a time
function TaskItem({ task, onToggle, onImportant, onEdit, onShare, onSchedule, onDelete }) {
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
      {onSchedule && (
        <button
          type="button"
          className="task-icon task-time"
          onClick={onSchedule}
          aria-label={t("task.toEvent", { text: task.text })}
          title={t("task.giveTime")}
        >
          <ClockIcon />
        </button>
      )}
      {onEdit && (
        <button type="button" className="task-icon" onClick={onEdit} aria-label={t("task.edit", { text: task.text })}>
          <PencilIcon />
        </button>
      )}
      <button type="button" className="task-icon" onClick={onShare} aria-label={t("share.aria", { title: task.text })} title={t("share.button")}>
        <ShareIcon />
      </button>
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
