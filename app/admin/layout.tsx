/**
 * @file Shared Admin Console layout wrapping sidebar, top navigation, and
 *   privilege-level indicator banner for Admins and SuperAdmins.
 */

import React from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminTopBar } from "@/components/layout/AdminTopBar";
import { isCurrentUserSuperAdmin, requireAdmin } from "@/lib/authz";

export const metadata = {
  title: "Admin Console | GreenStep",
  description: "GreenStep sustainability challenge management console",
};

export interface AdminLayoutProps {
  children: React.ReactNode;
}

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default async function AdminLayout({
  children,
}: AdminLayoutProps): Promise<React.JSX.Element> {
  await requireAdmin();
  const isSuperAdmin = await isCurrentUserSuperAdmin();

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <AdminTopBar isSuperAdmin={isSuperAdmin} />
        <RoleBanner isSuperAdmin={isSuperAdmin} />
        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

/**
 * Renders an informational banner indicating active Admin vs SuperAdmin scope.
 *
 * @param props - Privilege flag controlling copy and banner styling.
 * @returns Privilege indicator banner element.
 */
function RoleBanner({
  isSuperAdmin,
}: {
  isSuperAdmin: boolean;
}): React.JSX.Element {
  if (isSuperAdmin) {
    return (
      // Tailwind utility classes kept contiguous on single lines (>80 cols).
      <div className="flex items-center gap-2 px-6 py-2 bg-purple-50 border-b border-purple-200 text-sm text-purple-800">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>
          <strong className="font-semibold">SuperAdmin mode.</strong> You can
          permanently delete records and grant any role. Deletions cannot be
          undone.
        </span>
      </div>
    );
  }

  return (
    // Tailwind utility classes kept contiguous on single lines (>80 cols).
    <div className="flex items-center gap-2 px-6 py-2 bg-emerald-50 border-b border-emerald-200 text-sm text-emerald-800">
      <ShieldCheck className="w-4 h-4 shrink-0" />
      <span>
        <strong className="font-semibold">Admin mode.</strong> You can create,
        edit, archive, and deactivate. Permanent deletions require a SuperAdmin.
      </span>
    </div>
  );
}
