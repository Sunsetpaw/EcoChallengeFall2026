/**
 * @file lib/authz.ts
 * @description Role-based authorization helpers reading live Clerk metadata
 *   and verified SUPERADMIN_EMAILS fallbacks for admin/SuperAdmin checks.
 */

import { cache } from "react";
import {
  currentUser as fetchCurrentUser,
  type User,
} from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

// Clerk's currentUser() makes a network call every time; cache() dedupes it
// within one request so role updates apply on the very next request.
const currentUser = cache(fetchCurrentUser);

// Clerk publicMetadata.role values that grant console access.
export const CLERK_ADMIN_ROLE = "admin";
export const CLERK_SUPERADMIN_ROLE = "superadmin";

/**
 * Parses comma-separated SuperAdmin emails configured in SUPERADMIN_EMAILS.
 *
 * @returns Normalized lowercase email strings.
 */
export function getEnvSuperAdminEmails(): string[] {
  return (process.env.SUPERADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Checks whether an email address matches the SUPERADMIN_EMAILS allowlist.
 *
 * @param email - Candidate email address to test.
 * @returns True if listed in SUPERADMIN_EMAILS.
 */
export function isEnvSuperAdminEmail(
  email: string | null | undefined,
): boolean {
  return !!email && getEnvSuperAdminEmails().includes(email.toLowerCase());
}

// Only verified addresses count: unverified Clerk addresses could let a user
// claim SuperAdmin by adding an unverified email to their own profile.
function userEmails(user: User): string[] {
  return user.emailAddresses
    .filter((emailRecord) => emailRecord.verification?.status === "verified")
    .map((emailRecord) => emailRecord.emailAddress);
}

/**
 * Evaluates whether a Clerk user possesses SuperAdmin privileges via
 * metadata role or verified email match in SUPERADMIN_EMAILS.
 *
 * @param user - Clerk User instance or null.
 * @returns Boolean indicating SuperAdmin eligibility.
 */
export function isSuperAdminUser(user: User | null): boolean {
  if (!user) return false;
  return (
    user.publicMetadata?.role === CLERK_SUPERADMIN_ROLE ||
    userEmails(user).some(isEnvSuperAdminEmail)
  );
}

/**
 * Evaluates whether a Clerk user possesses Admin privileges via metadata role
 * or inherited SuperAdmin privileges.
 *
 * @param user - Clerk User instance or null.
 * @returns Boolean indicating Admin eligibility.
 */
export function isAdminUser(user: User | null): boolean {
  if (!user) return false;
  return (
    user.publicMetadata?.role === CLERK_ADMIN_ROLE || isSuperAdminUser(user)
  );
}

/**
 * Checks if the active request belongs to an Admin or SuperAdmin.
 *
 * @returns Promise resolving to true when authorized for Admin Console access.
 */
export async function isCurrentUserAdmin(): Promise<boolean> {
  return isAdminUser(await currentUser());
}

/**
 * Checks if the active request belongs to a SuperAdmin.
 *
 * @returns Promise resolving to true when SuperAdmin privileges are present.
 */
export async function isCurrentUserSuperAdmin(): Promise<boolean> {
  return isSuperAdminUser(await currentUser());
}

/**
 * Enforces Admin authentication on Server Components and Server Actions,
 * redirecting unauthenticated or unauthorized users cleanly.
 *
 * @returns Authenticated Clerk User authorized for admin operations.
 */
export async function requireAdmin(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (!isAdminUser(user)) redirect("/admin/unauthorized");
  return user;
}

/**
 * Guards permanent, structural deletions (challenges, departments, teams,
 * user accounts).
 *
 * @returns The signed-in Clerk user, confirmed to be a SuperAdmin.
 * @throws {Error} "Unauthorized" if unauthenticated; "Forbidden: ..." if not
 *   a SuperAdmin.
 */
export async function requireSuperAdmin(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new Error("Unauthorized");
  if (!isSuperAdminUser(user)) {
    throw new Error(
      "Forbidden: only SuperAdmins can permanently delete records",
    );
  }
  return user;
}
