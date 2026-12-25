/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, ApiError } from "../lib/api.js";

const TOKEN_KEY = "planning-token";
const USER_KEY = "planning-user";
// error codes the server sends; each has a translation "err.<code>"
const KNOWN_ERRORS = new Set([
  "network", "wrongLogin", "usernameTaken", "usernameShort", "usernameLong",
  "usernameSpaces", "passwordShort", "tooMany", "noServer", "notConfigured",
]);

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

function readSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const user = JSON.parse(localStorage.getItem(USER_KEY) || "null");
    return token && user?.key ? { token, user } : null;
  } catch {
    return null;
  }
}

function saveSession({ token, user }) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* ignore */
  }
}

function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
}

// The login is kept on this device, so the app also opens when you are offline.
export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const token = session?.token;

  // make sure the saved login is still valid (being offline is fine)
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api("/api/me", { token }).catch((e) => {
      if (!cancelled && e.status === 401) {
        clearSession();
        setSession(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const enter = async (path, username, password) => {
    try {
      const res = await api(path, { method: "POST", body: { username, password } });
      const next = { token: res.token, user: res.user };
      saveSession(next);
      setSession(next);
      return { ok: true };
    } catch (e) {
      const code = e instanceof ApiError && KNOWN_ERRORS.has(e.code) ? e.code : "server";
      // for problems that are not about the password: say which request failed and how it was answered
      const detail = ["noServer", "server", "network"].includes(code) && e.request ? `${e.request} → ${e.status || "no answer"}` : "";
      return { ok: false, error: `err.${code}`, detail };
    }
  };

  const logout = useCallback(() => {
    if (token) api("/api/logout", { method: "POST", token }).catch(() => {});
    clearSession();
    setSession(null);
  }, [token]);

  const value = {
    user: session?.user ?? null,
    token,
    login: (u, p) => enter("/api/login", u, p),
    register: (u, p) => enter("/api/register", u, p),
    logout,
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
