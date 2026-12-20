import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { useFullscreen } from "../hooks/useFullscreen.js";
import { useScrolled } from "../hooks/useScrolled.js";
import { CalendarIcon, GlobeIcon, HomeIcon, LogoutIcon, MaximizeIcon, MinimizeIcon, MoonIcon, SettingsIcon, SunIcon, TasksIcon } from "./Icons.jsx";
import Logo from "./Logo.jsx";
import styles from "./Navbar.module.css";

const links = [
  ["/", "nav.dashboard", HomeIcon],
  ["/schedule", "nav.schedule", CalendarIcon],
  ["/tasks", "nav.tasks", TasksIcon],
  ["/settings", "nav.settings", SettingsIcon],
];

export function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLang();
  const dark = theme === "dark";
  const label = t(dark ? "theme.toLight" : "theme.toDark");
  return (
    <button type="button" className={styles.iconBtn} onClick={toggleTheme} aria-label={label} title={label}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

// Shows the language you would switch TO (English <-> فارسی)
export function LangButton() {
  const { t, toggleLang } = useLang();
  return (
    <button type="button" className={styles.langBtn} onClick={toggleLang} aria-label={t("lang.switch")} title={t("lang.switch")}>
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
    <button type="button" className={styles.iconBtn} onClick={toggle} aria-pressed={active} aria-label={label} title={label}>
      {active ? <MinimizeIcon /> : <MaximizeIcon />}
    </button>
  );
}

// A small dot: synced / syncing / offline
function SyncBadge() {
  const { syncStatus } = useData();
  const { t } = useLang();
  const label = t(`sync.${syncStatus}`);
  return <span className={`${styles.sync} ${styles[syncStatus]}`} role="status" title={label} aria-label={label} />;
}

function Navbar() {
  const { user, logout } = useAuth();
  const { t } = useLang();
  const scrolled = useScrolled();

  return (
    <>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>
          <Logo className={styles.logo} />
          <span className={styles.name}>{t("app.name")}</span>
        </Link>
        <div className={styles.side}>
          <span className={styles.user} dir="auto">{user.name}</span>
          <SyncBadge />
          <LangButton />
          <FullscreenButton />
          <ThemeButton />
          <button type="button" className={styles.iconBtn} onClick={logout} aria-label={t("nav.logout")} title={t("nav.logout")}>
            <LogoutIcon />
          </button>
        </div>
      </header>

      {/* phones: softly blurs whatever scrolls underneath the bottom bar */}
      <div className={styles.fade} aria-hidden="true" />
      <nav className={`${styles.nav} ${scrolled ? styles.scrolled : ""}`} aria-label={t("nav.main")}>
        {links.map(([to, key, Icon]) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ""}`}
          >
            <Icon />
            <span>{t(key)}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}

export default Navbar;
