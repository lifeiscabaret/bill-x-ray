// Korean toggle (ui-copy.md, P1). It wraps the app instead of living inside it, so the app's
// designed tab order (mode switcher, motion toggle, scanner, ..., panel) is unchanged; the
// toggle comes after the app in the page and sits in the top corner on screen.
import { useEffect, useState } from "react";
import { getLanguage, setLanguage, t, type Language } from "../i18n/t";
import { Explorer } from "./explore/Explorer";

/**
 * The language a page opens in: English, with Korean one click away on the toggle (D-030,
 * replacing the Korean development default of D-029). `?lang=ko` opens in Korean, and the
 * toggle writes the choice into the address so a reload or a shared link keeps it.
 */
export const DEFAULT_LANGUAGE: Language = "en";

export function initialLanguage(search: string = window.location.search): Language {
  const asked = new URLSearchParams(search).get("lang");
  return asked === "en" || asked === "ko" ? asked : DEFAULT_LANGUAGE;
}

/** The address with the language set, keeping the path and the route hash. */
export function addressWithLanguage(language: Language, loc: Pick<Location, "pathname" | "search" | "hash"> = window.location): string {
  const params = new URLSearchParams(loc.search);
  if (language === DEFAULT_LANGUAGE) params.delete("lang");
  else params.set("lang", language);
  const q = params.toString();
  return `${loc.pathname}${q ? `?${q}` : ""}${loc.hash}`;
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
    window.history.replaceState(window.history.state, "", addressWithLanguage(next));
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
