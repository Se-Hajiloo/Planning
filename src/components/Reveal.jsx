import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../lib/motion.js";
import styles from "./Reveal.module.css";

// A list row that grows in when it appears and shrinks away when `leaving` is true.
// When the exit animation is over (or right away if the user prefers no motion)
// it calls onGone(), and only then should the parent really remove the item.
function Reveal({ leaving = false, onGone, index = 0, className = "", children, ...rest }) {
  const goneRef = useRef(onGone);
  const doneRef = useRef(false);

  useEffect(() => {
    goneRef.current = onGone;
  });

  useEffect(() => {
    if (!leaving) return;
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      goneRef.current?.();
    };
    if (prefersReducedMotion()) {
      finish();
      return;
    }
    const safety = setTimeout(finish, 500); // in case the animation event never comes
    return () => clearTimeout(safety);
  }, [leaving]);

  const finishFromEvent = (e) => {
    if (leaving && e.target === e.currentTarget && !doneRef.current) {
      doneRef.current = true;
      goneRef.current?.();
    }
  };

  return (
    <li
      className={`${styles.reveal} ${leaving ? styles.out : ""} ${className}`}
      style={{ "--i": Math.min(index, 8) }}
      onAnimationEnd={finishFromEvent}
      {...rest}
    >
      <div className={styles.inner}>{children}</div>
    </li>
  );
}

export default Reveal;
