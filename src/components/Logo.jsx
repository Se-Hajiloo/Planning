import { useTheme } from "../context/ThemeContext.jsx";

// The logo takes its colours from the active theme
function Logo({ className }) {
  const { logoSrc } = useTheme();
  return <img className={className} src={logoSrc} alt="" />;
}

export default Logo;
