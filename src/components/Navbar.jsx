import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { CalendarIcon, HomeIcon, LogoutIcon, MoonIcon, SettingsIcon, SunIcon, TasksIcon } from "./Icons.jsx";
import styles from "./Navbar.module.css";

const links = [
  ["/", "Dashboard", HomeIcon],
  ["/schedule", "Schedule", CalendarIcon],
  ["/tasks", "Tasks", TasksIcon],
  ["/settings", "Settings", SettingsIcon],
];

export function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className={styles.iconBtn}
      onClick={toggleTheme}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

function Navbar() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>
          <img className={styles.logo} src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" />
          <span className={styles.name}>Planning</span>
        </Link>
        <div className={styles.side}>
          <span className={styles.user} dir="auto">{user.name}</span>
          <ThemeButton />
          <button type="button" className={styles.iconBtn} onClick={logout} aria-label="Log out" title="Log out">
            <LogoutIcon />
          </button>
        </div>
      </header>

      <nav className={styles.nav} aria-label="Main">
        {links.map(([to, label, Icon]) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ""}`}
          >
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}

export default Navbar;
