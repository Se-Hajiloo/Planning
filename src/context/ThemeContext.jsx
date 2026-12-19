/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from "react";
import { DEFAULT_LOGO_COLORS, logoUrl } from "../lib/logo.js";
import { STYLES, STYLE_KEY, THEME_KEY } from "../lib/themes.js";

const ThemeCtx = createContext(null);
export const useTheme = () => useContext(ThemeCtx);

function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* ignore */
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function loadStyle() {
  try {
    const saved = localStorage.getItem(STYLE_KEY);
    if (STYLES.some((s) => s.id === saved)) return saved;
  } catch {
    /* ignore */
  }
  return "glass";
}

function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

// Reads the logo colours and page colour from the CSS of the active theme
function readThemeColors() {
  const css = getComputedStyle(document.documentElement);
  const logo = [1, 2, 3].map(
    (n, i) => css.getPropertyValue(`--logo-${n}`).trim() || DEFAULT_LOGO_COLORS[i],
  );
  return { logo, page: css.getPropertyValue("--page-color").trim() };
}

// Sets the attributes the CSS themes are keyed on, then recolours the tab icon
// and the browser bar. Returns the logo (as an image URL) in the theme's colours.
function applyTheme(theme, style) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.style = style;
  save(THEME_KEY, theme);
  save(STYLE_KEY, style);

  const { logo, page } = readThemeColors();
  const url = logoUrl(logo);

  const icon = document.querySelector('link[rel="icon"]');
  if (icon) {
    icon.type = "image/svg+xml";
    icon.href = url;
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && page) meta.content = page;
  return url;
}

export function ThemeProvider({ children }) {
  const [state, setState] = useState(() => {
    const theme = loadTheme(); // "light" | "dark"
    const style = loadStyle(); // "glass" | "minimal"
    return { theme, style, logoSrc: applyTheme(theme, style) };
  });

  const update = (patch) => {
    const next = { theme: state.theme, style: state.style, ...patch };
    setState({ ...next, logoSrc: applyTheme(next.theme, next.style) });
  };

  const value = {
    theme: state.theme,
    style: state.style,
    logoSrc: state.logoSrc,
    setTheme: (theme) => update({ theme }),
    setStyle: (style) => update({ style }),
    toggleTheme: () => update({ theme: state.theme === "dark" ? "light" : "dark" }),
  };

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}
