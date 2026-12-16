"use client";

import { CheckCircle2, Save } from "lucide-react";
import { useActionState } from "react";
import {
  CASE_PRIORITIES,
  CASE_PRIORITY_LABELS,
  CASE_STATUSES,
  CASE_STATUS_LABELS,
  CASE_TYPES,
  type CaseRow,
} from "./config";
import { createCase, updateCase, type CaseState } from "./actions";
import type { CaseOfficer } from "./queries";

const inputClass =
  "w-full rounded-md border border-line bg-white px-4 py-3 text-sm text-ink outline-none transition-all focus:border-brand focus:ring-2 focus:ring-brand/20";

const initialState: CaseState = { error: null };

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-navy">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-slate-body">{hint}</p> : null}
    </div>
  );
}

/** One form for opening a case and for editing it afterwards. */
export function CaseForm({
  officers,
  current,
}: {
  officers: CaseOfficer[];
  current?: CaseRow;
}) {
  const [state, formAction, pending] = useActionState(
    current ? updateCase : createCase,
    initialState,
  );
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={formAction} className="space-y-5 rounded-lg border border-line bg-white p-7">
      {current ? <input type="hidden" name="id" value={current.id} /> : null}

      {state.error ? (
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p
          className="flex items-center gap-2 rounded-md border border-brand/30 bg-mist px-4 py-3 text-sm text-brand-dark"
          role="status"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          {state.success}
        </p>
      ) : null}

      <Field label="Case title" htmlFor="case-title">
        <input
          id="case-title"
          name="title"
          defaultValue={current?.title ?? ""}
          className={inputClass}
          maxLength={200}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Client" htmlFor="case-client">
          <input
            id="case-client"
            name="clientName"
            defaultValue={current?.clientName ?? ""}
            className={inputClass}
            maxLength={200}
          />
        </Field>
        <Field label="Case type" htmlFor="case-type">
          <select
            id="case-type"
            name="caseType"
            defaultValue={current?.caseType ?? CASE_TYPES[0]}
            className={inputClass}
          >
            {CASE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Status" htmlFor="case-status">
          <select
            id="case-status"
            name="status"
            defaultValue={current?.status ?? "assigned"}
            className={inputClass}
          >
            {CASE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {CASE_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Priority" htmlFor="case-priority">
          <select
            id="case-priority"
            name="priority"
            defaultValue={current?.priority ?? "normal"}
            className={inputClass}
          >
            {CASE_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {CASE_PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Assigned officer" htmlFor="case-officer">
          <select
            id="case-officer"
            name="assignedTo"
            defaultValue={current?.assignedToId ?? ""}
            className={inputClass}
          >
            <option value="">Unassigned</option>
            {officers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Opened on" htmlFor="case-opened">
          <input
            id="case-opened"
            name="openedOn"
            type="date"
            defaultValue={current?.openedOn ?? today}
            className={inputClass}
          />
        </Field>
        <Field
          label="Due on (optional)"
          htmlFor="case-due"
          hint="A case still open past this date counts as overdue on the dashboard."
        >
          <input
            id="case-due"
            name="dueOn"
            type="date"
            defaultValue={current?.dueOn ?? ""}
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="Summary (optional)" htmlFor="case-summary">
        <textarea
          id="case-summary"
          name="summary"
          rows={4}
          defaultValue={current?.summary ?? ""}
          className={inputClass}
          maxLength={4000}
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-2 rounded bg-brand px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Save className="h-4 w-4" aria-hidden />
        {pending ? "Saving..." : current ? "Save changes" : "Open case"}
      </button>
    </form>
  );
}
