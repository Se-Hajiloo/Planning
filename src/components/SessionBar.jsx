import { Link, useLocation } from "react-router-dom";
import { useLang } from "../context/LangContext.jsx";
import { useRun } from "../context/RunContext.jsx";
import { useClock } from "../hooks/useClock.js";
import { clockText, phaseInfo, progress } from "../lib/run.js";
import { TimerIcon } from "./Icons.jsx";

// A thin bar on every page while a session is going on: what is happening, how much
// time is left, how far the session is. A tap opens the session page.
function SessionBar() {
  const { run } = useRun();
  const { t, n } = useLang();
  const { pathname } = useLocation();
  const now = useClock();
  if (!run || pathname === "/run") return null;

  const review = run.status === "review";
  const { pct } = progress(run, now);
  const info = phaseInfo(run, now);
  const ph = run.phase;
  const item = run.items[Math.min(ph.index, run.items.length - 1)];
  const label = review ? t("run.bar.review") : run.pausedAt ? t("run.paused") : t(`run.phase.${ph.type}`);

  return (
    <Link to="/run" className={`glass session-bar tone-${review || run.pausedAt ? "wait" : ph.type}`} aria-label={t("run.bar.open")}>
      <span className="sb-icon"><TimerIcon size={20} /></span>
      <span className="sb-text">
        <strong>{label}</strong>
        {!review && item && <span className="muted" dir="auto">{item.title}</span>}
      </span>
      {!review && ph.endsAt && <span className="sb-time" dir="ltr">{n(clockText(info.remaining))}</span>}
      <span className="sb-progress" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
    </Link>
  );
}

export default SessionBar;
