import { useRef, useState } from "react";
import { useEditor } from "../context/EditorContext.jsx";
import { useSocial } from "../context/SocialContext.jsx";
import { useFlip } from "../hooks/useFlip.js";
import { todayStr } from "../lib/time.js";
import Reveal from "./Reveal.jsx";
import TaskItem from "./TaskItem.jsx";

// Tasks that slide in, shrink away when deleted and glide when the order changes
function TaskList({ tasks, onToggle, onImportant, onDelete }) {
  const { openTask } = useEditor();
  const { openShare } = useSocial();
  const today = todayStr();
  const ref = useRef(null);
  const [leaving, setLeaving] = useState(() => new Set());
  const [firstIds] = useState(() => new Set(tasks.map((x) => x.id))); // only these get the staggered entrance
  useFlip(ref);

  const startLeave = (id) => setLeaving((s) => new Set(s).add(id));
  const gone = (id) => {
    setLeaving((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
    onDelete(id);
  };

  return (
    <ul className="task-list" ref={ref}>
      {tasks.map((x, i) => (
        <Reveal key={x.id} data-flip={x.id} index={firstIds.has(x.id) ? i : 0} leaving={leaving.has(x.id)} onGone={() => gone(x.id)}>
          <TaskItem
            task={x}
            onToggle={() => onToggle(x.id)}
            onImportant={() => onImportant(x.id)}
            onEdit={() => openTask(x.id)}
            onShare={() => openShare({ date: x.date, tasks: [x.id] })}
            onSchedule={x.date === today && !x.done ? () => openTask(x.id, { focus: "time" }) : undefined}
            onDelete={() => startLeave(x.id)}
          />
        </Reveal>
      ))}
    </ul>
  );
}

export default TaskList;
