import { Archive, ArrowUpRight, MailOpen } from "lucide-react";
import { requireCapability } from "@/features/capabilities/service";
import { ConfirmButton } from "@/components/ConfirmDialog";
import { updateSubmissionStatus } from "@/features/contact/admin-actions";
import {
  ListToolbar,
  filterSelectClass,
  matchesQuery,
} from "@/features/internal/ListToolbar";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const STATUS_STYLES: Record<string, string> = {
  new: "bg-brand/10 text-brand-dark",
  read: "bg-mist text-slate-body",
  archived: "bg-line/50 text-slate-body/70",
};

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  await requireCapability("manage_inbox");
  const { q, status } = await searchParams;
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("contact_submissions")
    .select(
      "id, name, email, phone, service_interest, message, locale, status, created_at, iims_enquiry_id, iims_enquiry_ref",
    )
    .neq("status", "archived")
    .order("created_at", { ascending: false })
    .limit(100);
  if (status) query = query.eq("status", status);
  const { data: allSubmissions } = await query;
  const hasAny = (allSubmissions ?? []).length > 0;
  const submissions = (allSubmissions ?? []).filter((s) =>
    matchesQuery(q, s.name, s.email, s.phone, s.service_interest, s.message),
  );

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-bold text-navy">Enquiry inbox</h1>
      <p className="mt-1 text-sm text-slate-body">
        Confidential enquiries submitted through the public contact form. An
        enquiry taken up in the PDDC IIMS is marked with its PDDC reference, so
        nobody works it twice.
      </p>

      {hasAny ? (
        <ListToolbar action="/admin/inbox" q={q} placeholder="Search name, email, phone, or message">
          <select name="status" defaultValue={status ?? ""} className={filterSelectClass}>
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="read">Read</option>
          </select>
        </ListToolbar>
      ) : null}

      {!hasAny ? (
        <p className="mt-10 rounded-lg border border-dashed border-line bg-white p-10 text-center text-sm text-slate-body">
          No enquiries yet.
        </p>
      ) : submissions.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line bg-white p-10 text-center text-sm text-slate-body">
          No enquiries match your search.
        </p>
      ) : (
        <div className="mt-8 space-y-4">
          {submissions.map((s) => (
            <details
              key={s.id}
              className="group rounded-lg border border-line bg-white open:border-brand/40 open:shadow-lg open:shadow-brand/5"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-6 py-4 [&::-webkit-details-marker]:hidden">
                <div>
                  <p className="text-sm font-semibold text-navy">{s.name}</p>
                  <p className="text-xs text-slate-body">
                    {s.email}
                    {s.service_interest ? ` | ${s.service_interest}` : ""} |{" "}
                    {new Date(s.created_at).toLocaleString("en-GB")} |{" "}
                    {s.locale.toUpperCase()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {s.iims_enquiry_ref ? (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full bg-navy/5 px-3 py-1 text-xs font-semibold text-navy"
                      title="Taken up as an enquiry in the PDDC IIMS"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                      <span className="font-mono">{s.iims_enquiry_ref}</span>
                    </span>
                  ) : null}
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[s.status]}`}
                  >
                    {s.status}
                  </span>
                </div>
              </summary>
              <div className="border-t border-line px-6 py-4">
                {s.phone ? (
                  <p className="text-xs text-slate-body">Phone: {s.phone}</p>
                ) : null}
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                  {s.message}
                </p>
                <div className="mt-4 flex gap-2">
                  {s.status === "new" ? (
                    <form action={updateSubmissionStatus}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="status" value="read" />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded border border-line px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-brand hover:text-brand"
                      >
                        <MailOpen className="h-3.5 w-3.5" /> Mark as read
                      </button>
                    </form>
                  ) : null}
                  <form action={updateSubmissionStatus}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="status" value="archived" />
                    <ConfirmButton
                      dialog={{
                        tone: "brand",
                        title: "Archive this enquiry?",
                        message: `The enquiry from ${s.name} will be hidden from the inbox. The record stays in the database.`,
                        confirmLabel: "Archive",
                      }}
                      className="inline-flex items-center gap-1.5 rounded border border-line px-3 py-1.5 text-xs font-semibold text-slate-body transition-colors hover:border-navy hover:text-navy"
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive
                    </ConfirmButton>
                  </form>
                  <a
                    href={`mailto:${s.email}`}
                    className="inline-flex items-center gap-1.5 rounded bg-brand px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-dark"
                  >
                    Reply by email
                  </a>
                </div>
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
