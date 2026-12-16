/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from "react";
import { clearSession, getSessionUser, loginUser, registerUser } from "../lib/auth.js";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getSessionUser);

  const login = async (username, password) => {
    const r = await loginUser(username, password);
    if (r.ok) setUser(r.user);
    return r;
  };

  const register = async (username, password) => {
    const r = await registerUser(username, password);
    if (r.ok) setUser(r.user);
    return r;
  };

  const logout = () => {
    clearSession();
    setUser(null);
  };

  return <AuthCtx.Provider value={{ user, login, register, logout }}>{children}</AuthCtx.Provider>;
}
