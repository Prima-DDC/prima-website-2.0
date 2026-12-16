import { AlertTriangle, CheckCircle2, CircleDot, Clock } from "lucide-react";
import { CASE_BUCKET_LABELS, type CaseBucket } from "./config";

/**
 * Status never travels on colour alone: each pill carries an icon and the word
 * as well, so it survives colour-blindness, greyscale printing and forced
 * colours.
 */
const STYLES: Record<CaseBucket, { cls: string; Icon: typeof Clock }> = {
  assigned: { cls: "bg-slate-100 text-slate-700", Icon: Clock },
  ongoing: { cls: "bg-blue-50 text-blue-800", Icon: CircleDot },
  completed: { cls: "bg-mist text-brand-dark", Icon: CheckCircle2 },
  overdue: { cls: "bg-red-50 text-red-700", Icon: AlertTriangle },
};

export function CaseStatusPill({ bucket }: { bucket: CaseBucket }) {
  const { cls, Icon } = STYLES[bucket];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${cls}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {CASE_BUCKET_LABELS[bucket]}
    </span>
  );
}
