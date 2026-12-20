import { useLayoutEffect } from "react";
import { prefersReducedMotion } from "../lib/motion.js";

// When items of a list change place (a task is done and sinks, an event is moved by
// the break rule...) they glide to the new place instead of jumping.
// Give every item data-flip="<id>" and attach the ref to the list (position: relative).
export function useFlip(listRef, key = "flip") {
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const prev = el.__flip || new Map();
    const next = new Map();
    const items = el.querySelectorAll(`[data-${key}]`);
    items.forEach((n) => next.set(n.dataset[key], n.offsetTop));
    if (!prefersReducedMotion()) {
      items.forEach((n) => {
        const before = prev.get(n.dataset[key]);
        const after = next.get(n.dataset[key]);
        if (before !== undefined && Math.abs(before - after) > 1 && n.animate) {
          n.animate([{ transform: `translateY(${before - after}px)` }, { transform: "none" }], {
            duration: 420,
            easing: "cubic-bezier(.2,.8,.2,1)",
          });
        }
      });
    }
    el.__flip = next;
  });
}
