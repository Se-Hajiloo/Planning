import { useEffect, useRef } from "react";
import styles from "./Toast.module.css";

function Toast({ message, actionLabel, onAction, onClose, duration = 9000 }) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const id = setTimeout(() => closeRef.current(), duration);
    return () => clearTimeout(id);
  }, [message, duration]);

  return (
    <div className={styles.toast} role="status">
      <span dir="auto">{message}</span>
      {actionLabel && (
        <button type="button" className={styles.action} onClick={onAction}>
          {actionLabel}
        </button>
      )}
      <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
        ×
      </button>
    </div>
  );
}

export default Toast;
