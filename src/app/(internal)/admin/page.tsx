import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Inbox,
  Receipt,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { requireAnyCapability } from "@/features/capabilities/service";
import { MyTasksPanel } from "@/features/cases/CaseTasksPanel";
import { listTasksForPerson } from "@/features/cases/queries";
import { KpiTile } from "@/features/dashboard/KpiTile";
import { getDashboardSummary } from "@/features/dashboard/queries";
import { formatMoney } from "@/features/ops/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminDashboard() {
  const { profile, capabilities } = await requireAnyCapability();
  const can = (c: string) => capabilities.includes(c as never);
  const supabase = await createSupabaseServerClient();

  const [summary, submissions, blocks, users, ops, recent, myTasks] = await Promise.all([
    can("view_kpi") ? getDashboardSummary() : Promise.resolve(null),
    can("manage_inbox")
      ? supabase.from("contact_submissions").select("id", { count: "exact", head: true }).eq("status", "new")
      : Promise.resolve({ count: 0 }),
    can("manage_content")
      ? supabase.from("content_blocks").select("id", { count: "exact", head: true })
      : Promise.resolve({ count: 0 }),
    can("manage_users")
      ? supabase.from("profiles").select("id", { count: "exact", head: true })
      : Promise.resolve({ count: 0 }),
    can("manage_documents")
      ? supabase.from("ops_documents").select("id", { count: "exact", head: true }).eq("status", "submitted")
      : Promise.resolve({ count: 0 }),
    can("manage_inbox")
      ? supabase
          .from("contact_submissions")
          .select("id, name, email, service_interest, status, created_at")
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] as Array<Record<string, string>> }),
    // Not gated on a capability: being handed work in the PDDC IIMS is reason
    // enough to be told about it here, whoever you are.
    listTasksForPerson(profile.id),
  ]);

  const cards = [
    { href: "/admin/inbox", label: "New enquiries", value: submissions.count ?? 0, Icon: Inbox, cap: "manage_inbox" },
    { href: "/admin/ops", label: "Pending approvals", value: ops.count ?? 0, Icon: ClipboardCheck, cap: "manage_documents" },
    { href: "/admin/cases", label: "Open cases", value: summary?.cases.open ?? 0, Icon: ClipboardList, cap: "manage_cases" },
    { href: "/admin/content", label: "Content blocks", value: blocks.count ?? 0, Icon: FileText, cap: "manage_content" },
    { href: "/admin/users", label: "Workspace users", value: users.count ?? 0, Icon: Users, cap: "manage_users" },
  ].filter((c) => can(c.cap));

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold text-navy">Dashboard</h1>
      <p className="mt-1 text-sm text-slate-body">
        Welcome, {profile.fullName || profile.email}. Your assigned management
        tools are below.
      </p>

      {summary ? <ExecutiveTiles summary={summary} /> : null}

      {cards.length > 0 ? (
        <>
          {summary ? (
            <h2 className="mt-10 font-semibold text-navy">Workload</h2>
          ) : null}
          <div
            className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-4 ${summary ? "mt-4" : "mt-8"}`}
          >
            {cards.map(({ href, label, value, Icon }) => (
              <Link
                key={href}
                href={href}
                className="group rounded-lg border border-line bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg hover:shadow-brand/10"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-brand" aria-hidden />
                  <ArrowRight className="h-4 w-4 text-slate-body/40 transition-transform group-hover:translate-x-1 group-hover:text-brand" />
                </div>
                <p className="mt-4 font-serif text-4xl font-bold text-navy">{value}</p>
                <p className="mt-1 text-sm font-medium text-slate-body">{label}</p>
              </Link>
            ))}
          </div>
        </>
      ) : null}

      {can("manage_inbox") ? (
        <div className="mt-10 rounded-lg border border-line bg-white">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h2 className="font-semibold text-navy">Latest enquiries</h2>
            <Link href="/admin/inbox" className="text-sm font-semibold text-brand hover:text-brand-dark">
              View all
            </Link>
          </div>
          {recent.data && recent.data.length > 0 ? (
            <ul className="divide-y divide-line">
              {recent.data.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
                  <div>
                    <p className="text-sm font-semibold text-navy">{s.name}</p>
                    <p className="text-xs text-slate-body">
                      {s.email}
                      {s.service_interest ? ` - ${s.service_interest}` : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      s.status === "new" ? "bg-brand/10 text-brand-dark" : "bg-mist text-slate-body"
                    }`}
                  >
                    {s.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-6 py-10 text-center text-sm text-slate-body">No enquiries yet.</p>
          )}
        </div>
      ) : null}

      <div className="mt-8">
        <MyTasksPanel tasks={myTasks} />
      </div>
    </div>
  );
}

/** The six measures of the executive dashboard. Each tile opens its analytics. */
function ExecutiveTiles({
  summary,
}: {
  summary: NonNullable<Awaited<ReturnType<typeof getDashboardSummary>>>;
}) {
  const { cash, receivables, cases, hr, revenue, issues } = summary;

  const cashTotal = cash.totals[0];
  const outstanding = receivables.outstanding[0];
  const overdueInvoices = receivables.overdue.reduce((s, o) => s + o.count, 0);
  const thisMonthInvoiced = revenue.invoiced[revenue.invoiced.length - 1] ?? 0;

  return (
    <>
      <h2 className="mt-8 font-semibold text-navy">Key measures</h2>
      <p className="mt-1 text-sm text-slate-body">
        Ghana operations, read from the workspace records. Open a measure for
        its analytics.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiTile
          href="/admin/kpi/cash"
          Icon={Wallet}
          category="Cash position"
          value={cashTotal ? formatMoney(cashTotal.total, cashTotal.currency) : "Not recorded"}
          caption="Available bank balances"
          note={
            cashTotal
              ? `${cashTotal.accounts} account${cashTotal.accounts === 1 ? "" : "s"}, oldest reading ${cashTotal.oldestAsOf}`
              : "Finance records balances under Accounting"
          }
          tone={cashTotal ? "normal" : "muted"}
        />
        <KpiTile
          href="/admin/kpi/receivables"
          Icon={Receipt}
          category="Receivables"
          value={outstanding ? formatMoney(outstanding.amount, outstanding.currency) : "None"}
          caption="Invoices due and overdue"
          note={
            outstanding
              ? `${outstanding.count} open, ${overdueInvoices} past due`
              : "No approved, unpaid invoices"
          }
          tone={overdueInvoices > 0 ? "alert" : outstanding ? "normal" : "muted"}
        />
        <KpiTile
          href="/admin/kpi/cases"
          Icon={ClipboardList}
          category="Investigations"
          value={`${cases.open} open`}
          caption="Assigned, ongoing, completed, overdue"
          note={
            cases.total === 0
              ? "No cases in the register yet"
              : `${cases.buckets.overdue} overdue, ${cases.buckets.completed} completed`
          }
          tone={cases.buckets.overdue > 0 ? "alert" : cases.total === 0 ? "muted" : "normal"}
        />
        <KpiTile
          href="/admin/kpi/hr"
          Icon={Users}
          category="Human resources"
          value={`${hr.headcount} staff`}
          caption="Attendance, productivity and issues"
          note={`${hr.absenceDaysThisYear} absence days this year, ${hr.staffOnLeaveToday.length} away today`}
        />
        <KpiTile
          href="/admin/kpi/revenue"
          Icon={TrendingUp}
          category="Revenue"
          value={formatMoney(thisMonthInvoiced, revenue.currency)}
          caption="Revenue, collections and profitability"
          note={`Invoiced this month. ${formatMoney(revenue.totals.collected, revenue.currency)} collected over 12 months`}
          tone={thisMonthInvoiced > 0 ? "normal" : "muted"}
        />
        <KpiTile
          href="/admin/kpi/issues"
          Icon={AlertTriangle}
          category="Management issues"
          value={`${issues.total} open`}
          caption="Unresolved decisions and risks"
          note={`${issues.stalled} waiting more than ${issues.stalledAfterDays} days`}
          tone={issues.stalled > 0 ? "alert" : "normal"}
        />
      </div>
    </>
  );
}
