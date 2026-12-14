/**
 * @file Server actions for Admin Console user directory listing, profile
 *   details, role mutations, invitations, and SuperAdmin account deletion.
 */

"use server";

import { revalidatePath } from "next/cache";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import {
  ActionCategory,
  Prisma,
  User,
  UserRole,
  UserStatus,
} from "@prisma/client";
import { db } from "@/lib/db";
import {
  MAX_INVITES_PER_BATCH,
  parseEmailList,
  type InviteResult,
} from "@/lib/email-list";
import {
  appUrl,
  inviteParticipants,
  revokePendingInvitations,
} from "@/lib/invitations";
import {
  CLERK_ADMIN_ROLE,
  CLERK_SUPERADMIN_ROLE,
  getEnvSuperAdminEmails,
  isCurrentUserAdmin,
  isCurrentUserSuperAdmin,
  isEnvSuperAdminEmail,
  requireSuperAdmin,
} from "@/lib/authz";

const USERS_PATH = "/admin/users";

export interface AdminUserQueryParams {
  role?: string;
  status?: string;
  departmentId?: string;
  department?: string;
  search?: string;
}

export interface AdminUserListItem {
  id: string;
  name: string;
  email: string;
  department: string | null;
  role: UserRole;
  status: UserStatus;
  streak: number;
  totalPoints: number;
  actionsLogged: number;
  challengesJoined: number;
  joinedAt: Date;
}

export interface AdminUsersResult {
  users: AdminUserListItem[];
  departments: string[];
  roleCounts: Record<UserRole, number>;
  statusCounts: Record<UserStatus, number>;
  total: number;
}

export interface AdminUserChallengePoints {
  challengeId: string;
  challengeName: string;
  points: number;
}

export interface AdminUserTeamSummary {
  id: string;
  name: string;
  challengeName: string | null;
}

export interface AdminUserActionSummary {
  id: string;
  challengeName: string | null;
  actionType: string;
  category: ActionCategory;
  points: number;
  note: string | null;
  date: Date;
}

export interface AdminUserActivityLog {
  id: string;
  action: string;
  details: string | null;
  timestamp: Date;
}

export interface AdminUserDetail {
  id: string;
  name: string;
  email: string;
  department: string | null;
  role: UserRole;
  roleManagedByEnv: boolean;
  status: UserStatus;
  streak: number;
  lastActionDate: Date | null;
  joinedAt: Date;
  lifetimePoints: number;
  challengePoints: AdminUserChallengePoints[];
  teams: AdminUserTeamSummary[];
  actions: AdminUserActionSummary[];
  activityLogs: AdminUserActivityLog[];
}

export interface MutationResult {
  error?: string;
}

export interface InvitationBatchResult {
  error?: string;
  results?: InviteResult[];
  invalid?: string[];
}

export interface DepartmentOption {
  id: string;
  name: string;
}

/**
 * Verifies the active user holds an Admin role and fetches their DB record.
 *
 * @returns The admin's Prisma User record or null if not yet synced.
 */
async function requireAdminActor(): Promise<User | null> {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  if (!(await isCurrentUserAdmin())) throw new Error("Forbidden");
  return db.user.findUnique({ where: { clerkId: userId } });
}

/**
 * Resolves effective role accounting for SUPERADMIN_EMAILS env overrides.
 *
 * @param user - User email and stored database role.
 * @returns Effective UserRole matching console authorization checks.
 */
function effectiveRole(user: { email: string; role: UserRole }): UserRole {
  return isEnvSuperAdminEmail(user.email) ? UserRole.SUPERADMIN : user.role;
}

/**
 * Builds a Prisma filter matching a given effective role.
 *
 * @param role - Target UserRole filter.
 * @returns Prisma UserWhereInput accounting for env-based SuperAdmins.
 */
function roleWhere(role: UserRole): Prisma.UserWhereInput {
  const envEmails = getEnvSuperAdminEmails();
  const emailIn = { in: envEmails, mode: "insensitive" as const };
  if (role === UserRole.SUPERADMIN) {
    return { OR: [{ role }, { email: emailIn }] };
  }
  return { role, NOT: { email: emailIn } };
}

/**
 * Type guard verifying a string corresponds to a Prisma UserRole value.
 *
 * @param value - Candidate role string.
 * @returns True if `value` is a valid UserRole enum member.
 */
function isUserRole(value: string | undefined): value is UserRole {
  return !!value && Object.values(UserRole).includes(value as UserRole);
}

/**
 * Type guard verifying a string corresponds to a Prisma UserStatus value.
 *
 * @param value - Candidate status string.
 * @returns True if `value` is a valid UserStatus enum member.
 */
function isUserStatus(value: string | undefined): value is UserStatus {
  return !!value && Object.values(UserStatus).includes(value as UserStatus);
}

/**
 * Wraps mutation calls so thrown Errors become client-readable `{ error }`.
 *
 * @param fn - Async operation to run.
 * @returns Empty object on success or `{ error }` string.
 */
async function toResult(fn: () => Promise<void>): Promise<MutationResult> {
  try {
    await fn();
    return {};
  } catch (err) {
    console.error(err);
    return {
      error: err instanceof Error ? err.message : "Something went wrong",
    };
  }
}

/**
 * Fetches filtered admin directory users, department names, and tab counts.
 *
 * @param params - Search, department, role, and status filters.
 * @returns User rows plus faceted role and status counts.
 */
export async function getAdminUsers(
  params: AdminUserQueryParams,
): Promise<AdminUsersResult> {
  await requireAdminActor();

  // Base filters exclude role/status so tab counts reflect current search/dept
  const baseFilters: Prisma.UserWhereInput[] = [];
  if (params.departmentId) {
    baseFilters.push({ departmentId: params.departmentId });
  }
  // Department table is not backfilled yet (#35), so check legacy name too
  if (params.department) {
    baseFilters.push({ departmentName: params.department });
  }
  const search = params.search?.trim();
  if (search) {
    baseFilters.push({
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { departmentName: { contains: search, mode: "insensitive" } },
        { department: { name: { contains: search, mode: "insensitive" } } },
      ],
    });
  }

  const filters = [...baseFilters];
  if (isUserRole(params.role)) filters.push(roleWhere(params.role));
  if (isUserStatus(params.status)) filters.push({ status: params.status });

  const [users, pointSums, departmentRows, roleCounts, statusCounts, total] =
    await Promise.all([
      db.user.findMany({
        where: { AND: filters },
        include: {
          department: { select: { id: true, name: true } },
          _count: { select: { challenges: true, actions: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.action.groupBy({ by: ["userId"], _sum: { points: true } }),
      db.user.findMany({
        where: { departmentName: { not: null } },
        distinct: ["departmentName"],
        select: { departmentName: true },
        orderBy: { departmentName: "asc" },
      }),
      Promise.all(
        Object.values(UserRole).map(async (role) => [
          role,
          await db.user.count({
            where: { AND: [...baseFilters, roleWhere(role)] },
          }),
        ] as const),
      ),
      Promise.all(
        Object.values(UserStatus).map(async (status) => [
          status,
          await db.user.count({ where: { AND: [...baseFilters, { status }] } }),
        ] as const),
      ),
      db.user.count({ where: { AND: baseFilters } }),
    ]);

  const pointsByUser = new Map(
    pointSums.map((row) => [row.userId, row._sum.points ?? 0]),
  );

  return {
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      department: user.department?.name ?? user.departmentName,
      role: effectiveRole(user),
      status: user.status,
      streak: user.streak,
      totalPoints: pointsByUser.get(user.id) ?? 0,
      actionsLogged: user._count.actions,
      challengesJoined: user._count.challenges,
      joinedAt: user.createdAt,
    })),
    departments: departmentRows.map((row) => row.departmentName as string),
    roleCounts: Object.fromEntries(roleCounts) as Record<UserRole, number>,
    statusCounts: Object.fromEntries(statusCounts) as Record<
      UserStatus,
      number
    >,
    total,
  };
}

/**
 * Loads full profile metrics, challenge points, teams, actions, and logs for
 * a single participant.
 *
 * @param userId - Database ID of the user.
 * @returns AdminUserDetail payload or null if not found.
 */
export async function getAdminUserDetail(
  userId: string,
): Promise<AdminUserDetail | null> {
  await requireAdminActor();

  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      department: { select: { id: true, name: true } },
      challenges: {
        include: {
          challenge: { select: { id: true, name: true, code: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      actions: {
        // imageUrl holds inline base64 photos (MBs per row), never shown here
        omit: { imageUrl: true },
        include: { challenge: { select: { id: true, name: true } } },
        orderBy: { date: "desc" },
      },
      teams: {
        include: {
          team: {
            select: {
              id: true,
              name: true,
              challenge: { select: { name: true } },
            },
          },
        },
      },
      activityLogs: { orderBy: { timestamp: "desc" } },
    },
  });
  if (!user) return null;

  const [lifetime, perChallenge] = await Promise.all([
    db.action.aggregate({ where: { userId }, _sum: { points: true } }),
    db.action.groupBy({
      by: ["challengeId"],
      where: { userId },
      _sum: { points: true },
    }),
  ]);
  const lifetimePoints = lifetime._sum.points ?? 0;

  // Joined challenges plus any challenge the user logged actions in
  const challengeNames = new Map<string, string>();
  for (const membership of user.challenges) {
    challengeNames.set(membership.challenge.id, membership.challenge.name);
  }
  for (const action of user.actions) {
    if (action.challenge) {
      challengeNames.set(action.challenge.id, action.challenge.name);
    }
  }
  const pointsByChallenge = new Map(
    perChallenge.map((row) => [row.challengeId, row._sum.points ?? 0]),
  );

  const challengePoints = [...challengeNames].map(
    ([challengeId, challengeName]) => ({
      challengeId,
      challengeName,
      points: pointsByChallenge.get(challengeId) ?? 0,
    }),
  );
  const unassignedPoints = pointsByChallenge.get(null) ?? 0;
  if (unassignedPoints > 0) {
    challengePoints.push({
      challengeId: "none",
      challengeName: "No challenge",
      points: unassignedPoints,
    });
  }
  challengePoints.sort((left, right) => right.points - left.points);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    department: user.department?.name ?? user.departmentName,
    role: effectiveRole(user),
    roleManagedByEnv: isEnvSuperAdminEmail(user.email),
    status: user.status,
    streak: user.streak,
    lastActionDate: user.lastActionDate,
    joinedAt: user.createdAt,
    lifetimePoints,
    challengePoints,
    teams: user.teams.map((membership) => ({
      id: membership.team.id,
      name: membership.team.name,
      challengeName: membership.team.challenge?.name ?? null,
    })),
    actions: user.actions.map((action) => ({
      id: action.id,
      challengeName: action.challenge?.name ?? null,
      actionType: action.actionType,
      category: action.category,
      points: action.points,
      note: action.note,
      date: action.date,
    })),
    activityLogs: user.activityLogs.map((log) => ({
      id: log.id,
      action: log.action,
      details: log.details,
      timestamp: log.timestamp,
    })),
  };
}

/**
 * Updates a user's platform role in both Clerk metadata and Neon DB.
 *
 * @param userId - Database user ID.
 * @param role - Target UserRole.
 * @returns Empty object on success or `{ error }` message.
 */
export async function updateUserRole(
  userId: string,
  role: UserRole,
): Promise<MutationResult> {
  return toResult(() => applyUserRole(userId, role));
}

/**
 * Permanently purges a user account: their Clerk login, logged actions
 * (points), enrollments, team memberships, and team requests.
 *
 * @param userId - Database ID of the user to delete.
 * @returns An empty object on success, or `{ error }` with a client message.
 *
 * Intent: SuperAdmin-only. Regular admins deactivate instead, which preserves
 * points contributed to teams and challenges.
 */
export async function deleteUserPermanent(
  userId: string,
): Promise<MutationResult> {
  return toResult(() => applyUserDeletion(userId));
}

/**
 * Sends Clerk invitation emails to a pasted list of addresses and pre-creates
 * pending users in Neon, optionally pre-assigned to a department.
 *
 * @param input - Raw email list string and optional pre-assigned departmentId.
 * @returns Per-address outcomes plus invalid tokens, or `{ error }`.
 *
 * Intent: Any admin may invite (not privileged); invitees join as General
 * Users. Existing members are skipped, and pending invitees receive a fresh
 * email so expired invitations can be renewed cleanly.
 */
export async function createAdminUserInvitations(input: {
  emails: string;
  departmentId?: string;
}): Promise<InvitationBatchResult> {
  try {
    const actor = await requireAdminActor();
    const { valid, invalid } = parseEmailList(input.emails);
    if (valid.length === 0) {
      return { error: "Enter at least one valid email address", invalid };
    }
    if (valid.length > MAX_INVITES_PER_BATCH) {
      return {
        error:
          `You can invite up to ${MAX_INVITES_PER_BATCH} people at a time`,
        invalid,
      };
    }

    const results = await inviteParticipants(
      valid,
      input.departmentId || null,
      await appUrl("/sign-up"),
    );
    const invitedCount = results.filter(
      (result) => result.status === "invited",
    ).length;

    if (invitedCount > 0) {
      const suffix = invitedCount === 1 ? "" : "s";
      const actorLabel = actor?.name ?? "Admin";
      await db.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Users Invited",
          details: `${invitedCount} invitation${suffix} sent by ${actorLabel}`,
        },
      });
    }

    revalidatePath(USERS_PATH);
    return { results, invalid };
  } catch (err) {
    console.error(err);
    return {
      error: err instanceof Error ? err.message : "Something went wrong",
    };
  }
}

/**
 * Lists departments alphabetically for invite and onboarding pickers.
 *
 * @returns Array of department `{ id, name }` options.
 */
export async function getDepartmentOptions(): Promise<DepartmentOption[]> {
  await requireAdminActor();
  return db.department.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

/**
 * Applies role changes after verifying caller privileges and updating Clerk.
 *
 * @param userId - Target database user ID.
 * @param role - Target UserRole.
 */
async function applyUserRole(userId: string, role: UserRole): Promise<void> {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error("Unauthorized");
  const isSuperAdmin = await isCurrentUserSuperAdmin();
  if (!isSuperAdmin && !(await isCurrentUserAdmin())) {
    throw new Error("Forbidden");
  }
  if (!isUserRole(role)) throw new Error("Invalid role");

  const actor = await db.user.findUnique({ where: { clerkId } });
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) throw new Error("User not found");
  if (target.clerkId === clerkId) {
    throw new Error("You can't change your own role");
  }
  if (!target.clerkId) {
    throw new Error("This user hasn't accepted their invitation yet");
  }
  if (isEnvSuperAdminEmail(target.email)) {
    throw new Error(
      "This user is a SuperAdmin via SUPERADMIN_EMAILS; change it there",
    );
  }
  if (target.role === role) return;

  // Regular admins may only grant Admin to General Users; demotions and
  // SuperAdmin grants require a SuperAdmin
  const isPromoteToAdmin =
    target.role === UserRole.GENERAL_USER && role === UserRole.ADMIN;
  if (!isSuperAdmin && !isPromoteToAdmin) {
    throw new Error(
      "Forbidden: Admins can only promote General Users to Admin",
    );
  }

  // Clerk metadata controls console access, so update it first; failure leaves
  // Neon unchanged
  const clerkRole =
    role === UserRole.SUPERADMIN
      ? CLERK_SUPERADMIN_ROLE
      : role === UserRole.ADMIN
        ? CLERK_ADMIN_ROLE
        : null;
  const client = await clerkClient();
  await client.users.updateUserMetadata(target.clerkId, {
    publicMetadata: { role: clerkRole },
  });

  const actorLabel = actor?.name ?? "SuperAdmin";
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { role } }),
    db.activityLog.create({
      data: {
        userId,
        action: "Role Changed",
        details: `${target.role} -> ${role} by ${actorLabel}`,
      },
    }),
  ]);

  revalidatePath(USERS_PATH);
  revalidatePath(`${USERS_PATH}/${userId}`);
}

/**
 * Deletes the user's Clerk identity (or revokes pending invites) and purges
 * all database relations inside a single transaction.
 *
 * @param userId - Database user ID to purge.
 */
async function applyUserDeletion(userId: string): Promise<void> {
  const superAdmin = await requireSuperAdmin();
  const actor = await db.user.findUnique({
    where: { clerkId: superAdmin.id },
  });

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) throw new Error("User not found");
  if (target.clerkId === superAdmin.id) {
    throw new Error("You can't delete your own account");
  }
  if (isEnvSuperAdminEmail(target.email)) {
    throw new Error(
      "This user is a SuperAdmin via SUPERADMIN_EMAILS; remove them there.",
    );
  }

  // Delete Clerk login first so dashboard won't recreate DB row on sign-in;
  // 404 means already removed. Pending invitees revoke invitations instead.
  if (target.clerkId) {
    try {
      const client = await clerkClient();
      await client.users.deleteUser(target.clerkId);
    } catch (err) {
      if (!(isClerkAPIResponseError(err) && err.status === 404)) throw err;
    }
  } else {
    await revokePendingInvitations(target.email);
  }

  const actorLabel = actor?.name ?? "SuperAdmin";
  await db.$transaction([
    db.action.deleteMany({ where: { userId } }),
    db.teamMember.deleteMany({ where: { userId } }),
    db.userChallenge.deleteMany({ where: { userId } }),
    db.teamRequest.deleteMany({ where: { requestedById: userId } }),
    db.teamRequest.updateMany({
      where: { reviewedById: userId },
      data: { reviewedById: null },
    }),
    db.user.delete({ where: { id: userId } }),
    db.activityLog.create({
      data: {
        userId: actor?.id,
        action: "User Deleted",
        details:
          `${target.name} (${target.email}) permanently deleted by ` +
          `${actorLabel}`,
      },
    }),
  ]);

  revalidatePath(USERS_PATH);
}
