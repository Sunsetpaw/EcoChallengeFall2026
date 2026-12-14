"use client";

/**
 * @file components/layout/AdminSidebar.tsx
 * @description Persistent left navigation sidebar for the Admin Console,
 *   providing links to admin workflows and a return link to /dashboard.
 */

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  LayoutDashboard,
  Calendar,
  Building2,
  Users,
  BarChart3,
  LayoutTemplate,
  ListChecks,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Challenges", href: "/admin/challenges", icon: Calendar },
  { label: "Action Catalog", href: "/admin/actions", icon: ListChecks },
  { label: "Templates", href: "/admin/templates", icon: LayoutTemplate },
  { label: "Groups", href: "/admin/groups", icon: Building2 },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Reports", href: "/admin/reports", icon: BarChart3 },
];

/**
 * Renders the sidebar navigation menu for the GreenStep Admin Console.
 *
 * @returns React JSX element for the admin sidebar.
 */
export function AdminSidebar(): React.JSX.Element {
  const pathname = usePathname();

  return (
    // Long Tailwind utility class strings remain single-line for clarity.
    <aside className="w-60 bg-white border-r border-slate-200 min-h-screen flex flex-col shrink-0">
      <div className="h-16 flex items-center px-6 border-b border-slate-200 gap-2.5">
        <Image
          src="/GreenStep.png"
          alt="GreenStep"
          width={28}
          height={28}
          className="w-7 h-7 rounded-lg object-contain"
        />
        <span className="font-bold text-lg text-slate-900 tracking-tight">
          GreenStep Admin
        </span>
      </div>

      <nav className="p-3 space-y-1 flex-1">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/admin" && pathname.startsWith(item.href));
          const Icon = item.icon;
          const iconClass = isActive ? "text-emerald-600" : "text-slate-400";
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-emerald-50 text-emerald-700 font-semibold"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className={`w-4 h-4 ${iconClass}`} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-100 space-y-2">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to User Dashboard</span>
        </Link>
        <p className="px-3 text-xs text-slate-400">GreenStep Admin Console</p>
      </div>
    </aside>
  );
}