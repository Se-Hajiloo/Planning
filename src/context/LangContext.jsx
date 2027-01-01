/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import en from "../i18n/en.js";
import fa from "../i18n/fa.js";
import { formatDate } from "../lib/time.js";

export const LANG_KEY = "planning-lang";
const DICTS = { en, fa };
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

const LangCtx = createContext(null);
export const useLang = () => useContext(LangCtx);

function loadLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "fa" || saved === "en") return saved;
  } catch {
    /* ignore */
  }
  return "en";
}

function makeHelpers(lang) {
  const isFa = lang === "fa";
  // numbers shown as Persian digits in Persian mode
  const n = (v) => (isFa ? String(v).replace(/\d/g, (d) => FA_DIGITS[d]) : String(v));

  // t("key", { vars }). With vars.count it picks key_one / key_other (English).
  const t = (key, vars) => {
    const dict = DICTS[lang];
    let s;
    if (vars && typeof vars.count === "number") s = dict[`${key}_${vars.count === 1 ? "one" : "other"}`];
    s = s ?? dict[key] ?? en[key] ?? en[`${key}_other`] ?? key;
    s = n(s); // digits that are part of the text itself
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, (_, k) =>
        vars[k] === undefined ? `{${k}}` : typeof vars[k] === "number" ? n(vars[k]) : vars[k],
      );
    }
    return s;
  };

  // 90 -> "1h 30m" / "۱ ساعت و ۳۰ دقیقه"
  const dur = (mins) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h && m) return t("dur.hm", { h, m });
    return h ? t("dur.h", { h }) : t("dur.m", { m });
  };

  const fmtDate = (dateStr, withYear) => formatDate(dateStr, lang, withYear);
  return { t, n, dur, fmtDate };
}

export function LangProvider({ children }) {
  const [lang, setLang] = useState(loadLang);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "fa" ? "rtl" : "ltr";
    document.title = DICTS[lang]["app.name"];
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      dir: lang === "fa" ? "rtl" : "ltr",
      setLang,
      toggleLang: () => setLang((l) => (l === "fa" ? "en" : "fa")),
      ...makeHelpers(lang),
    }),
    [lang],
  );

  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>;
}
