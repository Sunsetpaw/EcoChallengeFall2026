/**
 * @file Evergreen `/join` invitation request page supporting optional `?code=`
 *   and `&dept=` challenge pre-fills.
 */

import React from "react";
import Image from "next/image";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { isJoinable } from "@/lib/challenge-logging";
import { JoinForm } from "./JoinForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Join GreenStep",
  description:
    "Request your invitation to the GreenStep sustainability challenge.",
};

export interface JoinPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default async function JoinPage({
  searchParams,
}: JoinPageProps): Promise<React.JSX.Element> {
  const params = await searchParams;
  const code =
    typeof params.code === "string" ? params.code.trim().toUpperCase() : "";
  const dept = typeof params.dept === "string" ? params.dept : "";

  // Signed-in users join from the dashboard Join Challenge modal
  const { userId } = await auth();
  if (userId) {
    redirect(
      code ? `/dashboard?code=${encodeURIComponent(code)}` : "/dashboard",
    );
  }

  const [departments, challenge] = await Promise.all([
    db.department.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    code
      ? db.challenge.findUnique({
          where: { code },
          select: {
            id: true,
            name: true,
            status: true,
            endDate: true,
            departmentId: true,
          },
        })
      : null,
  ]);
  const invitedChallenge =
    challenge && isJoinable(challenge) ? challenge : null;
  const defaultDepartmentId =
    [dept, invitedChallenge?.departmentId].find(
      (id) => id && departments.some((department) => department.id === id),
    ) ?? "";

  return (
    // Tailwind utility classes kept contiguous on single lines (>80 cols).
    <main className="flex min-h-screen items-center justify-center bg-[#f5f5f3] px-4 py-8">
      <div className="w-full max-w-[440px] rounded-[32px] border border-[#ececea] bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <Image
            src="/icons/logo.png"
            alt="GreenStep logo"
            width={40}
            height={40}
            className="rounded-xl"
          />
          <span className="text-[18px] font-bold text-[#111827]">
            GreenStep
          </span>
        </div>
        <h1 className="mt-6 text-[26px] font-bold leading-tight text-[#111827]">
          {invitedChallenge
            ? `Join ${invitedChallenge.name}`
            : "Join the challenge"}
        </h1>
        <p className="mt-2 text-[15px] text-[#6b7280]">
          Enter your work email and department. We&apos;ll email you a link to
          create your account.
        </p>
        {code && !invitedChallenge && (
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
            This challenge invite has ended or isn&apos;t valid. You can still
            join GreenStep below.
          </p>
        )}
        <JoinForm
          departments={departments}
          defaultDepartmentId={defaultDepartmentId}
          challenge={
            invitedChallenge
              ? { code, name: invitedChallenge.name }
              : null
          }
        />
      </div>
    </main>
  );
}
