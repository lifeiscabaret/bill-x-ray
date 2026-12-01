// The whole original bill against the final law: where each article's root is (D-027). Rows a
// person checked say so; every other row is an engine candidate. Counts only, no scores (D-012).
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { absencePathFor, ALIGNMENTS, checkOf } from "./data";

export function MapView({ modelOf }: { modelOf: (caseId: string) => ScanModel | null }) {
  return (
    <div className="map">
      {ALIGNMENTS.flatMap((file) =>
        file.maps.map((m) => {
          const model = modelOf(file.caseId);
          const checked = new Map(
            file.clauses.filter((c) => c.verifiedPathId && checkOf(model, c.verifiedPathId)?.confirmed).map((c) => [c.from.anchor, true]),
          );
          for (const c of file.clauses) {
            if (c.result !== "no_root") continue;
            if (checkOf(model, absencePathFor(model, c.from, m.searched))?.confirmed) checked.set(c.from.anchor, true);
          }
          const found = m.rows.filter((r) => r.result === "root_found");
          const kept = found.filter((r) => r.to === r.anchor).length;
          return (
            <section key={`${file.caseId}-${m.from.documentId}`} className="map__section">
              <p className="explore__intro">{t("explore.map.intro", { total: m.rows.length, from: m.from.documentId, to: m.searched.documentId })}</p>
              <p className="map__stats">
                {t("explore.map.stats", { found: found.length, kept, none: m.rows.length - found.length, checked: checked.size })}
              </p>
              <table className="map__table">
                <caption className="visually-hidden">{t("explore.map.caption")}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t("explore.map.colFrom", { doc: m.from.documentId })}</th>
                    <th scope="col">{t("explore.map.colTo", { doc: m.searched.documentId })}</th>
                    <th scope="col">{t("explore.map.colCheck")}</th>
                  </tr>
                </thead>
                <tbody>
                  {m.rows.map((r) => {
                    const isChecked = checked.has(r.anchor);
                    return (
                      <tr key={r.anchor} className={`${r.result === "no_root" ? "map__row--none" : ""}${isChecked ? " map__row--checked" : ""}`}>
                        <th scope="row">
                          <span className="map__anchor">{r.anchor}</span> <span className="map__title">{r.title}</span>
                        </th>
                        <td>
                          {r.result === "root_found" ? (
                            <>
                              <span className="map__anchor">{r.to}</span> <span className="map__title">{r.toTitle}</span>
                              {r.to === r.anchor ? <span className="map__badge">{t("explore.map.sameNumber")}</span> : null}
                            </>
                          ) : (
                            <span className="map__none">{t("explore.map.noRoot")}</span>
                          )}
                        </td>
                        <td>{isChecked ? <span className="map__checked">{t("explore.map.checked")}</span> : <span className="map__candidate">{t("explore.map.candidate")}</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          );
        }),
      )}
    </div>
  );
}
