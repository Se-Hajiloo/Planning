import { useLang } from "../context/LangContext.jsx";

// "Loading…" or "could not load, try again"
function LoadState({ status, onRetry }) {
  const { t } = useLang();
  if (status === "loading") return <p className="empty-text" role="status">{t("load.loading")}</p>;
  return (
    <div className="empty-box">
      <p className="form-error" role="alert">{t("load.error")}</p>
      <button type="button" className="btn small" onClick={onRetry}>{t("load.retry")}</button>
    </div>
  );
}

export default LoadState;
