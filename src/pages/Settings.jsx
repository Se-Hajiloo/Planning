import { useState } from "react";
import PushSettings from "../components/PushSettings.jsx";
import SavedSuggestions from "../components/SavedSuggestions.jsx";
import { useAlarms } from "../context/AlarmContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { unlockAudio } from "../lib/sound.js";
import { STYLES } from "../lib/themes.js";

function Row({ label, hint, children }) {
  return (
    <div className="setting">
      <div>
        <strong>{label}</strong>
        {hint && <p className="muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Switch({ checked, onChange, label }) {
  return (
    <input
      type="checkbox"
      role="switch"
      className="switch"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      aria-label={label}
    />
  );
}

// A tiny mock-up of the app in a given style and mode. It carries its own
// data-style / data-theme, so it picks up that theme's colours from the CSS.
function StylePreview({ styleId, mode }) {
  return (
    <div className="style-preview themed-bg" data-style={styleId} data-theme={mode} aria-hidden="true">
      <div className="sp-top glass">
        <i className="sp-dot" />
        <i className="sp-line sp-w40" />
      </div>
      <div className="sp-row">
        <div className="sp-item glass"><i className="sp-line sp-w70" /><i className="sp-pill" /></div>
        <div className="sp-item sp-done"><i className="sp-line sp-w50" /></div>
      </div>
      <i className="sp-btn" />
    </div>
  );
}

const BREAK_PRESETS = [5, 10, 15, 30];
const REMIND_OPTIONS = [0, 1, 2, 5, 10, 15, 30];

function Settings() {
  const { user, logout } = useAuth();
  const { settings, updateSettings, clearAll, syncStatus, syncNow } = useData();
  const { test } = useAlarms();
  const { theme, style, setTheme, setStyle } = useTheme();
  const { t, n, lang, setLang } = useLang();
  const supported = typeof Notification !== "undefined";
  const [perm, setPerm] = useState(supported ? Notification.permission : "unsupported");

  const enableNotifications = async () => {
    const result = await Notification.requestPermission();
    setPerm(result);
    updateSettings({ notifications: result === "granted" });
  };

  const setBreak = (value) =>
    updateSettings({ breakMinutes: Math.max(0, Math.min(120, parseInt(value, 10) || 0)) });

  const handleClear = () => {
    if (window.confirm(t("set.clearConfirm"))) clearAll();
  };

  return (
    <>
      <section className="glass panel">
        <h2>{t("set.appearance")}</h2>
        <p className="muted">{t("set.appearanceHint")}</p>
        <div className="style-options" role="radiogroup" aria-label={t("set.styleAria")}>
          {STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              role="radio"
              aria-checked={style === st.id}
              className={`style-option ${style === st.id ? "selected" : ""}`}
              onClick={() => setStyle(st.id)}
            >
              <StylePreview styleId={st.id} mode={theme} />
              <strong>{t(`style.${st.id}.name`)}</strong>
              <span className="muted">{t(`style.${st.id}.desc`)}</span>
            </button>
          ))}
        </div>
        <Row label={t("set.mode")} hint={t("set.modeHint")}>
          <div className="tabs mode-tabs" role="radiogroup" aria-label={t("set.modeAria")}>
            {["light", "dark"].map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={theme === m}
                className={`tab ${theme === m ? "active" : ""}`}
                onClick={() => setTheme(m)}
              >
                {t(`theme.${m}`)}
              </button>
            ))}
          </div>
        </Row>
        <Row label={t("set.language")} hint={t("set.languageHint")}>
          <div className="tabs mode-tabs" role="radiogroup" aria-label={t("set.language")}>
            {[
              ["en", "English"],
              ["fa", "فارسی"],
            ].map(([code, name]) => (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={lang === code}
                className={`tab ${lang === code ? "active" : ""}`}
                onClick={() => setLang(code)}
              >
                {name}
              </button>
            ))}
          </div>
        </Row>
      </section>

      <section className="glass panel">
        <h2>{t("set.breaks")}</h2>
        <Row label={t("set.autoBreaks")} hint={t("set.autoBreaksHint")}>
          <Switch checked={settings.autoBreaks} onChange={(v) => updateSettings({ autoBreaks: v })} label={t("set.autoBreaks")} />
        </Row>
        <Row label={t("set.breakLength")} hint={t("set.breakLengthHint")}>
          <div className="break-control">
            <div className="chips">
              {BREAK_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`chip ${settings.breakMinutes === m ? "active" : ""}`}
                  onClick={() => setBreak(m)}
                  disabled={!settings.autoBreaks}
                >
                  {n(m)}
                </button>
              ))}
            </div>
            <input
              className="input num"
              dir="ltr"
              type="number"
              min="0"
              max="120"
              step="5"
              value={settings.breakMinutes}
              onChange={(e) => setBreak(e.target.value)}
              disabled={!settings.autoBreaks}
              aria-label={t("set.breakAria")}
            />
          </div>
        </Row>
      </section>

      <section className="glass panel">
        <h2>{t("set.alarms")}</h2>
        <Row label={t("set.alarmStart")}>
          <Switch checked={settings.alarmStart} onChange={(v) => updateSettings({ alarmStart: v })} label={t("set.alarmStartAria")} />
        </Row>
        <Row label={t("set.alarmEnd")}>
          <Switch checked={settings.alarmEnd} onChange={(v) => updateSettings({ alarmEnd: v })} label={t("set.alarmEndAria")} />
        </Row>
        <Row label={t("set.remind")}>
          <select
            className="input select"
            value={settings.remindBefore}
            onChange={(e) => updateSettings({ remindBefore: Number(e.target.value) })}
            disabled={!settings.alarmStart}
            aria-label={t("set.remindAria")}
          >
            {REMIND_OPTIONS.map((m) => (
              <option key={m} value={m}>{m === 0 ? t("set.remindOff") : t("set.remindBefore", { n: m })}</option>
            ))}
          </select>
        </Row>
        <Row label={t("set.sound")}>
          <Switch checked={settings.sound} onChange={(v) => updateSettings({ sound: v })} label={t("set.soundAria")} />
        </Row>
        <Row label={t("set.notif")} hint={t("set.notifHint")}>
          {perm === "granted" ? (
            <Switch checked={settings.notifications} onChange={(v) => updateSettings({ notifications: v })} label={t("set.notif")} />
          ) : perm === "denied" ? (
            <span className="muted">{t("set.notifBlocked")}</span>
          ) : perm === "unsupported" ? (
            <span className="muted">{t("set.notifUnsupported")}</span>
          ) : (
            <button type="button" className="btn small" onClick={enableNotifications}>{t("set.notifEnable")}</button>
          )}
        </Row>
        <div className="actions-row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              unlockAudio();
              test();
            }}
          >
            {t("alarm.test")}
          </button>
        </div>
        <p className="muted small-note">{t("set.alarmNote")}</p>
      </section>

      <PushSettings />
      <SavedSuggestions />

      <section className="glass panel">
        <h2>{t("set.account")}</h2>
        <Row label={t("set.signedIn")}><strong dir="auto">{user.name}</strong></Row>
        <Row label={t("set.sync")} hint={t(`sync.${syncStatus}`)}>
          <button type="button" className="btn small" onClick={syncNow}>{t("set.syncNow")}</button>
        </Row>
        <div className="actions-row">
          <button type="button" className="btn" onClick={logout}>{t("set.logout")}</button>
          <button type="button" className="btn danger" onClick={handleClear}>{t("set.clear")}</button>
        </div>
        <p className="muted small-note">{t("set.localNote")}</p>
      </section>
    </>
  );
}

export default Settings;
