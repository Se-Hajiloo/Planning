import { useState } from "react";
import { useLang } from "../context/LangContext.jsx";
import Modal from "./Modal.jsx";
import styles from "./Modal.module.css";

// "Are you sure?" onConfirm may return { ok: false, error }: then the dialog stays open and says why.
function ConfirmModal({ title, text, confirmLabel, danger = true, onConfirm, onClose }) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const confirm = async () => {
    setBusy(true);
    const r = await onConfirm();
    if (r && !r.ok) {
      setError(r.error);
      setBusy(false);
    } else onClose();
  };
  return (
    <Modal title={title} onClose={onClose} initialFocus="[data-cancel]">
      <div className={styles.form}>
        <p className="muted">{text}</p>
        {error && <p className="form-error" role="alert">{t(error)}</p>}
        <div className={styles.actions}>
          <button type="button" className="btn" data-cancel onClick={onClose}>{t("edit.cancel")}</button>
          <button type="button" className={`btn ${danger ? "danger" : "primary"}`} onClick={confirm} disabled={busy}>{confirmLabel}</button>
        </div>
      </div>
    </Modal>
  );
}

export default ConfirmModal;
