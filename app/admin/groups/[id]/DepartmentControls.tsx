/**
 * @file Interactive controls for editing a department, adding members, and
 *   removing members inside the Admin Group Detail page.
 */

"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, UserMinus, UserPlus } from "lucide-react";
import {
  setDepartmentMember,
  updateDepartment,
} from "@/app/actions/admin-groups";
import { ConfirmActionButton } from "@/components/admin/ConfirmActionButton";

// Tailwind utility classes kept contiguous on a single line (>80 cols).
const INPUT_CLASS =
  "w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500";

export interface EditDepartmentFormProps {
  id: string;
  name: string;
  description: string | null;
}

/**
 * Inline editor for a department's name and description.
 *
 * @param props - Department ID and current name/description values.
 * @returns Toggle button or inline edit form.
 */
export function EditDepartmentForm(
  props: EditDepartmentFormProps,
): React.JSX.Element {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(props.name);
  const [description, setDescription] = useState(props.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 transition-colors"
      >
        <Pencil className="w-3.5 h-3.5" />
        Edit Department
      </button>
    );
  }

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateDepartment(props.id, { name, description });
      if (result.error) return setError(result.error);
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <form onSubmit={save} className="w-full bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
      <label className="block">
        <span className="block text-sm font-medium text-slate-700 mb-1.5">
          Department Name
        </span>
        <input
          className={INPUT_CLASS}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </label>
      <label className="block">
        <span className="block text-sm font-medium text-slate-700 mb-1.5">
          Description
        </span>
        <textarea
          className={INPUT_CLASS}
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={isPending}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {isPending ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </form>
  );
}

export interface AddMemberFormProps {
  departmentId: string;
  candidates: Array<{
    id: string;
    name: string | null;
    email: string | null;
  }>;
}

/**
 * Picker adding an existing user to the department.
 *
 * @param props - Target department ID and eligible user candidates.
 * @returns Member picker form.
 */
export function AddMemberForm(props: AddMemberFormProps): React.JSX.Element {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const add = (event: React.FormEvent): void => {
    event.preventDefault();
    if (!userId) return;
    setError(null);
    startTransition(async () => {
      const result = await setDepartmentMember(
        props.departmentId,
        userId,
        true,
      );
      if (result.error) return setError(result.error);
      setUserId("");
      router.refresh();
    });
  };

  return (
    <form onSubmit={add} className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <select
          aria-label="User to add"
          className={`${INPUT_CLASS} py-1.5 text-xs max-w-xs`}
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
        >
          <option value="">Add a member...</option>
          {props.candidates.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name || "Unnamed"} ({u.email})
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!userId || isPending}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
        >
          <UserPlus className="w-3.5 h-3.5" />
          {isPending ? "Adding..." : "Add"}
        </button>
      </div>
      {error && <span className="text-[11px] text-rose-600">{error}</span>}
    </form>
  );
}

export interface RemoveMemberButtonProps {
  departmentId: string;
  departmentName: string;
  userId: string;
  userName: string;
}

/**
 * Confirmation button removing a user from the current department.
 *
 * @param props - Department and target member identifiers.
 * @returns Confirmation action button.
 */
export function RemoveMemberButton(
  props: RemoveMemberButtonProps,
): React.JSX.Element {
  return (
    <ConfirmActionButton
      label="Remove"
      icon={UserMinus}
      title="Remove from department?"
      subtitle="Their account and points are kept"
      description={
        <p>
          <strong className="text-slate-900">{props.userName}</strong> will no
          longer be listed under{" "}
          <strong className="text-slate-900">{props.departmentName}</strong>.
          You can add them back anytime.
        </p>
      }
      confirmLabel="Remove"
      pendingLabel="Removing..."
      tone="warning"
      action={setDepartmentMember.bind(
        null,
        props.departmentId,
        props.userId,
        false,
      )}
    />
  );
}
