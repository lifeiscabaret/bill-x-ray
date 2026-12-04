// "Copy citation": one block of plain text a reporter or researcher can paste into a story or a
// report. It names the official document, says what was found and how sure it is (Confirmed only
// where two roles checked, Engine candidate otherwise), and gives the official pages. The button
// reads "Copied" for a moment after it worked.
import { useEffect, useRef, useState } from "react";
import { t } from "../../i18n/t";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea route (an http page, or a browser that refuses the API).
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = typeof document.execCommand === "function" && document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function CopyCitation({ text, className = "" }: { text: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);
  const copy = async () => {
    const ok = await copyText(text);
    setState(ok ? "copied" : "failed");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  };
  return (
    <button type="button" className={`cite${state === "copied" ? " is-copied" : ""} ${className}`.trim()} onClick={() => void copy()} aria-live="polite">
      <span className="cite__icon" aria-hidden="true">
        {state === "copied" ? "✓" : "⧉"}
      </span>
      {state === "copied" ? t("explore.cite.copied") : state === "failed" ? t("explore.cite.failed") : t("explore.cite.copy")}
    </button>
  );
}

/** The site's own address for the closing line, read from the page so no host is written here. */
export function siteAddress(path = "#/play"): string {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/${path}`;
}
