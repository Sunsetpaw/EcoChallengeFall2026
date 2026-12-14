/**
 * @file Server action exposing whether the current admin viewer is a
 *   SuperAdmin for conditional UI controls.
 */

"use server";

import { isCurrentUserSuperAdmin } from "@/lib/authz";

/**
 * Reports whether the signed-in viewer is a SuperAdmin, for client components
 * that need to hide SuperAdmin-only controls (e.g. delete buttons).
 *
 * @returns True when the viewer is a SuperAdmin via Clerk or SUPERADMIN_EMAILS.
 *
 * Intent: SUPERADMIN_EMAILS is server-only, so the client cannot derive this
 * alone. This only drives visibility; Server Actions enforce access itself.
 */
export async function getViewerIsSuperAdmin(): Promise<boolean> {
  return isCurrentUserSuperAdmin();
}
