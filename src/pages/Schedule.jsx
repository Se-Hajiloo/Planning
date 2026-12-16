import { useState } from "react";
import DateNav from "../components/DateNav.jsx";
import EventForm from "../components/EventForm.jsx";
import EventList from "../components/EventList.jsx";
import Toast from "../components/Toast.jsx";
import { useData } from "../context/DataContext.jsx";
import { byStart } from "../lib/schedule.js";
import { durationLabel, toMin, todayStr } from "../lib/time.js";

function movedMessage(moved, breakMinutes, prefix = "") {
  const list = moved.slice(0, 2).map((m) => `${m.title} ${m.from} → ${m.to}`).join(", ");
  return `${prefix}Moved ${moved.length} event${moved.length > 1 ? "s" : ""} to keep a ${breakMinutes}-minute break: ${list}${moved.length > 2 ? "…" : ""}`;
}

function Schedule() {
  const { events, settings, addEvent, toggleEvent, deleteEvent, rearrangeDay, undo } = useData();
  const [date, setDate] = useState(() => todayStr());
  const [toast, setToast] = useState(null);

  const day = events.filter((e) => e.date === date).sort(byStart);
  const planned = day.reduce((sum, e) => sum + toMin(e.end) - toMin(e.start), 0);

  const handleAdd = (input) => {
    const result = addEvent({ ...input, date });
    if (result.ok && result.moved.length > 0) {
      setToast({ message: movedMessage(result.moved, settings.breakMinutes, "Event added. "), canUndo: true });
    }
    return result;
  };

  const handleRearrange = () => {
    const result = rearrangeDay(date);
    if (!result.ok) setToast({ message: result.error });
    else if (result.moved.length === 0) setToast({ message: "Everything already has its break." });
    else setToast({ message: movedMessage(result.moved, settings.breakMinutes), canUndo: true });
  };

  return (
    <>
      <DateNav date={date} onChange={setDate} />
      <EventForm onAdd={handleAdd} />

      <div className="row-between">
        <p className="muted">
          {day.length} event{day.length === 1 ? "" : "s"}
          {day.length > 0 && ` · ${durationLabel(planned)} planned`}
        </p>
        {settings.autoBreaks && day.length > 1 && (
          <button type="button" className="btn small" onClick={handleRearrange}>
            Re-arrange with breaks
          </button>
        )}
      </div>

      <EventList
        events={day}
        date={date}
        breakLimit={settings.autoBreaks ? settings.breakMinutes : -1}
        onToggle={toggleEvent}
        onDelete={deleteEvent}
      />

      {toast && (
        <Toast
          message={toast.message}
          actionLabel={toast.canUndo ? "Undo" : undefined}
          onAction={() => {
            undo();
            setToast(null);
          }}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}

export default Schedule;
