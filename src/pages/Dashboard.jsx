import { Link } from "react-router-dom";
import EventList from "../components/EventList.jsx";
import { FlameIcon } from "../components/Icons.jsx";
import ProgressRing from "../components/ProgressRing.jsx";
import TaskList from "../components/TaskList.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useEditor } from "../context/EditorContext.jsx";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { useNow } from "../hooks/useNow.js";
import { byStart, sortTasks } from "../lib/schedule.js";
import { computeStreak } from "../lib/streak.js";
import { addDays, nowMin, toMin, todayStr } from "../lib/time.js";

function Dashboard() {
  const { user } = useAuth();
  const { t, n, dur, fmtDate } = useLang();
  const { events, tasks, settings, toggleEvent, deleteEvent, toggleTask, toggleImportant, deleteTask } = useData();
  const { openTask } = useEditor();
  const now = useNow();
  const today = todayStr(now);
  const nm = nowMin(now);

  const todays = events.filter((e) => e.date === today).sort(byStart);
  const todayTasks = tasks.filter((x) => x.date === today);
  const doneEvents = todays.filter((e) => e.done).length;
  const doneTasks = todayTasks.filter((x) => x.done).length;
  const untimed = todayTasks.filter((x) => !x.done); // today's open tasks have no time yet
  const overdue = tasks.filter((x) => !x.done && x.date < today).length;
  const upcoming = events.filter((e) => e.date > today && e.date <= addDays(today, 7)).length;
  const plannedMin = todays.reduce((sum, e) => sum + toMin(e.end) - toMin(e.start), 0);

  const current = todays.find((e) => !e.done && toMin(e.start) <= nm && nm < toMin(e.end));
  const next = todays.find((e) => !e.done && toMin(e.start) > nm);

  const total = todays.length + todayTasks.length;
  const pct = total ? Math.round(((doneEvents + doneTasks) / total) * 100) : 0;

  const streak = computeStreak(events, tasks, today);
  let streakHint;
  if (streak.todayHasItems && !streak.todayComplete) streakHint = t("streak.keepGoing", { n: streak.current + 1 });
  else if (streak.todayComplete) streakHint = t("streak.todayDone");
  else streakHint = t("streak.start");

  const hour = now.getHours();
  const greeting = hour < 12 ? "dash.goodMorning" : hour < 18 ? "dash.goodAfternoon" : "dash.goodEvening";

  let focus;
  if (current) {
    focus = {
      label: t("dash.nowLabel"),
      value: current.title,
      sub: t("dash.endsIn", { time: n(current.end), dur: dur(toMin(current.end) - nm) }),
    };
  } else if (next) {
    focus = {
      label: t("dash.nextLabel"),
      value: next.title,
      sub: t("dash.startsIn", { time: n(next.start), dur: dur(toMin(next.start) - nm) }),
    };
  } else if (todays.length > 0) {
    focus = { label: t("dash.scheduleLabel"), value: t("dash.allClear"), sub: t("dash.allClearSub") };
  } else {
    focus = { label: t("dash.scheduleLabel"), value: t("dash.noEventsToday"), sub: t("dash.dayFree") };
  }

  return (
    <>
      <section className="glass panel greet">
        <div>
          <h2 dir="auto">{t(greeting, { name: user.name })}</h2>
          <p className="muted">{fmtDate(today)}</p>
        </div>
        <div className="streak" title={t("streak.title")}>
          <span className={`streak-flame ${streak.current > 0 ? "on" : ""}`}><FlameIcon size={28} /></span>
          <div>
            <strong>{streak.current > 0 ? t("streak.current", { count: streak.current }) : t("streak.none")}</strong>
            <span className="muted streak-sub">{streakHint}</span>
            {streak.best > 0 && <span className="muted streak-sub">{t("streak.best", { count: streak.best })}</span>}
          </div>
        </div>
      </section>

      {overdue > 0 && (
        <section className="glass banner">
          <p>{t("dash.overdue", { count: overdue })}</p>
          <Link className="btn small" to="/tasks">{t("dash.review")}</Link>
        </section>
      )}

      {untimed.length > 0 && (
        <section className="glass banner">
          <p>{t("dash.untimed", { count: untimed.length })}</p>
          <button type="button" className="btn small" onClick={() => openTask(sortTasks(untimed)[0].id, { focus: "time" })}>
            {t("dash.giveTime")}
          </button>
        </section>
      )}

      <section className="stats">
        <div className="glass stat stat-wide">
          <span className="muted">{focus.label}</span>
          <strong className="stat-value" dir="auto">{focus.value}</strong>
          <span className="muted">{focus.sub}</span>
        </div>
        <div className="glass stat">
          <span className="muted">{t("dash.eventsToday")}</span>
          <strong className="stat-value">{todays.length ? n(`${doneEvents} / ${todays.length}`) : t("dash.none")}</strong>
          <span className="muted">{todays.length ? t("dash.completed") : t("dash.nothingScheduled")}</span>
        </div>
        <div className="glass stat">
          <span className="muted">{t("dash.tasksToday")}</span>
          <strong className="stat-value">{todayTasks.length ? n(`${doneTasks} / ${todayTasks.length}`) : t("dash.none")}</strong>
          <span className="muted">{todayTasks.length ? t("dash.completed") : t("dash.noTasksYet")}</span>
        </div>
        <div className="glass stat">
          <span className="muted">{t("dash.plannedToday")}</span>
          <strong className="stat-value">{todays.length ? dur(plannedMin) : t("dash.none")}</strong>
          <span className="muted">{todays.length ? t("dash.ofScheduled") : t("dash.noTimeBlocked")}</span>
        </div>
        <div className="glass stat">
          <span className="muted">{t("dash.next7")}</span>
          <strong className="stat-value">{upcoming ? n(upcoming) : t("dash.none")}</strong>
          <span className="muted">{upcoming ? t("dash.eventsPlanned", { count: upcoming }) : t("dash.nothingPlanned")}</span>
        </div>
      </section>

      {total > 0 && (
        <section className="glass panel progress-panel">
          <ProgressRing pct={pct} label={t("dash.progress")} />
          <div>
            <strong>{t("dash.progress")}</strong>
            <p className="muted">{t("task.progress", { done: doneEvents + doneTasks, total })}</p>
          </div>
        </section>
      )}

      {total === 0 ? (
        <section className="glass panel empty-box">
          <h3>{t("dash.emptyTitle")}</h3>
          <p className="muted">{t("dash.emptySub")}</p>
          <div className="actions-row">
            <Link className="btn primary" to="/schedule">{t("dash.addEvent")}</Link>
            <Link className="btn" to="/tasks">{t("dash.addTask")}</Link>
          </div>
        </section>
      ) : (
        <div className="two-col">
          <section className="stack">
            <h3 className="section-title">{t("dash.todaySchedule")}</h3>
            {todays.length === 0 ? (
              <div className="glass panel empty-box">
                <p className="muted">{t("dash.noEvents")}</p>
                <Link className="btn small" to="/schedule">{t("dash.addEvent")}</Link>
              </div>
            ) : (
              <EventList
                events={todays}
                date={today}
                breakLimit={settings.autoBreaks ? settings.breakMinutes : -1}
                onToggle={toggleEvent}
                onDelete={deleteEvent}
              />
            )}
          </section>
          <section className="stack">
            <h3 className="section-title">{t("dash.todayTasks")}</h3>
            {todayTasks.length === 0 ? (
              <div className="glass panel empty-box">
                <p className="muted">{t("dash.noTasks")}</p>
                <Link className="btn small" to="/tasks">{t("dash.addTask")}</Link>
              </div>
            ) : (
              <TaskList
                tasks={sortTasks(todayTasks).slice(0, 6)}
                onToggle={toggleTask}
                onImportant={toggleImportant}
                onDelete={deleteTask}
              />
            )}
            {todayTasks.length > 6 && (
              <Link className="muted" to="/tasks">{t("dash.viewAll", { count: todayTasks.length })}</Link>
            )}
          </section>
        </div>
      )}
    </>
  );
}

export default Dashboard;
