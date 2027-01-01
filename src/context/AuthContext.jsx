/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, errorKey } from "../lib/api.js";

const TOKEN_KEY = "planning-token";
const USER_KEY = "planning-user";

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

  // name, role or picture changed (the key of a user never does)
  const updateUser = useCallback((patch) => {
    setSession((s) => {
      if (!s || Object.keys(patch).every((k) => s.user[k] === patch[k])) return s;
      const next = { ...s, user: { ...s.user, ...patch, key: s.user.key } };
      saveSession(next);
      return next;
    });
  }, []);

  // make sure the saved login is still valid (being offline is fine)
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api("/api/me", { token })
      .then(({ user }) => !cancelled && updateUser(user)) // the role or picture may have changed
      .catch((e) => {
        if (!cancelled && e.status === 401) {
          clearSession();
          setSession(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, updateUser]);

  const enter = async (path, body) => {
    try {
      const res = await api(path, { method: "POST", body });
      const next = { token: res.token, user: res.user };
      saveSession(next);
      setSession(next);
      return { ok: true };
    } catch (e) {
      const error = errorKey(e);
      // for problems that are not about the password: say which request failed and how it was answered
      const detail = ["err.noServer", "err.server", "err.network"].includes(error) && e.request ? `${e.request} → ${e.status || "no answer"}` : "";
      return { ok: false, error, detail };
    }
  };

  const logout = useCallback(() => {
    if (token) api("/api/logout", { method: "POST", token }).catch(() => {});
    clearSession();
    setSession(null);
  }, [token]);

  // a request in your name; if the login is no longer valid you are logged out
  const request = useCallback(
    async (path, options) => {
      try {
        return await api(path, { ...options, token });
      } catch (e) {
        if (e.status === 401) logout();
        throw e;
      }
    },
    [token, logout],
  );

  const value = {
    user: session?.user ?? null,
    token,
    login: (username, password) => enter("/api/login", { username, password }),
    register: (username, email, password) => enter("/api/register", { username, email, password }),
    request,
    updateUser,
    logout,
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
