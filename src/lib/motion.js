// Motion helpers: confetti, the "day complete" celebration and the reduced-motion check.
// Confetti uses the colours of the current theme, so it always matches.
let lastBurst = 0;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// true for a moment after the user marked something as done (so that a day that
// becomes complete because data arrived from the server does not trigger a party)
export const recentlyCompleted = () => Date.now() - lastBurst < 2500;

const rand = (a, b) => a + Math.random() * (b - a);
let canvas = null;
let ctx = null;
let parts = [];
let raf = 0;
let w = 0;
let h = 0;

const FLAME =
  '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>';

function colors() {
  const cs = getComputedStyle(document.documentElement);
  const list = ["--accent", "--star", "--now", "--done-ink", "--warn"]
    .map((v) => cs.getPropertyValue(v).trim())
    .filter(Boolean);
  return list.length ? list : ["#2dd4bf", "#f0b429", "#4aa3ff"];
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function ensureCanvas() {
  if (canvas) return true;
  const c = document.createElement("canvas");
  const context = c.getContext?.("2d");
  if (!context) return false; // no canvas support (for example in tests)
  canvas = c;
  ctx = context;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:400";
  document.body.appendChild(canvas);
  resize();
  return true;
}

if (typeof window !== "undefined") {
  window.addEventListener("resize", () => {
    if (canvas) resize();
  });
}

function frame() {
  ctx.clearRect(0, 0, w, h);
  parts = parts.filter((p) => p.life > 0 && p.y < h + 40);
  for (const p of parts) {
    p.vx *= 0.992;
    p.vy = p.vy * 0.992 + p.g;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life -= 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.min(1, p.life / 25);
    ctx.fillStyle = p.color;
    if (p.round) {
      ctx.beginPath();
      ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
    }
    ctx.restore();
  }
  if (parts.length) {
    raf = requestAnimationFrame(frame);
  } else {
    raf = 0;
    canvas?.remove();
    canvas = null;
    ctx = null;
  }
}

function launch(list) {
  parts.push(...list);
  if (!raf) raf = requestAnimationFrame(frame);
}

const piece = (x, y, angle, speed, palette) => ({
  x,
  y,
  vx: Math.cos(angle) * speed,
  vy: Math.sin(angle) * speed,
  g: rand(0.12, 0.22),
  rot: rand(0, 6.28),
  vr: rand(-0.3, 0.3),
  size: rand(6, 11),
  round: Math.random() < 0.3,
  life: rand(70, 120),
  color: palette[Math.floor(Math.random() * palette.length)],
});

// A small burst of confetti from an element (for example the checkbox you just ticked)
export function burst(target, { count = 26 } = {}) {
  lastBurst = Date.now();
  if (prefersReducedMotion() || !ensureCanvas()) return;
  const r = target.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const palette = colors();
  launch(Array.from({ length: count }, () => piece(x, y, -Math.PI / 2 + rand(-1.1, 1.1), rand(3, 8.5), palette)));
}

function showCard(title, sub) {
  const wrap = document.createElement("div");
  wrap.className = "celebrate";
  wrap.setAttribute("role", "status");
  const card = document.createElement("div");
  card.className = "celebrate-card";
  const icon = document.createElement("span");
  icon.className = "celebrate-icon";
  icon.innerHTML = FLAME; // fixed markup, no user text
  const head = document.createElement("strong");
  head.textContent = title;
  const small = document.createElement("span");
  small.textContent = sub;
  card.append(icon, head, small);
  wrap.append(card);
  document.body.append(wrap);
  setTimeout(() => wrap.remove(), 3600);
}

// The whole day is done: confetti rain, two cannons and a card
export function celebrate({ title, sub }) {
  showCard(title, sub);
  if (prefersReducedMotion() || !ensureCanvas()) return;
  const palette = colors();
  const list = [];
  for (let i = 0; i < 110; i++) list.push(piece(rand(0, w), rand(-60, -10), Math.PI / 2 + rand(-0.4, 0.4), rand(1, 4), palette));
  for (const right of [false, true]) {
    for (let i = 0; i < 45; i++) {
      const angle = -Math.PI / 2 + (right ? -1 : 1) * rand(0.2, 0.9);
      list.push(piece(right ? w - 10 : 10, h - 10, angle, rand(9, 17), palette));
    }
  }
  launch(list);
}
