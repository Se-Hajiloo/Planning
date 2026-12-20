import { useEffect, useRef } from "react";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { celebrate, recentlyCompleted } from "../lib/motion.js";
import { computeStreak } from "../lib/streak.js";
import { todayStr } from "../lib/time.js";

// Throws a party the moment you finish the very last thing planned for today
function CelebrationWatcher() {
  const { events, tasks } = useData();
  const { t } = useLang();
  const today = todayStr();
  const items = [...events.filter((e) => e.date === today), ...tasks.filter((x) => x.date === today)];
  const complete = items.length > 0 && items.every((i) => i.done);
  const streak = computeStreak(events, tasks, today).current;
  const wasComplete = useRef(null);

  useEffect(() => {
    // only when YOU completed it just now (not when data arrives from the server)
    if (wasComplete.current === false && complete && recentlyCompleted()) {
      celebrate({ title: t("celebrate.title"), sub: t("streak.current", { count: streak }) });
    }
    wasComplete.current = complete;
  }, [complete, streak, t]);

  return null;
}

export default CelebrationWatcher;
