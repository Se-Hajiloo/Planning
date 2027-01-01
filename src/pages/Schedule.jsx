import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import DateNav from "../components/DateNav.jsx";
import EventForm from "../components/EventForm.jsx";
import EventList from "../components/EventList.jsx";
import SharedItems from "../components/SharedItems.jsx";
import Tabs from "../components/Tabs.jsx";
import Toast from "../components/Toast.jsx";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { byStart } from "../lib/schedule.js";
import { toMin, todayStr } from "../lib/time.js";

function MySchedule() {
  const { events, settings, addEvent, toggleEvent, deleteEvent, rearrangeDay, undo } = useData();
  const { t, n, dur, dir } = useLang();
  const [date, setDate] = useState(() => todayStr());
  const [toast, setToast] = useState(null); // { text: () => string, canUndo }

  const day = events.filter((e) => e.date === date).sort(byStart);
  const planned = day.reduce((sum, e) => sum + toMin(e.end) - toMin(e.start), 0);

  // The message is built when it is shown, so it follows a language switch
  const movedText = (moved, prefix = "") => () => {
    const arrow = dir === "rtl" ? "←" : "→";
    const list =
      moved.slice(0, 2).map((m) => `${m.title} ${n(m.from)} ${arrow} ${n(m.to)}`).join(dir === "rtl" ? "، " : ", ") +
      (moved.length > 2 ? "…" : "");
    return prefix + t("sch.moved", { count: moved.length, mins: settings.breakMinutes, list });
  };

  const handleAdd = (input) => {
    const result = addEvent({ ...input, date });
    if (result.ok && result.moved.length > 0) {
      setToast({ text: movedText(result.moved, t("sch.addedPrefix")), canUndo: true });
    }
    return result;
  };

  const handleRearrange = () => {
    const result = rearrangeDay(date);
    if (!result.ok) setToast({ text: () => t(result.error) });
    else if (result.moved.length === 0) setToast({ text: () => t("sch.alreadyBreaks") });
    else setToast({ text: movedText(result.moved), canUndo: true });
  };

  return (
    <>
      <DateNav date={date} onChange={setDate} />
      <EventForm onAdd={handleAdd} />

      <div className="row-between">
        <p className="muted">
          {t("sch.count", { count: day.length })}
          {day.length > 0 && ` · ${t("sch.planned", { dur: dur(planned) })}`}
        </p>
        {settings.autoBreaks && day.length > 1 && (
          <button type="button" className="btn small" onClick={handleRearrange}>
            {t("sch.rearrange")}
          </button>
        )}
      </div>

      <EventList
        key={date}
        events={day}
        date={date}
        breakLimit={settings.autoBreaks ? settings.breakMinutes : -1}
        onToggle={toggleEvent}
        onDelete={deleteEvent}
      />

      {toast && (
        <Toast
          message={toast.text()}
          actionLabel={toast.canUndo ? t("toast.undo") : undefined}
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

// your own, and what friends shared with you (never mixed)
function Schedule() {
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "friends" ? "friends" : "mine";
  return (
    <>
      <Tabs
        label={t("nav.schedule")}
        value={tab}
        onChange={(id) => setParams(id === "friends" ? { tab: id } : {})}
        tabs={[{ id: "mine", label: t("sch.mine") }, { id: "friends", label: t("nav.friends") }]}
      />
      {tab === "friends" ? <SharedItems kind="event" /> : <MySchedule />}
    </>
  );
}

export default Schedule;
