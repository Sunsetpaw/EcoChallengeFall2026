"use client";

/**
 * @file components/layout/AdminTopBar.tsx
 * @description Sticky top header bar for the Admin Console displaying role
 *   mode, signed-in user badge, account controls, and dashboard return link.
 */

import React from "react";
import Link from "next/link";
import { UserButton, useUser } from "@clerk/nextjs";
import { ArrowLeft } from "lucide-react";

interface AdminTopBarProps {
  readonly isSuperAdmin: boolean;
}

/**
 * Renders the top navigation bar for all /admin routes, including a return
 * button back to the general participant dashboard (/dashboard).
 *
 * @param props - Component props indicating SuperAdmin privilege status.
 * @returns React JSX element for the admin top bar.
 */
export function AdminTopBar({
  isSuperAdmin,
}: AdminTopBarProps): React.JSX.Element {
  const { user } = useUser();
  const displayName =
    user?.fullName ||
    user?.primaryEmailAddress?.emailAddress ||
    "Admin";

  return (
    <header
      // Long Tailwind utility class string kept contiguous for readability.
      className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-10"
    >
      <div className="flex items-center gap-3">
        <h2 className="text-base font-semibold text-slate-800">
          {isSuperAdmin ? "SuperAdmin Console" : "Admin Console"}
        </h2>
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>User Dashboard</span>
        </Link>

        <div className="flex items-center gap-2 text-sm text-slate-600">
          <span className="hidden sm:inline font-medium text-slate-900">
            {displayName}
          </span>
          {isSuperAdmin ? (
            <span className="bg-purple-100 text-purple-800 ring-1 ring-purple-200 text-xs px-2 py-0.5 rounded-full font-semibold">
              SuperAdmin
            </span>
          ) : (
            <span className="bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded-full font-medium">
              Admin
            </span>
          )}
        </div>
        <UserButton />
      </div>
    </header>
  );
}
