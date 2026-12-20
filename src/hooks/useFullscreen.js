import { useEffect, useState } from "react";

// Full screen for the whole page. `supported` is false where the browser has no
// such feature (for example iPhone Safari) - then the button is hidden.
export function useFullscreen() {
  const supported = typeof document !== "undefined" && !!document.fullscreenEnabled;
  const [active, setActive] = useState(() => typeof document !== "undefined" && !!document.fullscreenElement);

  useEffect(() => {
    const onChange = () => setActive(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = () => {
    try {
      const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      p?.catch?.(() => {});
    } catch {
      /* not allowed here */
    }
  };

  return { supported, active, toggle };
}
