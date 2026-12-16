import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { requireCapability } from "@/features/capabilities/service";
import { CaseForm } from "@/features/cases/CaseForm";
import { listOfficers } from "@/features/cases/queries";

export default async function NewCasePage() {
  await requireCapability("manage_cases");
  const officers = await listOfficers();

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin/cases"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-body hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Investigations
      </Link>
      <h1 className="mt-4 text-2xl font-bold text-navy">Open a case</h1>
      <p className="mt-1 text-sm text-slate-body">
        The case number is issued automatically, in the PRIMA-CS-YEAR-NNNN
        series.
      </p>
      <div className="mt-8">
        <CaseForm officers={officers} />
      </div>
    </div>
  );
}
