// What one picked article on the gene map is, in record-state words: where its root is, whether
// a person checked it, and where to read the full trace.
import { t } from "../../i18n/t";
import { traceFor, traceRoute, type Genome } from "./data";
import type { Pick } from "./GeneMap";
import { artName, docName } from "./names";
import { nameOf } from "./translations";
import { hrefOf } from "./router";

export function GeneReadout({ genome, pick, empty }: { genome: Genome; pick: Pick | null; empty: string }) {
  if (!pick) return <p className="readout readout--empty">{empty}</p>;
  if (pick.side === "to") {
    const b = genome.toBands.find((x) => x.anchor === pick.anchor);
    if (!b) return null;
    return (
      <div className="readout" aria-live="polite">
        <p className="readout__chips">
          <span className={`chip chip--${b.fate === "new" ? "new" : "moved"}`}>{t(`explore.gene.fate.${b.fate === "new" ? "new" : "linked"}`)}</span>
        </p>
        <p className="readout__line">
          <span className="readout__doc">{t("explore.gene.finalShort")}</span> <strong>{artName(b.anchor)}</strong> {nameOf(b.title)}
        </p>
        {b.fate === "new" ? (
          <p className="readout__hint">{t("explore.gene.newHint")}</p>
        ) : (
          <p className="readout__hint">{t("explore.gene.fromHint", { from: b.from.map(artName).join(", ") })}</p>
        )}
      </div>
    );
  }
  const b = genome.fromBands.find((x) => x.anchor === pick.anchor);
  if (!b) return null;
  const to = b.to ? genome.toBands.find((x) => x.anchor === b.to) : null;
  const trace = traceFor(genome.caseId, b.anchor);
  return (
    <div className="readout" aria-live="polite">
      <p className="readout__chips">
        <span className={`chip chip--${b.fate}`}>{t(`explore.gene.fate.${b.fate}`)}</span>
        <span className={`chip chip--${b.checked ? "checked" : "candidate"}`}>{t(b.checked ? "explore.status.checked" : "explore.status.candidate")}</span>
      </p>
      <p className="readout__line">
        <span className="readout__doc">{t("explore.gene.originalShort")}</span> <strong>{artName(b.anchor)}</strong> {nameOf(b.title)}
      </p>
      <p className="readout__arrow" aria-hidden="true">
        ↓
      </p>
      {to ? (
        <p className="readout__line">
          <span className="readout__doc">{t("explore.gene.finalShort")}</span> <strong>{artName(to.anchor)}</strong> {nameOf(to.title)}
        </p>
      ) : (
        <p className="readout__line readout__line--none">{t("explore.gene.noneLine", { doc: docName(genome.to.documentId) })}</p>
      )}
      {trace ? (
        <a className="readout__go" href={hrefOf(traceRoute(trace.id))}>
          {t("explore.gene.openTrace")}
        </a>
      ) : (
        <p className="readout__hint">{t(b.checked ? "explore.gene.checkedHint" : "explore.gene.candidateHint")}</p>
      )}
    </div>
  );
}
