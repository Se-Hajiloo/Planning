import { StarIcon, TrashIcon } from "./Icons.jsx";

function TaskItem({ task, onToggle, onImportant, onDelete }) {
  return (
    <li className={`task ${task.done ? "task-done" : ""}`}>
      <button
        type="button"
        className="task-check"
        onClick={onToggle}
        aria-pressed={task.done}
        aria-label={task.done ? "Mark as not done" : "Mark as done"}
      >
        {task.done ? "✓" : ""}
      </button>
      <span className="task-text" dir="auto">{task.text}</span>
      <button
        type="button"
        className={`task-icon ${task.important ? "task-star" : ""}`}
        onClick={onImportant}
        aria-pressed={!!task.important}
        aria-label={task.important ? "Remove importance" : "Mark as important"}
      >
        <StarIcon filled={!!task.important} />
      </button>
      <button type="button" className="task-icon task-del" onClick={onDelete} aria-label={`Delete task: ${task.text}`}>
        <TrashIcon />
      </button>
    </li>
  );
}

export default TaskItem;
