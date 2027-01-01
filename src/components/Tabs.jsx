import { useRef } from "react";

// A row of tabs: [{ id, label, count? }]. The arrow keys move between them.
function Tabs({ label, tabs, value, onChange }) {
  const box = useRef(null);
  const onKeyDown = (e) => {
    const rtl = document.documentElement.dir === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = (tabs.findIndex((x) => x.id === value) + step + tabs.length) % tabs.length;
    onChange(tabs[i].id);
    box.current.children[i].focus();
  };
  return (
    <div className="tabs page-tabs" role="tablist" aria-label={label} ref={box} onKeyDown={onKeyDown}>
      {tabs.map((x) => (
        <button
          key={x.id}
          type="button"
          role="tab"
          aria-selected={x.id === value}
          tabIndex={x.id === value ? 0 : -1}
          className={`tab ${x.id === value ? "active" : ""}`}
          onClick={() => onChange(x.id)}
        >
          {x.label}
          {x.count !== undefined && <span className="tab-count"> {x.count}</span>}
        </button>
      ))}
    </div>
  );
}

export default Tabs;
