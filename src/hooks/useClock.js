import { useEffect, useState } from "react";
import { nowMs } from "../lib/clock.js";

// the session clock (ms), refreshed every second
export function useClock(ms = 1000) {
  const [now, setNow] = useState(() => nowMs());
  useEffect(() => {
    const id = setInterval(() => setNow(nowMs()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
