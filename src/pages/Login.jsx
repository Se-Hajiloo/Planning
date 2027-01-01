import { useState } from "react";
import Logo from "../components/Logo.jsx";
import { FullscreenButton, LangButton, ThemeButton } from "../components/Navbar.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLang } from "../context/LangContext.jsx";

function Login() {
  const { login, register } = useAuth();
  const { t } = useLang();
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState(""); // a translation key
  const [detail, setDetail] = useState(""); // which request failed (only for server problems)
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setDetail("");
    if (isRegister && password !== confirm) {
      setError("err.passwordMismatch");
      return;
    }
    setBusy(true);
    const result = await (isRegister ? register(username, email, password) : login(username, password));
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      setDetail(result.detail || "");
    }
  };

  const switchMode = (m) => {
    setMode(m);
    setError("");
  };

  return (
    <div className="auth-wrap">
      <div className="auth-theme">
        <LangButton />
        <FullscreenButton />
        <ThemeButton />
      </div>
      <div className="glass auth-card">
        <Logo className="auth-logo" />
        <h1>{t("app.name")}</h1>
        <p className="muted">{t("auth.tagline")}</p>

        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!isRegister} className={`tab ${!isRegister ? "active" : ""}`} onClick={() => switchMode("login")}>
            {t("auth.login")}
          </button>
          <button type="button" role="tab" aria-selected={isRegister} className={`tab ${isRegister ? "active" : ""}`} onClick={() => switchMode("register")}>
            {t("auth.signup")}
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <label>
            <span>{t(isRegister ? "auth.username" : "auth.nameOrEmail")}</span>
            <input className="input" dir="auto" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </label>
          {isRegister && (
            <label>
              <span>{t("auth.email")}</span>
              <input className="input" dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} required />
            </label>
          )}
          <label>
            <span>{t("auth.password")}</span>
            <input className="input" dir="ltr" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isRegister ? "new-password" : "current-password"} required />
          </label>
          {isRegister && (
            <label>
              <span>{t("auth.repeat")}</span>
              <input className="input" dir="ltr" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
            </label>
          )}
          {error && <p className="form-error" role="alert">{t(error)}</p>}
          {error && detail && <p className="muted small-note" dir="ltr">{detail}</p>}
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? t("auth.wait") : isRegister ? t("auth.create") : t("auth.login")}
          </button>
        </form>

        <p className="muted small-note">{t("auth.localNote")}</p>
      </div>
    </div>
  );
}

export default Login;
