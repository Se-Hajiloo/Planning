import { useEffect, useRef, useState } from "react";
import { useLang } from "../context/LangContext.jsx";
import { prefersReducedMotion } from "../lib/motion.js";

// A number that counts up (or down) to its value
function CountUp({ value, duration = 900 }) {
  const { n } = useLang();
  const [shown, setShown] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    const from = current.current;
    let raf;
    if (prefersReducedMotion() || from === value) {
      raf = requestAnimationFrame(() => {
        current.current = value;
        setShown(value);
      });
      return () => cancelAnimationFrame(raf);
    }
    const start = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - start) / duration);
      const v = Math.round(from + (value - from) * (1 - Math.pow(1 - k, 3)));
      current.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <>{n(shown)}</>;
}

export default CountUp;
