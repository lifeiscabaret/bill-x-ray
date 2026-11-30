// Korean toggle (ui-copy.md, P1). It wraps the app instead of living inside it, so the app's
// designed tab order (mode switcher, motion toggle, scanner, ..., panel) is unchanged; the
// toggle comes after the app in the page and sits in the top corner on screen.
import { useEffect, useState } from "react";
import { getLanguage, setLanguage, t, type Language } from "../i18n/t";
import { App } from "./App";

/** `?lang=ko` opens in Korean; English stays the default. */
export function initialLanguage(search: string = window.location.search): Language {
  return new URLSearchParams(search).get("lang") === "ko" ? "ko" : "en";
}

export function LanguageRoot({ start = initialLanguage() }: { start?: Language }) {
  const [language, setLanguageState] = useState<Language>(() => {
    setLanguage(start);
    return getLanguage();
  });

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const switchLanguage = () => {
    const next: Language = language === "en" ? "ko" : "en";
    setLanguage(next);
    setLanguageState(next);
  };

  return (
    <>
      {/* `key` remounts the app so every component reads the strings of the new language. */}
      <App key={language} />
      <button
        type="button"
        className="language-toggle"
        lang={language === "en" ? "ko" : "en"}
        aria-label={`${t("app.language")}: ${t("app.otherLanguage")}`}
        onClick={switchLanguage}
      >
        {t("app.otherLanguage")}
      </button>
    </>
  );
}
