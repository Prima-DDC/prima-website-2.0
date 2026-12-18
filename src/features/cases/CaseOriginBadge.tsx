import { Lock, Shield } from "lucide-react";
import type { CaseRow } from "./config";

/**
 * Marks a case that is run in the PDDC IIMS rather than in this register.
 *
 * Only mirrored cases are badged. A register with a badge on every row teaches
 * nobody anything, and the ordinary case is the one opened here.
 */
export function CaseOriginBadge({
  c,
}: {
  c: Pick<CaseRow, "source" | "iimsCaseRef" | "detailWithheld">;
}) {
  if (c.source !== "iims") return null;

  return (
    <span className="mt-1 inline-flex flex-wrap items-center gap-1.5">
      <span
        className="inline-flex items-center gap-1 rounded bg-navy/10 px-1.5 py-0.5 text-[11px] font-semibold text-navy"
        title="This case is run in the PDDC IIMS. This register mirrors it."
      >
        <Shield className="h-3 w-3" aria-hidden />
        IIMS
      </span>
      {c.iimsCaseRef ? (
        <span className="font-mono text-[11px] text-slate-body">{c.iimsCaseRef}</span>
      ) : null}
      {c.detailWithheld ? (
        <span
          className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900"
          title="Classified above Confidential, so its title and client are not shown outside the IIMS."
        >
          <Lock className="h-3 w-3" aria-hidden />
          Restricted
        </span>
      ) : null}
    </span>
  );
}
