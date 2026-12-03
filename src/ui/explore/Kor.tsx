// The official Korean, one tap away (2026-12-03, replaces the always-on Korean line of D-035 on
// the English screen). The English reader reads the team's translation; the Korean the two roles
// checked stays in the page under a small KOR switch, so nobody mistakes the translation for the
// record and nobody has to read a line they cannot. On the Korean screen there is nothing to
// switch: the Korean is the text.
import { type ReactNode, useId, useState } from "react";
import { t } from "../../i18n/t";
import { showsTranslations } from "./translations";

export function Kor({ children, block = false }: { children: ReactNode; block?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!showsTranslations()) return <>{children}</>;
  return (
    <span className={`kor${block ? " kor--block" : ""}${open ? " is-open" : ""}`}>
      <button type="button" className="kor__btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} title={t("explore.kor.title")}>
        {t("explore.kor.button")}
      </button>
      <span className="kor__text" id={id} lang="ko" hidden={!open}>
        {children}
      </span>
    </span>
  );
}
