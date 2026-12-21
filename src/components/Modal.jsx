import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../context/LangContext.jsx";
import styles from "./Modal.module.css";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// A dialog on top of the page: Esc or a click outside closes it, Tab stays inside,
// the page behind does not scroll, and focus goes back to where it was.
// initialFocus: a CSS selector of the element to focus first (default: the first field).
function Modal({ title, onClose, initialFocus, children }) {
  const { t } = useLang();
  const titleId = useId();
  const box = useRef(null);
  const closeRef = useRef(onClose);
  const firstFocus = useRef(initialFocus);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const el = box.current;
    const target = (firstFocus.current && el.querySelector(firstFocus.current)) || el.querySelector(FOCUSABLE);
    target?.focus();
    if (target?.select) target.select();
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      closeRef.current();
    } else if (e.key === "Tab") {
      const items = [...box.current.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  return createPortal(
    <div
      className={styles.backdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={onKeyDown}
    >
      <div ref={box} className={styles.box} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={styles.head}>
          <h2 id={titleId}>{title}</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("edit.close")}>
            ×
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export default Modal;
