import { useLayoutEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useData } from "../context/DataContext.jsx";
import { useSocial } from "../context/SocialContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { useFullscreen } from "../hooks/useFullscreen.js";
import { useScrolled } from "../hooks/useScrolled.js";
import Avatar from "./Avatar.jsx";
import {
  BellIcon,
  CalendarIcon,
  GlobeIcon,
  HistoryIcon,
  HomeIcon,
  TimerIcon,
  LogoutIcon,
  MaximizeIcon,
  MinimizeIcon,
  MoonIcon,
  SunIcon,
  TasksIcon,
  UsersIcon,
} from "./Icons.jsx";
import Logo from "./Logo.jsx";
import styles from "./Navbar.module.css";

const screenWidth = screen.width >= 500;

const links = [
  ["/", "nav.dashboard", HomeIcon],
  ["/schedule", "nav.schedule", CalendarIcon],
  ["/tasks", "nav.tasks", TasksIcon],
  ["/run", "nav.run", TimerIcon],
  ["/history", "nav.history", HistoryIcon],
  ["/friends", "nav.friends", UsersIcon],
];

export function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLang();
  const dark = theme === "dark";
  const label = t(dark ? "theme.toLight" : "theme.toDark");
  return (
    <button
      type="button"
      className={styles.iconBtn}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

// Shows the language you would switch TO (English <-> فارسی)
export function LangButton() {
  const { t, toggleLang } = useLang();
  return (
    <button
      type="button"
      className={styles.langBtn}
      onClick={toggleLang}
      aria-label={t("lang.switch")}
      title={t("lang.switch")}
    >
      <GlobeIcon size={18} />
      <span className={styles.langFull}>{t("lang.other")}</span>
      <span className={styles.langShort}>{t("lang.otherShort")}</span>
    </button>
  );
}

// Full screen for the whole site (hidden where the browser can't do it)
export function FullscreenButton() {
  const { t } = useLang();
  const { supported, active, toggle } = useFullscreen();
  if (!supported) return null;
  const label = t(active ? "fs.exit" : "fs.enter");
  return (
    <button
      type="button"
      className={styles.iconBtn}
      onClick={toggle}
      aria-pressed={active}
      aria-label={label}
      title={label}
    >
      {active ? <MinimizeIcon /> : <MaximizeIcon />}
    </button>
  );
}

// Opens the notifications; the number says how many are unread
function NotesButton() {
  const { unread, openNotes } = useSocial();
  const { t, n } = useLang();
  const label = unread ? t("notes.button", { count: unread }) : t("notes.title");
  return (
    <button type="button" className={`${styles.iconBtn} ${styles.notes}`} onClick={openNotes} aria-label={label} title={label}>
      <BellIcon />
      {unread > 0 && <span className={styles.unread} aria-hidden="true">{n(unread > 99 ? "99+" : unread)}</span>}
    </button>
  );
}

// A small dot: synced / syncing / offline
function SyncBadge() {
  const { syncStatus } = useData();
  const { t } = useLang();
  const label = t(`sync.${syncStatus}`);
  return (
    <span
      className={`${styles.sync} ${styles[syncStatus]}`}
      role="status"
      title={label}
      aria-label={label}
    />
  );
}

function Navbar() {
  const { user, logout } = useAuth();
  const { t, lang } = useLang();
  const scrolled = useScrolled();
  const { pathname } = useLocation();
  const navRef = useRef(null);

  // the highlight slides from tab to tab: measure the active tab and move the indicator
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const place = () => {
      const el = nav.querySelector('[aria-current="page"]');
      nav.style.setProperty("--ind-w", el ? `${el.offsetWidth}px` : "0px");
      nav.style.setProperty("--ind-h", el ? `${el.offsetHeight}px` : "0px");
      nav.style.setProperty("--ind-x", el ? `${el.offsetLeft}px` : "0px");
      nav.style.setProperty("--ind-y", el ? `${el.offsetTop}px` : "0px");
    };
    place();
    const ready = requestAnimationFrame(() =>
      nav.setAttribute("data-ready", "1"),
    );
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    ro?.observe(nav);
    return () => {
      cancelAnimationFrame(ready);
      ro?.disconnect();
    };
  }, [pathname, lang]);

  return (
    <>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>
          <Logo className={styles.logo} />
          <span className={styles.name}>{t("app.name")}</span>
        </Link>
        <div className={styles.side}>
          <Link to="/profile" className={styles.profile} aria-label={t("nav.profile")} title={t("nav.profile")}>
            <Avatar user={user} size={36} />
            <span className={styles.user} dir="auto">
              {user.name}
            </span>
          </Link>
          <SyncBadge />
          <LangButton />
          <FullscreenButton />
          <NotesButton />
          <span className={styles.wideOnly}><ThemeButton /></span>
          <button
            type="button"
            className={`${styles.iconBtn} ${styles.wideOnly}`}
            onClick={logout}
            aria-label={t("nav.logout")}
            title={t("nav.logout")}
          >
            <LogoutIcon />
          </button>
        </div>
      </header>

      {/* phones: softly blurs whatever scrolls underneath the bottom bar */}
      <div className={styles.fade} aria-hidden="true" />
      <nav
        ref={navRef}
        className={`${styles.nav} ${scrolled ? styles.scrolled : ""}`}
        aria-label={t("nav.main")}
      >
        <span className={styles.indicator} aria-hidden="true" />
        {links.map(
          ([to, key, Icon]) =>
            (to !== "/run" ||
            screenWidth )&& (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `${styles.link} ${isActive ? styles.active : ""}`
                }
              >
                <Icon />
                <span>{t(key)}</span>
              </NavLink>
            ),
        )}
      </nav>
    </>
  );
}

export default Navbar;
