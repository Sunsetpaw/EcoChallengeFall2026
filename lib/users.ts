/**
 * @file lib/users.ts
 * @description Server-side user sync helper extracting Clerk-to-DB lookup
 *   from app/(dashboard)/dashboard/page.tsx (code_guidelines.md §4).
 */

import type { User } from "@clerk/nextjs/server";
import { Prisma, UserStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { GLOBAL_CHALLENGE_ID } from "@/lib/constants";

export const DASHBOARD_USER_INCLUDE = {
  teams: {
    include: { team: { select: { id: true, challengeId: true } } },
  },
  challenges: {
    where: { challengeId: GLOBAL_CHALLENGE_ID },
    select: { id: true },
  },
} as const;

// Derived Prisma payload type cannot be expressed as a static interface.
export type DashboardDbUser = Prisma.UserGetPayload<{
  include: typeof DASHBOARD_USER_INCLUDE;
}>;

/**
 * Resolves the database User row for an authenticated Clerk user, linking any
 * pre-invited row by email or creating a fresh record when needed.
 *
 * @param clerkUser - Authenticated Clerk user entity.
 * @param primaryEmail - Resolved primary email address for the user.
 * @returns Synchronized Prisma User record with teams and global enrollment.
 */
export async function resolveOrCreateDashboardUser(
  clerkUser: User,
  primaryEmail: string,
): Promise<DashboardDbUser> {
  const existingByClerkId = await db.user.findUnique({
    where: { clerkId: clerkUser.id },
    include: DASHBOARD_USER_INCLUDE,
  });

  const targetName = clerkUser.firstName || "User";

  if (existingByClerkId) {
    const profileChanged =
      existingByClerkId.email !== primaryEmail ||
      existingByClerkId.name !== targetName;
    if (!profileChanged) {
      return existingByClerkId;
    }
    return db.user.update({
      where: { id: existingByClerkId.id },
      data: { email: primaryEmail, name: targetName },
      include: DASHBOARD_USER_INCLUDE,
    });
  }

  const existingByEmail = await db.user.findUnique({
    where: { email: primaryEmail },
    include: DASHBOARD_USER_INCLUDE,
  });

  // Pre-created rows (bulk invites, /join) already hold department/challenge
  // bindings; linking here attaches Clerk ID and activates invited users.
  if (existingByEmail) {
    return db.user.update({
      where: { id: existingByEmail.id },
      data: {
        clerkId: clerkUser.id,
        email: primaryEmail,
        name: targetName,
        ...(existingByEmail.status === UserStatus.INVITED && {
          status: UserStatus.ACTIVE,
        }),
      },
      include: DASHBOARD_USER_INCLUDE,
    });
  }

  return db.user.create({
    data: {
      clerkId: clerkUser.id,
      email: primaryEmail,
      name: targetName,
    },
    include: DASHBOARD_USER_INCLUDE,
  });
}
