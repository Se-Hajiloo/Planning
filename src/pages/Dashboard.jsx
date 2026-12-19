import { Link } from "react-router-dom";
import EventList from "../components/EventList.jsx";
import TaskItem from "../components/TaskItem.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useData } from "../context/DataContext.jsx";
import { useNow } from "../hooks/useNow.js";
import { byStart, sortTasks } from "../lib/schedule.js";
import { addDays, durationLabel, formatDate, nowMin, toMin, todayStr } from "../lib/time.js";

function Dashboard() {
  const { user } = useAuth();
  const { events, tasks, settings, toggleEvent, deleteEvent, toggleTask, toggleImportant, deleteTask } = useData();
  const now = useNow();
  const today = todayStr(now);
  const nm = nowMin(now);

  const todays = events.filter((e) => e.date === today).sort(byStart);
  const todayTasks = tasks.filter((t) => t.date === today);
  const doneEvents = todays.filter((e) => e.done).length;
  const doneTasks = todayTasks.filter((t) => t.done).length;
  const overdue = tasks.filter((t) => !t.done && t.date < today).length;
  const upcomingEvents = events.filter((e) => e.date > today && e.date <= addDays(today, 7)).length;
  const upcomingTasks = tasks.filter((e) => e.date > today && e.date <= addDays(today, 7)).length;

  const current = todays.find((e) => !e.done && toMin(e.start) <= nm && nm < toMin(e.end));
  const next = todays.find((e) => !e.done && toMin(e.start) > nm);

  const total = todays.length + todayTasks.length;
  const pct = total ? Math.round(((doneEvents + doneTasks) / total) * 100) : 0;

  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  let focus;
  if (current) {
    focus = { label: "Happening now", value: current.title, sub: `Ends at ${current.end} · in ${durationLabel(toMin(current.end) - nm)}` };
  } else if (next) {
    focus = { label: "Up next", value: next.title, sub: `${next.start} · in ${durationLabel(toMin(next.start) - nm)}` };
  } else if (todays.length > 0) {
    focus = { label: "Schedule", value: "All clear", sub: "Nothing left on today's schedule." };
  } else {
    focus = { label: "Schedule", value: "No events today", sub: "Your day is free." };
  }

  return (
    <>
      <section className="glass panel">
        <h2 dir="auto">{greeting}, {user.name}</h2>
        <p className="muted">{formatDate(today)}</p>
      </section>

      {overdue > 0 && (
        <section className="glass banner">
          <p>You have {overdue} unfinished task{overdue > 1 ? "s" : ""} from earlier days.</p>
          <Link className="btn small" to="/tasks">Review</Link>
        </section>
      )}

      <section className="stats">
        <div className="glass stat stat-wide">
          <span className="muted">{focus.label}</span>
          <strong className="stat-value" dir="auto">{focus.value}</strong>
          <span className="muted">{focus.sub}</span>
        </div>
        <div className="glass stat">
          <span className="muted">Events today</span>
          <strong className="stat-value">{todays.length ? `${doneEvents} / ${todays.length}` : "None"}</strong>
          <span className="muted">{todays.length ? "completed" : "Nothing scheduled"}</span>
        </div>
        <div className="glass stat">
          <span className="muted">Tasks today</span>
          <strong className="stat-value">{todayTasks.length ? `${doneTasks} / ${todayTasks.length}` : "None"}</strong>
          <span className="muted">{todayTasks.length ? "completed" : "No tasks yet"}</span>
        </div>
        <div className="glass stat">
          <span className="muted">Next 7 days Events</span>
          <strong className="stat-value">{upcomingEvents || "None"}</strong>
          <span className="muted">{upcomingEvents ? `event${upcomingEvents > 1 ? "s" : ""} planned` : "Nothing planned"}</span>
        </div>
        <div className="glass stat">
          <span className="muted">Next 7 days Tasks</span>
          <strong className="stat-value">{upcomingTasks || "None"}</strong>
          <span className="muted">{upcomingTasks ? `event${upcomingTasks > 1 ? "s" : ""} planned` : "No task planned"}</span>
        </div>
      </section>

      {total > 0 && (
        <section className="glass panel">
          <div className="row-between">
            <strong>Today's progress</strong>
            <span className="muted">{pct}%</span>
          </div>
          <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </section>
      )}

      {total === 0 ? (
        <section className="glass panel empty-box">
          <h3>You have nothing planned for today</h3>
          <p className="muted">Add an event with a time, or a task for the day.</p>
          <div className="actions-row">
            <Link className="btn primary" to="/schedule">Add an event</Link>
            <Link className="btn" to="/tasks">Add a task</Link>
          </div>
        </section>
      ) : (
        <div className="two-col">
          <section className="stack">
            <h3 className="section-title">Today's schedule</h3>
            {todays.length === 0 ? (
              <div className="glass panel empty-box">
                <p className="muted">No events today.</p>
                <Link className="btn small" to="/schedule">Add an event</Link>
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
            <h3 className="section-title">Today's tasks</h3>
            {todayTasks.length === 0 ? (
              <div className="glass panel empty-box">
                <p className="muted">No tasks today.</p>
                <Link className="btn small" to="/tasks">Add a task</Link>
              </div>
            ) : (
              <ul className="task-list">
                {sortTasks(todayTasks).slice(0, 6).map((t) => (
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
            {todayTasks.length > 6 && <Link className="muted" to="/tasks">View all {todayTasks.length} tasks</Link>}
          </section>
        </div>
      )}
    </>
  );
}

export default Dashboard;
