/**
 * @file Admin Console route to create a new campus department/group.
 */

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { ArrowLeft, CheckCircle2, Building2 } from "lucide-react";
import {
  createDepartment,
  type DepartmentListItem,
} from "@/app/actions/admin-groups";

// Tailwind utility classes kept contiguous on a single line (>80 cols).
const INPUT_CLASS =
  "w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-colors";

interface CreatedDepartmentSummary {
  id: string;
  name: string;
  description: string | null;
}

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function CreateGroupPage(): React.JSX.Element {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [createdDepartment, setCreatedDepartment] = useState<
    DepartmentListItem | CreatedDepartmentSummary | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedDesc = description.trim();

    if (!trimmedName) {
      setError("Please provide a department or group name.");
      return;
    }
    if (!trimmedDesc) {
      setError("Please provide a brief description.");
      return;
    }

    try {
      setIsSubmitting(true);
      const result = await createDepartment({
        name: trimmedName,
        description: trimmedDesc,
      });
      if (result.error || !result.department) {
        setError(result.error ?? "Failed to create department.");
        return;
      }
      setCreatedDepartment(result.department);
    } catch (err) {
      unstable_rethrow(err);
      console.error("Error creating department:", err);
      setError(
        err instanceof Error ? err.message : "Failed to create department.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setName("");
    setDescription("");
    setCreatedDepartment(null);
    setError(null);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/admin/groups"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Departments
      </Link>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Create Department / Group
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Set up a new campus department or organizational unit in the
          PostgreSQL database.
        </p>
      </div>

      {createdDepartment ? (
        <div className="bg-white border border-emerald-200 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Department Created Successfully
              </h2>
              <p className="text-sm text-slate-500">
                Persisted to Neon database. This department is now available for
                participant enrollment and challenge assignments.
              </p>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 text-sm space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">
                Department Name:
              </span>
              <span className="font-semibold text-slate-900">
                {createdDepartment.name}
              </span>
            </div>
            {createdDepartment.description && (
              <div className="pt-2 text-xs text-slate-500 border-t border-slate-200">
                {createdDepartment.description}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Link
              href="/admin/groups"
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors shadow-sm"
            >
              View All Departments
            </Link>
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Create Another Department
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-sm"
        >
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="dept-name" className="block text-sm font-medium text-slate-700">
              Department / Group Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="dept-name"
              type="text"
              required
              placeholder="e.g. Environmental Analysis Bureau"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="dept-desc"
              className="block text-sm font-medium text-slate-700"
            >
              Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="dept-desc"
              rows={4}
              required
              placeholder="Describe the department's sustainability scope..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Link
              href="/admin/groups"
              className="px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
            >
              <Building2 className="w-4 h-4" />
              {isSubmitting ? "Saving..." : "Save Department"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
