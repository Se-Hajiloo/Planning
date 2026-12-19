import { useState } from "react";
import { useAlarms } from "../context/AlarmContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { useData } from "../context/DataContext.jsx";
import { STYLES } from "../lib/themes.js";
import { unlockAudio } from "../lib/sound.js";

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
  const { settings, updateSettings, clearAll } = useData();
  const { test } = useAlarms();
  const { theme, style, setTheme, setStyle } = useTheme();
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
    if (window.confirm("Delete all your events and tasks? This cannot be undone.")) clearAll();
  };

  return (
    <>
      <section className="glass panel">
        <h2>Appearance</h2>
        <p className="muted">Choose a look. Colours, icons and the logo follow it automatically.</p>
        <div className="style-options" role="radiogroup" aria-label="Theme style">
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
              <strong>{st.name}</strong>
              <span className="muted">{st.description}</span>
            </button>
          ))}
        </div>
        <Row label="Mode" hint="Each style comes in a light and a dark version.">
          <div className="tabs mode-tabs" role="radiogroup" aria-label="Light or dark mode">
            {["light", "dark"].map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={theme === m}
                className={`tab ${theme === m ? "active" : ""}`}
                onClick={() => setTheme(m)}
              >
                {m === "light" ? "Light" : "Dark"}
              </button>
            ))}
          </div>
        </Row>
      </section>

      <section className="glass panel">
        <h2>Breaks</h2>
        <Row
          label="Automatic breaks"
          hint="When you add an event too close to another one, it is moved later so there is a break between them."
        >
          <Switch checked={settings.autoBreaks} onChange={(v) => updateSettings({ autoBreaks: v })} label="Automatic breaks" />
        </Row>
        <Row label="Break length" hint="Minutes between two events.">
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
                  {m}
                </button>
              ))}
            </div>
            <input
              className="input num"
              type="number"
              min="0"
              max="120"
              step="5"
              value={settings.breakMinutes}
              onChange={(e) => setBreak(e.target.value)}
              disabled={!settings.autoBreaks}
              aria-label="Break length in minutes"
            />
          </div>
        </Row>
      </section>

      <section className="glass panel">
        <h2>Alarms</h2>
        <Row label="When an event starts">
          <Switch checked={settings.alarmStart} onChange={(v) => updateSettings({ alarmStart: v })} label="Alarm at start" />
        </Row>
        <Row label="When an event ends">
          <Switch checked={settings.alarmEnd} onChange={(v) => updateSettings({ alarmEnd: v })} label="Alarm at end" />
        </Row>
        <Row label="Remind me before it starts">
          <select
            className="input select"
            value={settings.remindBefore}
            onChange={(e) => updateSettings({ remindBefore: Number(e.target.value) })}
            disabled={!settings.alarmStart}
            aria-label="Reminder before start"
          >
            {REMIND_OPTIONS.map((m) => (
              <option key={m} value={m}>{m === 0 ? "Off" : `${m} min before`}</option>
            ))}
          </select>
        </Row>
        <Row label="Sound">
          <Switch checked={settings.sound} onChange={(v) => updateSettings({ sound: v })} label="Alarm sound" />
        </Row>
        <Row
          label="Browser notifications"
          hint="Shows a system notification, even if you are in another tab."
        >
          {perm === "granted" ? (
            <Switch checked={settings.notifications} onChange={(v) => updateSettings({ notifications: v })} label="Browser notifications" />
          ) : perm === "denied" ? (
            <span className="muted">Blocked in browser settings</span>
          ) : perm === "unsupported" ? (
            <span className="muted">Not supported here</span>
          ) : (
            <button type="button" className="btn small" onClick={enableNotifications}>Enable</button>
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
            Test alarm
          </button>
        </div>
        <p className="muted small-note">
          Alarms only ring while Planning is open in a browser tab.
        </p>
      </section>

      <section className="glass panel">
        <h2>Account</h2>
        <Row label="Signed in as"><strong dir="auto">{user.name}</strong></Row>
        <div className="actions-row">
          <button type="button" className="btn" onClick={logout}>Log out</button>
          <button type="button" className="btn danger" onClick={handleClear}>Delete all my events and tasks</button>
        </div>
        <p className="muted small-note">Your data is saved in this browser only.</p>
      </section>
    </>
  );
}

export default Settings;
