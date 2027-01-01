import { useState } from "react";
import { Link } from "react-router-dom";
import { PlayIcon, SkipIcon } from "../components/Icons.jsx";
import StartSessionModal from "../components/StartSessionModal.jsx";
import TimerRing from "../components/TimerRing.jsx";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { useRun } from "../context/RunContext.jsx";
import { useClock } from "../hooks/useClock.js";
import { byStart } from "../lib/schedule.js";
import { breakList, clockText, dayProgress, phaseInfo, runSummary } from "../lib/run.js";
import { hhmm, todayStr } from "../lib/time.js";
import ConfirmModal from "../components/ConfirmModal.jsx";
import DayReviewModal from "../components/DayReviewModal.jsx";
import PauseSvg from "../components/PauseSvg.jsx";
import RunItems from "../components/RunItems.jsx";
import RunStats from "../components/RunStats.jsx";

function Run() {
  const { t, n, dur } = useLang();
  const { events } = useData();
  const { run, act } = useRun();
  const now = useClock();
  const [picking, setPicking] = useState(false);
  const [reviewing, setReviewing] = useState(false); // the day, before it is completed
  const [stopping, setStopping] = useState(false);

  const today = todayStr();
  const todays = events.filter((e) => e.date === today).sort(byStart);
  const day = dayProgress(todays, run, now);

  const bar = (
    <section className="glass panel">
      <div className="row-between">
        <strong>{t("run.title")}</strong>
        <span className="muted" dir="ltr">
          {n(day.pct)}%
        </span>
      </div>
      <div
        className="progress"
        role="progressbar"
        aria-valuenow={day.pct}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label={t("run.dayLabel")}
      >
        <div className="progress-fill" style={{ width: `${day.pct}%` }} />
      </div>
      <p className="muted run-daytext">
        {t("run.dayProgress", {
          done: dur(Math.round(day.doneSec / 60)),
          total: dur(Math.round(day.totalSec / 60)),
        })}
      </p>
    </section>
  );

  /* ---- nothing is going on ---- */
  if (!run) {
    return (
      <>
        {bar}
        <section className="glass panel empty-box">
          {todays.length === 0 ? (
            <>
              <p className="muted">{t("run.noEvents")}</p>
              <Link className="btn primary" to="/schedule">
                {t("nav.schedule")}
              </Link>
            </>
          ) : (
            <>
              <h3>{t("run.readyTitle")}</h3>
              <p className="muted">
                {t("run.readyHint", { count: todays.length })}
              </p>
              <div className="actions-row">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => setPicking(true)}
                >
                  <PlayIcon size={16} /> {t("run.startSession")}
                </button>
                <Link className="btn" to="/history">
                  {t("nav.history")}
                </Link>
              </div>
            </>
          )}
        </section>
        {picking && (
          <StartSessionModal
            events={todays}
            onClose={() => setPicking(false)}
          />
        )}
      </>
    );
  }

  /* ---- finished: review ---- */
  if (run.status === "review") {
    const sum = runSummary(run);
    return (
      <>
        {bar}
        <section className="glass panel run-review">
          <h2>
            {t("run.review")} <span className={`badge badge-${sum.outcome}`}>{t(`run.outcome.${sum.outcome}`)}</span>
          </h2>
          <p className="muted">{t("run.reviewHint")}</p>
          <RunStats summary={sum} breaks={(run.breaks || []).length} />
          <RunItems run={run} />
          {(run.breaks || []).length > 0 && (
            <div className="run-break-review">
              <strong>{t("run.breakDetails")}</strong>
              <ul>
                {breakList(run).map((b) => (
                  <li key={b.startedAt}>
                    <span dir="ltr">{n(hhmm(b.startedAt))} – {n(hhmm(b.endedAt))}</span> · {dur(Math.round(b.sec / 60))}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="actions-row">
            <button
              type="button"
              className="btn primary"
              onClick={() => setReviewing(true)}
            >
              {t("run.complete")}
            </button>
          </div>
        </section>
        {reviewing && (
          <DayReviewModal
            date={run.date}
            onConfirm={act.complete}
            onClose={() => setReviewing(false)}
          />
        )}
      </>
    );
  }

  /* ---- a session is going on ---- */
  const ph = run.phase;
  const item = run.items[Math.min(ph.index, run.items.length - 1)];
  const info = phaseInfo(run, now);
  const tone =
    ph.type === "break" ? "break" : ph.type === "wait" ? "wait" : "event";
  const afterSkip = run.items[ph.index - 1]?.status === "skipped";
  const isLast = ph.index >= run.items.length - 1;
  const endClock = ph.endsAt ? hhmm(ph.endsAt) : null;

  return (
    <>
      {bar}
      <section className={`glass panel run-hero tone-${tone}`}>
        <div className="run-hero-text">
          <span className="run-phase">
            {t(
              ph.type === "wait" && afterSkip
                ? "run.phase.next"
                : `run.phase.${ph.type}`,
            )}
          </span>
          <h2 dir="auto">{item?.title}</h2>
          <p className="muted" dir="ltr">
            {t("run.planned", { from: n(item.start), to: n(item.end) })}
          </p>
          {ph.type === "event" && (
            <p className="muted">{t("run.endsAt", { time: n(endClock) })}</p>
          )}
          {ph.type === "break" && (
            <p className="muted">{t("run.next", { title: item.title })}</p>
          )}
          {ph.type === "ready" && (
            <p className="muted">
              {t("run.duration", {
                dur: dur(Math.round(item.durationSec / 60)),
              })}
            </p>
          )}
        </div>

        {run.pausedAt ? (
          <TimerRing fraction={0} tone="wait">
            <strong className="tr-time">
              <PauseSvg />
            </strong>
            <span className="muted">{t("run.paused")}</span>
            {ph.endsAt && (
              <span className="muted tr-elapsed" dir="ltr">
                {n(clockText(info.remaining))}
              </span>
            )}
          </TimerRing>
        ) : ph.endsAt ? (
          <TimerRing
            fraction={info.total ? info.remaining / info.total : 0}
            tone={tone}
          >
            <strong className="tr-time" dir="ltr" aria-live="off">
              {n(clockText(info.remaining))}
            </strong>
            <span className="muted">{t("run.left")}</span>
            <span className="muted tr-elapsed" dir="ltr">
              {t("run.elapsed", { time: n(clockText(info.elapsed)) })}
            </span>
          </TimerRing>
        ) : (
          <TimerRing fraction={0} tone={tone}>
            <strong className="tr-time">
              {ph.type === "ready" ? n(clockText(item.durationSec)) : "!"}
            </strong>
            {ph.type === "wait" && (
              <span className="muted" dir="ltr">
                {t("run.waited", { time: n(clockText(info.elapsed)) })}
              </span>
            )}
          </TimerRing>
        )}

        <div className="run-controls">
          {run.pausedAt ? (
            <button type="button" className="btn primary" onClick={act.resume}>
              {t("run.resume")}
            </button>
          ) : (
            run.status === "active" &&
            ph.type !== "ready" && (
              <button type="button" className="btn" onClick={act.pause}>
                {t("run.pause")}
              </button>
            )
          )}
          {ph.type === "ready" && (
            <button type="button" className="btn primary" onClick={act.start}>
              <PlayIcon size={16} /> {t("run.start")}
            </button>
          )}
          {ph.type === "event" && (
            <button
              type="button"
              className="btn"
              onClick={act.skipEvent}
              disabled={!!run.pausedAt}
            >
              <SkipIcon size={16} /> {t("run.skipEvent")}
            </button>
          )}
          {ph.type === "break" && (
            <>
              <button
                type="button"
                className="btn"
                onClick={act.restMore}
                disabled={!!run.pausedAt}
              >
                {t("run.restMore")}
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={act.skipBreak}
                disabled={!!run.pausedAt}
              >
                <SkipIcon size={16} /> {t("run.skipBreak")}
              </button>
            </>
          )}
          {ph.type === "wait" && (
            <>
              <button
                type="button"
                className="btn primary"
                onClick={act.startNext}
                disabled={!!run.pausedAt}
              >
                <PlayIcon size={16} />{" "}
                {t("run.startNext", { title: item.title })}
              </button>
              <button
                type="button"
                className="btn"
                onClick={act.restMore}
                disabled={!!run.pausedAt}
              >
                {t("run.restMore")}
              </button>
            </>
          )}
          <button
            type="button"
            className="btn danger "
            onClick={() => setStopping(true)}
          >
            {t("run.endSession")}
          </button>
        </div>
        {ph.type === "event" && isLast && (
          <p className="muted run-last">{t("run.last")}</p>
        )}
      </section>

      <section className="stack">
        <h3 className="section-title">{t("run.plan")}</h3>
        <RunItems run={run} showBreaks />
      </section>
      {stopping && (
        <ConfirmModal
          title={t("run.endSession")}
          text={t("run.confirmEnd")}
          confirmLabel={t("run.endSession")}
          onConfirm={act.end}
          onClose={() => setStopping(false)}
        />
      )}
    </>
  );
}

export default Run;
