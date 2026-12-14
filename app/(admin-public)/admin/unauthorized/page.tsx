/**
 * @file Public 403 unauthorized landing page shown when non-admin users try
 *   to access the Admin Console.
 */

import React from "react";
import Link from "next/link";

export const metadata = {
  title: "Access Denied | GreenStep",
};

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function AdminUnauthorizedPage(): React.JSX.Element {
  return (
    // Tailwind utility classes kept contiguous on single lines (>80 cols).
    <main className="flex min-h-screen items-center justify-center bg-[#f5f5f3] px-6 py-10">
      <div className="w-full max-w-[560px] rounded-[32px] border border-[#ececea] bg-white p-8 text-center shadow-sm">
        <p className="text-[12px] font-bold uppercase tracking-[0.24em] text-[#9ca3af]">
          403 · Admin Access Required
        </p>
        <h1 className="mt-3 text-[28px] font-bold text-[#111827]">
          You do not have access to this page.
        </h1>
        <p className="mt-3 text-[15px] text-[#6b7280]">
          The admin console is only available to accounts with administrator
          privileges. If you think this is a mistake, contact your challenge
          administrator.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex rounded-full bg-[#0b5d1e] px-5 py-3 text-[14px] font-bold text-white"
        >
          Back to Dashboard
        </Link>
      </div>
    </main>
  );
}
