/**
 * @file Server actions for managing Admin Console departments (campus groups),
 *   department memberships, and pending team creation requests.
 */

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { User } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin, requireSuperAdmin } from "@/lib/authz";
import {
  reviewTeamRequest as reviewTeamRequestRecord,
} from "@/lib/team-requests";

export interface DepartmentListItem {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  activeChallenge: string | null;
  membersCount: number;
  challengesCount: number;
  totalPoints: number;
  _count: {
    users: number;
    challenges: number;
  };
}

export interface DepartmentMemberItem {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  streak: number;
  actionsLogged: number;
}

export interface DepartmentDetailItem {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  activeChallenge: string | null;
  membersCount: number;
  challengesCount: number;
  totalPoints: number;
  challenges: Array<{ id: string; name: string; status: string }>;
  users: DepartmentMemberItem[];
  _count: {
    users: number;
    challenges: number;
  };
}

export interface TeamRequestItem {
  id: string;
  name: string;
  message: string | null;
  status: string;
  createdAt: Date | string;
  challengeId: string;
  challenge: {
    id: string;
    name: string;
  };
  requestedBy: {
    id: string;
    name: string | null;
    email: string | null;
  };
}

export interface DepartmentCandidate {
  id: string;
  name: string;
  email: string;
}

export interface CreateDepartmentInput {
  name: string;
  description?: string | null;
}

export interface ReviewTeamRequestInput {
  requestId: string;
  action: "APPROVE" | "REJECT";
}

export interface MutationResult {
  error?: string;
}

export interface CreateDepartmentResult {
  department?: {
    id: string;
    name: string;
    description: string | null;
  };
  error?: string;
}

/**
 * Wraps mutation logic to return `{ error }` rather than opaque production
 * Next.js server errors.
 *
 * @param fn - Async operation to execute.
 * @returns Empty object on success or `{ error }` message.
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
 * Resolves the signed-in Prisma User record for audit log attribution.
 *
 * @returns Matching User record or null if unavailable.
 */
async function findActor(): Promise<User | null> {
  const { userId: clerkUserId } = await auth();
  return clerkUserId
    ? db.user.findUnique({ where: { clerkId: clerkUserId } })
    : null;
}

/**
 * Fetches all departments with user/challenge counts, active challenge name,
 * and aggregated points earned by members.
 *
 * @returns Ordered list of DepartmentListItem objects.
 */
export async function getAdminDepartments(): Promise<DepartmentListItem[]> {
  await requireAdmin();

  try {
    const departments = await db.department.findMany({
      include: {
        users: { select: { id: true } },
        challenges: {
          where: { status: "ACTIVE" },
          select: { id: true, name: true },
          take: 1,
        },
        _count: {
          select: { users: true, challenges: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const pointSums = await db.action.groupBy({
      by: ["userId"],
      _sum: { points: true },
    });
    const pointsByUser = new Map(
      pointSums.map((entry) => [entry.userId, entry._sum.points ?? 0]),
    );

    return departments.map((dept) => {
      const totalPoints = dept.users.reduce(
        (sum, member) => sum + (pointsByUser.get(member.id) ?? 0),
        0,
      );
      return {
        id: dept.id,
        name: dept.name,
        description: dept.description,
        createdAt: dept.createdAt,
        activeChallenge: dept.challenges[0]?.name ?? null,
        membersCount: dept._count.users,
        challengesCount: dept._count.challenges,
        totalPoints,
        _count: dept._count,
      };
    });
  } catch (error) {
    console.error("Error in getAdminDepartments:", error);
    return [];
  }
}

/**
 * Fetches a single department detail with full roster and live metrics.
 *
 * @param id - Department ID.
 * @returns DepartmentDetailItem or null if not found.
 */
export async function getAdminDepartment(
  id: string,
): Promise<DepartmentDetailItem | null> {
  await requireAdmin();

  try {
    const department = await db.department.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            streak: true,
            _count: { select: { actions: true } },
          },
          orderBy: { name: "asc" },
        },
        challenges: {
          select: { id: true, name: true, status: true },
          orderBy: { startDate: "desc" },
        },
        _count: {
          select: { users: true, challenges: true },
        },
      },
    });

    if (!department) return null;

    const userIds = department.users.map((member) => member.id);
    const pointSum =
      userIds.length > 0
        ? await db.action.aggregate({
            where: { userId: { in: userIds } },
            _sum: { points: true },
          })
        : { _sum: { points: 0 } };

    const activeChallenge =
      department.challenges.find(
        (challenge) => challenge.status === "ACTIVE",
      )?.name ?? null;

    return {
      id: department.id,
      name: department.name,
      description: department.description,
      createdAt: department.createdAt,
      activeChallenge,
      membersCount: department._count.users,
      challengesCount: department._count.challenges,
      totalPoints: pointSum._sum.points ?? 0,
      challenges: department.challenges,
      users: department.users.map((member) => ({
        id: member.id,
        name: member.name,
        email: member.email,
        role: member.role,
        streak: member.streak,
        actionsLogged: member._count.actions,
      })),
      _count: department._count,
    };
  } catch (error) {
    console.error("Error in getAdminDepartment:", error);
    return null;
  }
}

/**
 * Fetches all pending team creation requests.
 *
 * @returns List of pending TeamRequestItem records.
 */
export async function getPendingTeamRequests(): Promise<TeamRequestItem[]> {
  await requireAdmin();

  try {
    const requests = await db.teamRequest.findMany({
      where: { status: "PENDING" },
      include: {
        requestedBy: { select: { id: true, name: true, email: true } },
        challenge: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return requests.map((req) => ({
      id: req.id,
      name: req.name,
      message: req.message,
      status: req.status,
      createdAt: req.createdAt,
      challengeId: req.challengeId,
      challenge: req.challenge,
      requestedBy: req.requestedBy,
    }));
  } catch (error) {
    console.error("Error in getPendingTeamRequests:", error);
    return [];
  }
}

// Singular alias for backwards compatibility
export const getPendingTeamRequest = getPendingTeamRequests;

/**
 * Approves or rejects a pending team request from the admin console.
 *
 * @param input - Request ID and APPROVE/REJECT decision.
 * @returns Empty object on success or `{ error }` message.
 *
 * Intent: Reviewer comes strictly from the active Clerk session; shared logic
 * in `lib/team-requests` persists the ActivityLog audit trail.
 */
export async function reviewTeamRequest({
  requestId,
  action,
}: ReviewTeamRequestInput): Promise<MutationResult> {
  const admin = await requireAdmin();
  return toResult(async () => {
    await reviewTeamRequestRecord({
      requestId,
      reviewerClerkId: admin.id,
      status: action === "APPROVE" ? "APPROVED" : "REJECTED",
    });
    revalidatePath("/admin/groups");
  });
}

/**
 * Creates a new Department record in PostgreSQL.
 *
 * @param input - Department name and optional description.
 * @returns The created department or `{ error }` with a client-safe message.
 */
export async function createDepartment(
  input: CreateDepartmentInput,
): Promise<CreateDepartmentResult> {
  await requireAdmin();
  try {
    const actor = await findActor();

    const trimmedName = input.name.trim();
    if (!trimmedName) throw new Error("Department name is required.");

    const existing = await db.department.findUnique({
      where: { name: trimmedName },
    });
    if (existing) {
      throw new Error(
        `A department with the name "${trimmedName}" already exists.`,
      );
    }

    const department = await db.department.create({
      data: {
        name: trimmedName,
        description: input.description?.trim() || null,
      },
    });

    const actorLabel = actor?.name ?? "Admin";
    await db.activityLog.create({
      data: {
        userId: actor?.id,
        action: "Department Created",
        details: `Created department "${department.name}" by ${actorLabel}`,
      },
    });

    revalidatePath("/admin/groups");
    return { department };
  } catch (err) {
    console.error(err);
    return {
      error: err instanceof Error ? err.message : "Something went wrong",
    };
  }
}

/**
 * Renames a department or changes its description.
 *
 * @param id - Department ID.
 * @param input - Updated name and optional description.
 * @returns Empty object on success or `{ error }` message.
 */
export async function updateDepartment(
  id: string,
  input: CreateDepartmentInput,
): Promise<MutationResult> {
  await requireAdmin();
  return toResult(async () => {
    const actor = await findActor();
    const name = input.name.trim();
    if (!name) throw new Error("Department name is required.");

    const department = await db.department.findUnique({ where: { id } });
    if (!department) throw new Error("Department not found");
    const clash = await db.department.findFirst({
      where: { name, NOT: { id } },
      select: { id: true },
    });
    if (clash) {
      throw new Error(`A department with the name "${name}" already exists.`);
    }

    const renameSuffix = department.name !== name ? ` -> "${name}"` : "";
    const actorLabel = actor?.name ?? "Admin";
    await db.$transaction([
      db.department.update({
        where: { id },
        data: { name, description: input.description?.trim() || null },
      }),
      // Members' legacy departmentName must follow the rename
      db.user.updateMany({
        where: { departmentId: id },
        data: { departmentName: name },
      }),
      db.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Department Updated",
          details:
            `Updated department "${department.name}"` +
            `${renameSuffix} by ${actorLabel}`,
        },
      }),
    ]);

    revalidatePath("/admin/groups");
    revalidatePath(`/admin/groups/${id}`);
  });
}

/**
 * Lists users not currently in the specified department for member assignment.
 *
 * @param id - Department ID.
 * @returns Alphabetical list of candidate users.
 */
export async function getDepartmentCandidates(
  id: string,
): Promise<DepartmentCandidate[]> {
  await requireAdmin();
  return db.user.findMany({
    where: { OR: [{ departmentId: null }, { departmentId: { not: id } }] },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}

/**
 * Adds a user to a department or removes them from it.
 *
 * @param departmentId - Department to modify.
 * @param userId - Database ID of the target user.
 * @param member - True to assign, false to unassign.
 * @returns Empty object on success or `{ error }` message.
 */
export async function setDepartmentMember(
  departmentId: string,
  userId: string,
  member: boolean,
): Promise<MutationResult> {
  await requireAdmin();
  return toResult(async () => {
    const actor = await findActor();
    const [department, user] = await Promise.all([
      db.department.findUnique({
        where: { id: departmentId },
        select: { name: true },
      }),
      db.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true, departmentId: true },
      }),
    ]);
    if (!department) throw new Error("Department not found");
    if (!user) throw new Error("User not found");
    if ((user.departmentId === departmentId) === member) return;

    const userLabel = user.name ?? user.email;
    const verb = member ? "added to" : "removed from";
    const actorLabel = actor?.name ?? "Admin";
    await db.$transaction([
      db.user.update({
        where: { id: userId },
        // Keep the legacy name in sync: the Users table and CSV read it
        data: {
          departmentId: member ? departmentId : null,
          departmentName: member ? department.name : null,
        },
      }),
      db.activityLog.create({
        data: {
          userId,
          action: member ? "Added to Department" : "Removed from Department",
          details:
            `${userLabel} ${verb} "${department.name}" by ${actorLabel}`,
        },
      }),
    ]);

    revalidatePath("/admin/groups");
    revalidatePath(`/admin/groups/${departmentId}`);
    revalidatePath(`/admin/users/${userId}`);
  });
}

/**
 * Permanently deletes a department (campus group).
 *
 * @param id - Department ID to delete.
 * @returns Empty object on success or `{ error }` message.
 *
 * Intent: SuperAdmin-only structural deletion. Members and challenges are
 * detached (`departmentId` set to null) so no user accounts or points are lost.
 */
export async function deleteDepartment(id: string): Promise<MutationResult> {
  return toResult(async () => {
    await requireSuperAdmin();
    const actor = await findActor();

    const department = await db.department.findUnique({ where: { id } });
    if (!department) throw new Error("Department not found");

    const actorLabel = actor?.name ?? "SuperAdmin";
    await db.$transaction([
      db.user.updateMany({
        where: { departmentId: id },
        data: { departmentId: null },
      }),
      db.challenge.updateMany({
        where: { departmentId: id },
        data: { departmentId: null },
      }),
      db.department.delete({ where: { id } }),
      db.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Department Deleted",
          details: `Deleted department "${department.name}" by ${actorLabel}`,
        },
      }),
    ]);

    revalidatePath("/admin/groups");
  });
}

/**
 * Permanently deletes a challenge team.
 *
 * @param id - Team ID to delete.
 * @returns Empty object on success or `{ error }` message.
 *
 * Intent: SuperAdmin-only structural deletion. Only memberships are removed;
 * points belong to users so members retain earned progress.
 */
export async function deleteTeam(id: string): Promise<MutationResult> {
  return toResult(async () => {
    await requireSuperAdmin();
    const actor = await findActor();

    const team = await db.team.findUnique({ where: { id } });
    if (!team) throw new Error("Team not found");

    const actorLabel = actor?.name ?? "SuperAdmin";
    await db.$transaction([
      db.teamMember.deleteMany({ where: { teamId: id } }),
      db.team.delete({ where: { id } }),
      db.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Team Deleted",
          details: `Deleted team "${team.name}" by ${actorLabel}`,
        },
      }),
    ]);

    if (team.challengeId) {
      revalidatePath(`/admin/challenges/${team.challengeId}`);
    }
  });
}
