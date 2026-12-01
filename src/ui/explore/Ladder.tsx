// Two official texts set against each other, from the engine's segments (D-027): stretches that
// are the same on both sides, and stretches that changed. Whitespace-only differences come from
// line breaks in a source viewer and read as same.
import { t } from "../../i18n/t";
import type { Segment } from "./data";

export function Ladder({ segments, fromLabel, toLabel }: { segments: Segment[]; fromLabel: string; toLabel: string }) {
  return (
    <figure className="ladder">
      <figcaption className="ladder__caption">{t("explore.ladder.title")}</figcaption>
      <div className="ladder__rows">
        <p className="ladder__row">
          <span className="ladder__label">{fromLabel}</span>
          {segments.map((s, i) =>
            s[0] === "changed" ? (
              <del key={i} className="ladder__del">{s[1] === "" ? t("explore.ladder.nothing") : s[1]}</del>
            ) : (
              <span key={i} className="ladder__same">{s[1]}</span>
            ),
          )}
        </p>
        <p className="ladder__row">
          <span className="ladder__label">{toLabel}</span>
          {segments.map((s, i) =>
            s[0] === "changed" ? (
              <ins key={i} className="ladder__ins">{s[2] === "" ? t("explore.ladder.nothing") : s[2]}</ins>
            ) : (
              <span key={i} className="ladder__same">{s[0] === "space" ? s[2] : s[1]}</span>
            ),
          )}
        </p>
      </div>
      <p className="ladder__legend">{t("explore.ladder.legend")}</p>
    </figure>
  );
}
