import { useEffect } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import { AlarmProvider } from "./context/AlarmContext.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { DataProvider } from "./context/DataContext.jsx";
import { LangProvider } from "./context/LangContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { unlockAudio } from "./lib/sound.js";
import Admin from "./pages/Admin.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Friends from "./pages/Friends.jsx";
import History from "./pages/History.jsx";
import Login from "./pages/Login.jsx";
import Profile from "./pages/Profile.jsx";
import Run from "./pages/Run.jsx";
import Schedule from "./pages/Schedule.jsx";
import Tasks from "./pages/Tasks.jsx";

// Everything behind the login. Each user gets their own data (key={user.key}).
function Protected() {
  const { user, token, logout } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <DataProvider key={user.key} username={user.key} token={token} onUnauthorized={logout}>
      <AlarmProvider>
        <Layout />
      </AlarmProvider>
    </DataProvider>
  );
}

function LoginRoute() {
  const { user } = useAuth();
  return user ? <Navigate to="/" replace /> : <Login />;
}

function App() {
  // Sound is only allowed after the first click or tap on the page
  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    return () => window.removeEventListener("pointerdown", unlockAudio);
  }, []);

  return (
    <LangProvider>
    <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<LoginRoute />} />
            <Route element={<Protected />}>
              <Route index element={<Dashboard />} />
              <Route path="schedule" element={<Schedule />} />
              <Route path="tasks" element={<Tasks />} />
              <Route path="run" element={<Run />} />
              <Route path="history" element={<History />} />
              <Route path="friends" element={<Friends />} />
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<Profile />} />
              <Route path="admin" element={<Admin />} />
              <Route path="admin/user/:id" element={<Admin />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
    </LangProvider>
  );
}

export default App;
