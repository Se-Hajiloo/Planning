// The time used by sessions. It is the real time, unless a test (or you, in the
// browser console: __planningClock(60000) jumps one minute ahead) moves it.
let offset = 0;
export const nowMs = () => Date.now() + offset;
export const setClockOffset = (ms) => {
  offset = ms;
};
if (typeof window !== "undefined") window.__planningClock = setClockOffset;
