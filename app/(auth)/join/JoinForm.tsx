/**
 * @file Client form handling public `/join` email invitation requests and
 *   already-member sign-in prompts.
 */

"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import {
  requestJoinInvitation,
  type JoinRequestResult,
} from "@/app/actions/join";

// Tailwind utility classes kept contiguous on a single line (>80 cols).
const FIELD_CLASS =
  "w-full h-12 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-4 " +
  "text-[14px] text-[#111827] outline-none focus:border-[#0b5d1e]";

export interface JoinFormProps {
  departments: Array<{ id: string; name: string }>;
  defaultDepartmentId: string;
  // Set when the visitor came from a valid challenge invite link
  challenge: { code: string; name: string } | null;
}

/**
 * Interactive invitation request form for unauthenticated challenge visitors.
 *
 * @param props - Available departments, preselected department, and challenge.
 * @returns Rendered invitation form or confirmation state.
 */
export function JoinForm({
  departments,
  defaultDepartmentId,
  challenge,
}: JoinFormProps): React.JSX.Element {
  const [email, setEmail] = useState("");
  const [departmentId, setDepartmentId] = useState(defaultDepartmentId);
  const [result, setResult] = useState<JoinRequestResult | null>(null);
  const [isPending, startTransition] = useTransition();

  // Existing members sign in and land on Join Challenge with code pre-filled
  const redirectTarget = challenge
    ? encodeURIComponent(`/dashboard?code=${challenge.code}`)
    : "";
  const signInHref = challenge
    ? `/sign-in?redirect_url=${redirectTarget}`
    : "/sign-in";

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    setResult(null);
    startTransition(async () => {
      const outcome = await requestJoinInvitation({
        email,
        departmentId,
        challengeCode: challenge?.code,
      });
      setResult(outcome);
    });
  };

  if (result?.status === "invited") {
    return (
      <div className="mt-6 rounded-2xl bg-[#ecf7ef] p-5 text-center">
        <MailCheck className="mx-auto h-8 w-8 text-[#0b5d1e]" />
        <p className="mt-3 text-[15px] font-semibold text-[#111827]">
          Check your inbox
        </p>
        <p className="mt-1 text-[14px] text-[#4b5563]">
          We sent an invitation to <strong>{email.trim()}</strong>. Open it to
          create your account.
          {challenge && <> You&apos;ll already be in {challenge.name}.</>}
        </p>
      </div>
    );
  }

  if (result?.status === "already_member") {
    return (
      <div className="mt-6 rounded-2xl bg-[#f3f4f6] p-5 text-center">
        <p className="text-[15px] font-semibold text-[#111827]">
          You already have an account
        </p>
        {/* Tailwind utility classes kept contiguous on a single line. */}
        <Link
          href={signInHref}
          className="mt-4 inline-flex rounded-full bg-[#0b5d1e] px-5 py-3 text-[14px] font-bold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label className="block">
        {/* Tailwind utility classes kept contiguous on a single line. */}
        <span className="mb-1.5 block text-[13px] font-medium text-[#374151]">
          Work email
        </span>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@city.gov"
          className={FIELD_CLASS}
        />
      </label>
      <label className="block">
        {/* Tailwind utility classes kept contiguous on a single line. */}
        <span className="mb-1.5 block text-[13px] font-medium text-[#374151]">
          Department
        </span>
        <select
          required
          value={departmentId}
          onChange={(event) => setDepartmentId(event.target.value)}
          className={FIELD_CLASS}
        >
          <option value="" disabled>
            Select your department
          </option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      </label>

      {result?.error && (
        <p className="text-[13px] font-medium text-[#b91c1c]">
          {result.error}
        </p>
      )}

      {/* Tailwind utility classes kept contiguous on a single line. */}
      <button
        type="submit"
        disabled={isPending}
        className="h-12 w-full rounded-full bg-[#0b5d1e] text-[15px] font-bold text-white disabled:opacity-60"
      >
        {isPending ? "Sending..." : "Send my invitation"}
      </button>
      <p className="text-center text-[13px] text-[#6b7280]">
        Already have an account?{" "}
        <Link href={signInHref} className="font-semibold text-[#0b5d1e]">
          Sign in
        </Link>
      </p>
    </form>
  );
}
