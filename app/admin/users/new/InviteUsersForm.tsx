/**
 * @file Bulk participant email invitation form for the Admin Users section.
 */

"use client";

import React, { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import {
  createAdminUserInvitations,
  type InvitationBatchResult,
} from "@/app/actions/admin-users";
import {
  MAX_INVITES_PER_BATCH,
  parseEmailList,
  type InviteStatus,
} from "@/lib/email-list";

// Tailwind utility classes kept contiguous on a single line (>80 cols).
const INPUT_CLASS =
  "w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500";

interface InviteResultStyle {
  label: string;
  className: string;
  icon: React.ElementType;
}

const RESULT_STYLES: Record<InviteStatus, InviteResultStyle> = {
  invited: {
    label: "Invitation sent",
    className: "text-emerald-700",
    icon: CheckCircle2,
  },
  already_member: {
    label: "Already a member",
    className: "text-slate-500",
    icon: MinusCircle,
  },
  failed: { label: "Failed", className: "text-rose-700", icon: XCircle },
};

export interface InviteUsersFormProps {
  departments: Array<{ id: string; name: string }>;
}

/**
 * Bulk invitation form: pasted emails plus an optional batch department.
 *
 * @param props - Available departments for pre-assignment.
 * @returns Rendered invitation batch form and result summary.
 */
export function InviteUsersForm({
  departments,
}: InviteUsersFormProps): React.JSX.Element {
  const [emails, setEmails] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [outcome, setOutcome] = useState<InvitationBatchResult | null>(null);
  const [isSending, startSending] = useTransition();

  // Live count so admins see how the paste was parsed before sending
  const { valid, invalid } = parseEmailList(emails);

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    setOutcome(null);
    startSending(async () => {
      const result = await createAdminUserInvitations({
        emails,
        departmentId: departmentId || undefined,
      });
      setOutcome(result);
      // Keep only the addresses that need another attempt
      if (result.results) {
        setEmails(
          result.results
            .filter((item) => item.status === "failed")
            .map((item) => item.email)
            .join("\n"),
        );
      }
    });
  };

  const counts = outcome?.results?.reduce<Record<InviteStatus, number>>(
    (acc, item) => ({ ...acc, [item.status]: acc[item.status] + 1 }),
    { invited: 0, already_member: 0, failed: 0 },
  );

  return (
    <div className="space-y-6 max-w-2xl">
      <form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1.5">
            Email addresses
          </span>
          <textarea
            required
            rows={8}
            value={emails}
            onChange={(event) => setEmails(event.target.value)}
            placeholder={"jane.doe@city.gov\njohn.smith@city.gov"}
            className={`${INPUT_CLASS} font-mono`}
          />
          <span className="block text-xs text-slate-500 mt-1.5">
            Separate with commas, spaces, or new lines. {valid.length} valid
            {invalid.length > 0 && (
              <span className="text-rose-600">
                {" "}
                · {invalid.length} not recognised:{" "}
                {invalid.slice(0, 3).join(", ")}
                {invalid.length > 3 && "…"}
              </span>
            )}
            {valid.length > MAX_INVITES_PER_BATCH && (
              <span className="text-rose-600">
                {" "}
                · limit is {MAX_INVITES_PER_BATCH} per batch
              </span>
            )}
          </span>
        </label>

        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1.5">
            Department (optional)
          </span>
          <select
            value={departmentId}
            onChange={(event) => setDepartmentId(event.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">Let each person choose during onboarding</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <span className="block text-xs text-slate-500 mt-1.5">
            Applies to everyone in this batch. Invite each department separately
            to assign different ones.
          </span>
        </label>

        {/* Tailwind utility classes kept contiguous on a single line. */}
        <button
          type="submit"
          disabled={
            isSending ||
            valid.length === 0 ||
            valid.length > MAX_INVITES_PER_BATCH
          }
          className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
        >
          {isSending
            ? `Sending ${valid.length} invitation` +
              `${valid.length === 1 ? "" : "s"}...`
            : `Send ${valid.length || ""} Invitation` +
              `${valid.length === 1 ? "" : "s"}`}
        </button>
      </form>

      {outcome?.error && (
        <p className="flex items-center gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-4 py-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {outcome.error}
        </p>
      )}

      {outcome?.results && counts && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 text-sm text-slate-700">
            <strong className="text-slate-900">{counts.invited}</strong> sent ·{" "}
            <strong className="text-slate-900">
              {counts.already_member}
            </strong>{" "}
            already members ·{" "}
            <strong
              className={counts.failed ? "text-rose-700" : "text-slate-900"}
            >
              {counts.failed}
            </strong>{" "}
            failed
            {counts.failed > 0 && (
              <span className="text-slate-500">
                {" "}
                (left in the box above to retry)
              </span>
            )}
          </div>
          <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {outcome.results.map((inviteResult) => {
              const style = RESULT_STYLES[inviteResult.status];
              const Icon = style.icon;
              return (
                // Tailwind utility lines kept contiguous.
                <li key={inviteResult.email} className="px-5 py-2.5 flex items-start justify-between gap-3 text-sm">
                  <span className="font-mono text-slate-800 break-all">
                    {inviteResult.email}
                  </span>
                  <span
                    className={`flex items-center gap-1.5 shrink-0 ${style.className}`}
                  >
                    <Icon className="w-4 h-4" />
                    {inviteResult.error ?? style.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
