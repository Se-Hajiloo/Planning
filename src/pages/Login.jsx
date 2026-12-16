import { useState } from "react";
import { ThemeButton } from "../components/Navbar.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (isRegister && password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    const result = await (isRegister ? register : login)(username, password);
    setBusy(false);
    if (!result.ok) setError(result.error);
  };

  const switchMode = (m) => {
    setMode(m);
    setError("");
  };

  return (
    <div className="auth-wrap">
      <div className="auth-theme"><ThemeButton /></div>
      <div className="glass auth-card">
        <img className="auth-logo" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" />
        <h1>Planning</h1>
        <p className="muted">Plan your day, events and tasks.</p>

        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!isRegister} className={`tab ${!isRegister ? "active" : ""}`} onClick={() => switchMode("login")}>
            Log in
          </button>
          <button type="button" role="tab" aria-selected={isRegister} className={`tab ${isRegister ? "active" : ""}`} onClick={() => switchMode("register")}>
            Sign up
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <label>
            <span>Username</span>
            <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </label>
          <label>
            <span>Password</span>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isRegister ? "new-password" : "current-password"} required />
          </label>
          {isRegister && (
            <label>
              <span>Repeat password</span>
              <input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
            </label>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? "Please wait…" : isRegister ? "Create account" : "Log in"}
          </button>
        </form>

        <p className="muted small-note">
          Accounts and plans are stored in this browser only, on this device.
        </p>
      </div>
    </div>
  );
}

export default Login;
