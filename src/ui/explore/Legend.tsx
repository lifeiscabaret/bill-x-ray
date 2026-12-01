// "How to read this map": the colours of the gene map, in sequence-alignment words.
import { useId, useState } from "react";
import { t } from "../../i18n/t";

const ITEMS = ["kept", "moved", "none", "new", "checked"] as const;

export function Legend({ open: startOpen = false }: { open?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <div className="legend">
      <button type="button" className="legend__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((x) => !x)}>
        <span className="legend__q" aria-hidden="true">
          ?
        </span>
        {t("explore.legend.toggle")}
      </button>
      <div id={id} className="legend__panel" hidden={!open}>
        <p className="legend__lede">{t("explore.legend.lede")}</p>
        <ul>
          {ITEMS.map((k) => (
            <li key={k}>
              <span className={`legend__swatch legend__swatch--${k}`} aria-hidden="true" />
              <span>
                <strong>{t(`explore.legend.${k}`)}</strong> {t(`explore.legend.${k}Body`)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
