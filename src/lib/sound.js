let ctx = null;
let timer = null;

// Browsers only allow sound after a click/tap, so this is called from one.
export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch {
    /* no audio support */
  }
}

function beep() {
  if (!ctx) return;
  const t = ctx.currentTime;
  [880, 1175].forEach((freq, i) => {
    const at = t + i * 0.18;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.18);
  });
}

// Rings a few times, or until stopAlarmSound() is called.
export function startAlarmSound() {
  stopAlarmSound();
  unlockAudio();
  if (!ctx) return;
  let count = 1;
  beep();
  timer = setInterval(() => {
    if (++count > 8) stopAlarmSound();
    else beep();
  }, 1500);
}

export function stopAlarmSound() {
  if (timer) clearInterval(timer);
  timer = null;
}
