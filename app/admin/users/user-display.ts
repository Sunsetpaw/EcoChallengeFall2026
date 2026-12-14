/**
 * @file Shared labels, badge Tailwind styles, and date/initial formatters for
 *   the Admin Users directory and detail pages.
 */

import type { ActionCategory, UserRole, UserStatus } from "@prisma/client";

export const ROLE_OPTIONS: UserRole[] = [
  "SUPERADMIN",
  "ADMIN",
  "GENERAL_USER",
];
// DEACTIVATED is not shown: deactivation is scoped per challenge
// (UserChallenge.deactivatedAt).
export const STATUS_OPTIONS: UserStatus[] = ["ACTIVE", "INVITED"];

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPERADMIN: "SuperAdmin",
  ADMIN: "Admin",
  GENERAL_USER: "General User",
};

export const STATUS_LABELS: Record<UserStatus, string> = {
  ACTIVE: "Active",
  DEACTIVATED: "Deactivated",
  INVITED: "Invited",
};

export const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  SUPERADMIN: "bg-purple-50 text-purple-700 ring-purple-200",
  ADMIN: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  GENERAL_USER: "bg-slate-100 text-slate-700 ring-slate-200",
};

export const STATUS_BADGE_STYLES: Record<UserStatus, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  DEACTIVATED: "bg-rose-50 text-rose-700 ring-rose-200",
  INVITED: "bg-sky-50 text-sky-700 ring-sky-200",
};

export const CATEGORY_LABELS: Record<ActionCategory, string> = {
  TRANSPORT: "Transport",
  WATER: "Water",
  ENERGY: "Energy",
  RECYCLING: "Recycling",
  FOOD: "Food",
};

/**
 * Formats a Date or ISO timestamp as a short calendar date string.
 *
 * @param date - Input Date object, ISO string, or null.
 * @returns Short US date string (e.g. "Nov 12, 2026") or em-dash.
 */
export function formatDate(date: Date | string | null): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Formats a Date or ISO timestamp with calendar date and 12-hour time.
 *
 * @param date - Input Date object, ISO string, or null.
 * @returns Localized date-time string or em-dash.
 */
export function formatDateTime(date: Date | string | null): string {
  if (!date) return "—";
  return new Date(date).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Computes up to two uppercase initials from a user's display name.
 *
 * @param name - Full display name.
 * @returns Up to two uppercase initials.
 */
export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
