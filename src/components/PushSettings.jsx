import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { disablePush, enablePush, pushStatus, sendTestPush } from "../lib/push.js";

const isIos = () => typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);

// Settings: alarms that also arrive when Planning is closed or you are in another app
function PushSettings() {
  const { token } = useAuth();
  const { t, lang } = useLang();
  const [status, setStatus] = useState("loading"); // loading | off | on | blocked | unsupported | notConfigured
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    pushStatus().then((s) => !cancelled && setStatus(s));
    return () => {
      cancelled = true;
    };
  }, []);

  const run = async (job) => {
    setBusy(true);
    setMessage("");
    try {
      await job();
    } catch (e) {
      if (e.code === "denied") setStatus("blocked");
      else if (e.code === "pushNotConfigured") setStatus("notConfigured");
      else setMessage(t("push.failed"));
    }
    setBusy(false);
  };

  const enable = () => run(async () => {
    await enablePush(token, lang);
    setStatus("on");
  });
  const disable = () => run(async () => {
    await disablePush(token);
    setStatus("off");
  });
  const test = () => run(async () => {
    const r = await sendTestPush(token);
    setMessage(t(r.sent > 0 ? "push.testSent" : "push.testNone"));
  });

  return (
    <section className="glass panel">
      <h2>{t("push.title")}</h2>
      <p className="muted">{t("push.hint")}</p>
      <div className="setting">
        <div>
          <strong>{t(status === "on" ? "push.on" : "push.off")}</strong>
          {["unsupported", "blocked", "notConfigured"].includes(status) && <p className="muted">{t(`push.${status}`)}</p>}
        </div>
        {status === "off" && <button type="button" className="btn small primary" onClick={enable} disabled={busy}>{t("push.enable")}</button>}
        {status === "on" && (
          <div className="actions-row" style={{ marginTop: 0 }}>
            <button type="button" className="btn small" onClick={test} disabled={busy}>{t("push.test")}</button>
            <button type="button" className="btn small" onClick={disable} disabled={busy}>{t("push.disable")}</button>
          </div>
        )}
      </div>
      {isIos() && <p className="muted small-note">{t("push.ios")}</p>}
      {message && <p className="muted small-note" role="status">{message}</p>}
    </section>
  );
}

export default PushSettings;
