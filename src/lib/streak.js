// Streak = how many days in a row you finished EVERYTHING planned for that day.
// Only days that have at least one event or task count; empty days are skipped
// (they neither add to nor break the streak). Today only counts once it is
// complete, and an unfinished today never breaks the streak (the day isn't over).
export function computeStreak(events, tasks, today) {
  const days = new Map(); // date -> { total, done }
  for (const item of [...events, ...tasks]) {
    if (item.date > today) continue;
    const d = days.get(item.date) || { total: 0, done: 0 };
    d.total += 1;
    if (item.done) d.done += 1;
    days.set(item.date, d);
  }

  let run = 0;
  let best = 0;
  for (const date of [...days.keys()].sort()) {
    const d = days.get(date);
    if (d.done === d.total) {
      run += 1;
      best = Math.max(best, run);
    } else if (date !== today) {
      run = 0;
    }
  }

  const todayStats = days.get(today);
  return {
    current: run,
    best,
    todayHasItems: !!todayStats,
    todayComplete: !!todayStats && todayStats.done === todayStats.total,
  };
}
