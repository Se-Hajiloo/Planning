<<<<<<< HEAD
import { useEffect } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import { AlarmProvider } from "./context/AlarmContext.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { DataProvider } from "./context/DataContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { unlockAudio } from "./lib/sound.js";
import Dashboard from "./pages/Dashboard.jsx";
import Login from "./pages/Login.jsx";
import Schedule from "./pages/Schedule.jsx";
import Settings from "./pages/Settings.jsx";
import Tasks from "./pages/Tasks.jsx";

// Everything behind the login. Each user gets their own data (key={user.key}).
function Protected() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <DataProvider key={user.key} username={user.key}>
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
    <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<LoginRoute />} />
            <Route element={<Protected />}>
              <Route index element={<Dashboard />} />
              <Route path="schedule" element={<Schedule />} />
              <Route path="tasks" element={<Tasks />} />
              <Route path="settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
=======
import { useEffect, useState } from "react";
import Form from "./components/Form";
import Header from "./components/Header";
import Plans from "./components/Plans";

const STORAGE_KEY = "planning-data";
const THEME_KEY = "planning-theme";

function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* ignore */
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function loadPlans() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function App() {
  // Lazy initial state: read from localStorage once, on first render
  const [data, setData] = useState(loadPlans);

  const [theme, setTheme] = useState(loadTheme);

  // Apply the theme to <html> and remember it
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggleTheme = () =>
    setTheme((t) => (t === "dark" ? "light" : "dark"));

  // Save to localStorage every time the list changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* storage full or blocked - ignore */
    }
  }, [data]);

  const addPlan = (plan) => {
    setData((prev) => [...prev, { ...plan, id: crypto.randomUUID(), done: false }]);
  };

  const toggleDone = (id) => {
    setData((prev) =>
      prev.map((p) => (p.id === id ? { ...p, done: !p.done } : p))
    );
  };

  const deletePlan = (id) => {
    setData((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <>
      <Header
        total={data.length}
        doneCount={data.filter((p) => p.done).length}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <Form onAdd={addPlan} />
      <Plans data={data} onToggle={toggleDone} onDelete={deletePlan} />
    </>
>>>>>>> origin/main
  );
}

export default App;
