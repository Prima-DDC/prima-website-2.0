import { ArrowLeft, PencilLine } from "lucide-react";
import { hasCapability, requireCapability } from "@/features/capabilities/service";
import { PaymentControl } from "@/features/accounting/PaymentControl";
import {
  collectedAmount,
  outstandingAmount,
  type PaymentStatus,
} from "@/features/accounting/payments";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApprovalTrail } from "@/features/ops/ApprovalTrail";
import {
  DOC_CONFIG,
  MONEY_DOC_TYPES,
  documentTotal,
  formatMoney,
  nextStage,
  type DocStatus,
  type DocType,
} from "@/features/ops/config";
import { chainForType } from "@/features/ops/stages";
import { DeleteDocButton } from "@/features/ops/DeleteDocButton";
import { DocDetails } from "@/features/ops/DocDetails";
import { EventTimeline, type OpsEvent } from "@/features/ops/EventTimeline";
import { PdfDownloadButton } from "@/features/ops/PdfDownloadButton";
import { getApprovals } from "@/features/ops/queries";
import { ReviewForm } from "@/features/ops/ReviewForm";
import { StatusBadge } from "@/features/ops/StatusBadge";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminOpsDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const acting = await requireCapability("manage_documents");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const supabase = await createSupabaseServerClient();
  const { data: doc } = await supabase
    .from("ops_documents")
    .select(
      "id, doc_type, doc_number, data, status, payment_status, amount_paid, paid_at, payment_ref, review_comment, pdf_path, created_at, profiles:submitted_by (full_name, email)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!doc) notFound();

  const submitter = doc.profiles as unknown as {
    full_name: string | null;
    email: string;
  } | null;

  const docType = doc.doc_type as DocType;
  const isMoney = MONEY_DOC_TYPES.includes(docType);
  const canAccount = isMoney && (await hasCapability(acting.roles, "manage_accounting"));

  const [approvals, stages, { data: events }] = await Promise.all([
    getApprovals(id),
    chainForType(doc.doc_type as DocType),
    supabase
      .from("ops_events")
      .select("id, action, comment, created_at, actor, profiles:actor (full_name, email)")
      .eq("doc_id", id)
      .order("created_at"),
  ]);

  const timeline: OpsEvent[] = (events ?? []).map((e) => {
    const profile = e.profiles as unknown as { full_name: string | null; email: string } | null;
    return {
      id: e.id,
      action: e.action,
      comment: e.comment,
      created_at: e.created_at,
      actorName: profile?.full_name || profile?.email || "Unknown",
    };
  });

  const stage = nextStage(approvals, stages);

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href="/admin/ops"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-brand-dark"
      >
        <ArrowLeft className="h-4 w-4" /> Approvals queue
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">{doc.doc_number}</h1>
          <p className="mt-1 text-sm text-slate-body">
            {DOC_CONFIG[doc.doc_type as DocType].title} | Submitted by{" "}
            {submitter?.full_name || submitter?.email} |{" "}
            {new Date(doc.created_at).toLocaleString("en-GB")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={doc.status as DocStatus} />
          <PdfDownloadButton docId={doc.id} />
          {doc.status === "submitted" ? (
            <Link
              href={`/admin/ops/${doc.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded border border-line px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:border-brand hover:text-brand"
            >
              <PencilLine className="h-4 w-4" aria-hidden /> Edit
            </Link>
          ) : null}
          <DeleteDocButton docId={doc.id} docNumber={doc.doc_number} />
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-line bg-white p-7">
        <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider text-slate-body">
          Approval trail
        </h2>
        <ApprovalTrail approvals={approvals} docStatus={doc.status} stages={stages} />
      </div>

      <div className="mt-6 rounded-lg border border-line bg-white p-7">
        <DocDetails
          docType={doc.doc_type as DocType}
          data={doc.data as Record<string, unknown>}
          docId={doc.id}
        />
      </div>

      {canAccount && doc.status !== "approved" ? (
        <p className="mt-6 rounded-lg border border-line bg-mist/50 px-5 py-4 text-sm text-slate-body">
          Payment can be recorded once this document is approved.
        </p>
      ) : null}

      {canAccount && doc.status === "approved" ? (
        <PaymentCard
          docId={doc.id}
          docType={docType}
          data={doc.data as Record<string, unknown>}
          paymentStatus={doc.payment_status as PaymentStatus}
          amountPaid={Number(doc.amount_paid ?? 0)}
          paidAt={doc.paid_at}
          paymentRef={doc.payment_ref}
        />
      ) : null}

      {doc.status === "submitted" && stage ? (
        <div className="mt-6">
          <ReviewForm
            docId={doc.id}
            stageLabel={stage.label}
            isFinalStage={stage.role === stages[stages.length - 1]?.role}
          />
        </div>
      ) : null}

      <div className="mt-6 rounded-lg border border-line bg-white p-7">
        <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider text-slate-body">
          History
        </h2>
        <EventTimeline events={timeline} />
      </div>
    </div>
  );
}

/**
 * Payment state on the document itself, so an invoice can be settled from the
 * record rather than only from the accounting register. A part payment shows
 * what is still owed against the document total.
 */
function PaymentCard({
  docId,
  docType,
  data,
  paymentStatus,
  amountPaid,
  paidAt,
  paymentRef,
}: {
  docId: string;
  docType: DocType;
  data: Record<string, unknown>;
  paymentStatus: PaymentStatus;
  amountPaid: number;
  paidAt: string | null;
  paymentRef: string | null;
}) {
  const total = documentTotal(docType, data) ?? 0;
  const currency = String(data.currency ?? "GHS");
  const received = collectedAmount(paymentStatus, total, amountPaid);
  const owed = outstandingAmount(paymentStatus, total, amountPaid);

  return (
    <div className="mt-6 rounded-lg border border-line bg-white p-7">
      <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider text-slate-body">
        Payment
      </h2>
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Figure label="Total" value={formatMoney(total, currency)} />
        <Figure label="Received" value={formatMoney(received, currency)} />
        <Figure
          label="Outstanding"
          value={formatMoney(owed, currency)}
          tone={owed > 0 ? "owed" : "clear"}
        />
      </div>
      {paidAt ? (
        <p className="mb-4 text-xs text-slate-body">
          {paymentStatus === "paid" ? "Settled in full on " : "Last payment recorded on "}
          {paidAt.slice(0, 10)}
          {paymentRef ? `, reference ${paymentRef}` : ""}.
        </p>
      ) : null}
      <PaymentControl
        docId={docId}
        status={paymentStatus}
        amountPaid={received}
        currency={currency}
        reference={paymentRef}
      />
    </div>
  );
}

function Figure({
  label,
  value,
  tone = "plain",
}: {
  label: string;
  value: string;
  tone?: "plain" | "owed" | "clear";
}) {
  const colour =
    tone === "owed" ? "text-red-700" : tone === "clear" ? "text-brand-dark" : "text-navy";
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-body">
        {label}
      </p>
      <p className={`mt-1 font-serif text-xl font-bold ${colour}`}>{value}</p>
    </div>
  );
}
