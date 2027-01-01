import { useLang } from "../context/LangContext.jsx";

// The numbers of a session (see runSummary in lib/run.js)
function RunStats({ summary, breaks }) {
  const { t, n, dur } = useLang();
  const time = (sec) => dur(Math.round(sec / 60));
  const stats = [
    [time(summary.totalSec), t("run.totalLabel")],
    [time(summary.activeSec), t("run.activeLabel")],
    [time(summary.breakSec), t("run.breakTotal", { count: breaks })],
    ...(summary.pausedSec ? [[time(summary.pausedSec), t("run.pausedLabel")]] : []),
    [n(summary.done), t("run.status.done")],
    [n(summary.skipped), t("run.status.skipped")],
  ];
  return (
    <div className="run-stats">
      {stats.map(([value, label]) => (
        <div key={label}>
          <strong>{value}</strong>
          <span className="muted">{label}</span>
        </div>
      ))}
    </div>
  );
}

export default RunStats;
