"use client";

import { CheckCircle2, ShieldCheck, ShieldOff } from "lucide-react";
import { useActionState } from "react";
import { ConfirmButton } from "@/components/ConfirmDialog";
import { adminDisableMfa, type UsersState } from "./actions";

const initialState: UsersState = { error: null };

/**
 * Switches off a user's two-factor authentication, for someone who has lost
 * the authenticator they enrolled and cannot clear it themselves.
 */
export function AdminMfaCard({
  userId,
  name,
  enabled,
}: {
  userId: string;
  name: string;
  /** null when the factor list could not be read. */
  enabled: boolean | null;
}) {
  const [state, formAction, pending] = useActionState(
    adminDisableMfa,
    initialState,
  );

  return (
    <div className="max-w-md rounded-lg border border-line bg-white p-7">
      <h2 className="text-lg font-bold text-navy">
        Two-factor authentication
      </h2>
      <p className="mt-1 text-sm text-slate-body">
        Switch this off when {name} has lost the authenticator they enrolled.
        Their next sign-in needs only their password, and they can set it up
        again from their profile.
      </p>

      {state.error ? (
        <p
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p
          className="mt-4 flex items-center gap-2 rounded-md border border-brand/30 bg-mist px-4 py-3 text-sm text-brand-dark"
          role="status"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
          {state.success}
        </p>
      ) : null}

      <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-navy">
        <ShieldCheck
          className={`h-5 w-5 ${enabled ? "text-brand" : "text-slate-body"}`}
          aria-hidden
        />
        {enabled === null
          ? "Status unavailable just now"
          : enabled
            ? "Enabled with an authenticator app"
            : "Not set up"}
      </p>

      {enabled === false || state.success ? null : (
        <form action={formAction} className="mt-5">
          <input type="hidden" name="userId" value={userId} />
          <ConfirmButton
            dialog={{
              tone: "danger",
              title: `Switch off two-factor authentication for ${name}?`,
              message: `${name} will sign in with their password alone until they enroll an authenticator again. Any session they currently have open is ended. They will be notified.`,
              confirmLabel: "Switch it off",
            }}
            disabled={pending}
            className="inline-flex items-center gap-2 rounded border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldOff className="h-4 w-4" aria-hidden />
            {pending ? "Switching off..." : "Switch off two-factor"}
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
