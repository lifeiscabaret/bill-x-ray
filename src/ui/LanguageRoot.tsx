// Korean toggle (ui-copy.md, P1). It wraps the app instead of living inside it, so the app's
// designed tab order (mode switcher, motion toggle, scanner, ..., panel) is unchanged; the
// toggle comes after the app in the page and sits in the top corner on screen.
import { useEffect, useState } from "react";
import { getLanguage, setLanguage, t, type Language } from "../i18n/t";
import { Explorer } from "./explore/Explorer";

/**
 * The language a page opens in. During development the team reads the screen in Korean, so
 * Korean is the default and `?lang=en` opens in English; the final build keeps English only
 * (D-027). `?lang=ko` still works.
 */
export const DEVELOPMENT_DEFAULT: Language = "ko";

export function initialLanguage(search: string = window.location.search): Language {
  const asked = new URLSearchParams(search).get("lang");
  return asked === "en" || asked === "ko" ? asked : DEVELOPMENT_DEFAULT;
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
      <Explorer key={language} />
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
