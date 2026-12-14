/**
 * @file Server actions for Admin Console challenge CRUD, lifecycle status
 *   updates, cloning/template staging, participant activation, and deletion.
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import {
  ActionCategory,
  ChallengeStatus,
  Prisma,
  User,
} from "@prisma/client";
import { db } from "@/lib/db";
import {
  isCurrentUserAdmin,
  requireAdmin,
  requireSuperAdmin,
} from "@/lib/authz";
import { GLOBAL_CHALLENGE_ID } from "@/lib/constants";
import {
  checkStatusAgainstDates,
  isReopening,
  statusForDates,
  toISODate,
} from "@/lib/challenge-lifecycle";

const CHALLENGES_PATH = "/admin/challenges";

export interface AdminChallengeListItem {
  id: string;
  name: string;
  code: string;
  startDate: Date | null;
  endDate: Date | null;
  category: string | null;
  status: ChallengeStatus;
  department: string | null;
  participantCount: number;
  actionsLogged: number;
}

export interface AdminChallengeParticipant {
  id: string;
  name: string;
  email: string;
  team: string | null;
  joinedAt: Date;
  deactivatedAt: Date | null;
}

export interface AdminChallengeTeam {
  id: string;
  name: string;
  memberCount: number;
}

export interface AdminChallengeActionView {
  id: string;
  title: string;
  description: string | null;
  category: ActionCategory;
  points: number;
}

export interface AdminChallengeLeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  team: string | null;
  points: number;
}

export interface AdminChallengeRecentAction {
  id: string;
  userName: string;
  actionType: string;
  category: ActionCategory;
  points: number;
  date: Date;
}

export interface AdminChallengeDetail {
  id: string;
  name: string;
  code: string;
  description: string | null;
  category: string | null;
  status: ChallengeStatus;
  themeColor: string | null;
  startDate: Date | null;
  endDate: Date | null;
  department: string | null;
  departmentId: string | null;
  participantCount: number;
  participants: AdminChallengeParticipant[];
  teams: AdminChallengeTeam[];
  actions: AdminChallengeActionView[];
  leaderboard: AdminChallengeLeaderboardEntry[];
  recentActions: AdminChallengeRecentAction[];
}

export interface AdminChallengeEditData {
  id: string;
  name: string;
  code: string;
  description: string;
  category: string;
  departmentId: string;
  startDate: string;
  endDate: string;
  themeColor: string;
  status: ChallengeStatus;
}

export interface ChallengeFormDepartmentOption {
  id: string;
  name: string;
}

export interface ChallengeFormTemplateSource {
  id: string;
  name: string;
  status: ChallengeStatus;
  category: string | null;
  description: string | null;
  departmentId: string | null;
  themeColor: string | null;
  actions: Array<{
    catalogId: string;
    title: string;
    description: string;
    category: string;
    points: number;
  }>;
}

export interface ChallengeFormOptions {
  departments: ChallengeFormDepartmentOption[];
  challenges: ChallengeFormTemplateSource[];
}

// TypeScript interfaces cannot declare string literal unions.
export type ChallengeFormField =
  | "name"
  | "description"
  | "category"
  | "departmentId"
  | "startDate"
  | "endDate"
  | "themeColor"
  | "actions"
  | "status";

export interface ChallengeFormResult {
  error?: string;
  fieldErrors?: Partial<Record<ChallengeFormField, string>>;
}

export interface ChallengeMutationResult {
  error?: string;
}

/**
 * Ensures the signed-in caller holds Admin role and loads their DB record.
 *
 * @returns The admin's Prisma User record or null.
 */
async function requireAdminActor(): Promise<User | null> {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  if (!(await isCurrentUserAdmin())) throw new Error("Forbidden");
  return db.user.findUnique({ where: { clerkId: userId } });
}

/**
 * Type guard verifying a string corresponds to a ChallengeStatus enum value.
 *
 * @param value - Candidate challenge status string.
 * @returns True when `value` matches a valid ChallengeStatus.
 */
function isChallengeStatus(
  value: string | undefined,
): value is ChallengeStatus {
  return (
    !!value &&
    Object.values(ChallengeStatus).includes(value as ChallengeStatus)
  );
}

/**
 * Lists all admin-managed challenges with participant and action counts.
 *
 * @param filter - Optional status and search query filters.
 * @returns Array of AdminChallengeListItem records (excludes global program).
 */
export async function getAdminChallenges(filter?: {
  status?: string;
  search?: string;
}): Promise<AdminChallengeListItem[]> {
  await requireAdmin();

  // Global challenge is the default app experience, not an admin challenge
  const filters: Prisma.ChallengeWhereInput[] = [
    { id: { not: GLOBAL_CHALLENGE_ID } },
  ];
  if (isChallengeStatus(filter?.status)) {
    filters.push({ status: filter.status });
  }
  const search = filter?.search?.trim();
  if (search) {
    filters.push({
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
        { category: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  const challenges = await db.challenge.findMany({
    where: { AND: filters },
    include: {
      department: { select: { id: true, name: true } },
      _count: { select: { users: true, actions: true } },
    },
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  });

  return challenges.map((challenge) => ({
    id: challenge.id,
    name: challenge.name,
    code: challenge.code,
    startDate: challenge.startDate,
    endDate: challenge.endDate,
    category: challenge.category,
    status: challenge.status,
    department: challenge.department?.name ?? null,
    participantCount: challenge._count.users,
    actionsLogged: challenge._count.actions,
  }));
}

/**
 * Loads comprehensive details, participants, teams, actions, and standings
 * for a single admin-managed challenge.
 *
 * @param id - Challenge ID.
 * @returns AdminChallengeDetail payload or null if missing/global.
 */
export async function getAdminChallengeById(
  id: string,
): Promise<AdminChallengeDetail | null> {
  await requireAdmin();
  if (id === GLOBAL_CHALLENGE_ID) return null;

  const challenge = await db.challenge.findUnique({
    where: { id },
    include: {
      department: { select: { id: true, name: true } },
      challengeActions: { include: { actionCatalog: true } },
      teams: {
        include: { members: { select: { userId: true } } },
        orderBy: { name: "asc" },
      },
      users: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
      actions: {
        take: 20,
        orderBy: { date: "desc" },
        // imageUrl holds inline base64 photos (MBs per row), never shown here
        omit: { imageUrl: true },
        include: { user: { select: { id: true, name: true } } },
      },
    },
  });
  if (!challenge) return null;

  const pointSums = await db.action.groupBy({
    by: ["userId"],
    where: { challengeId: id },
    _sum: { points: true },
    orderBy: { _sum: { points: "desc" } },
  });

  const teamByUser = new Map<string, string>();
  for (const team of challenge.teams) {
    for (const member of team.members) {
      teamByUser.set(member.userId, team.name);
    }
  }

  const participants = challenge.users.map((membership) => ({
    id: membership.user.id,
    name: membership.user.name,
    email: membership.user.email,
    team: teamByUser.get(membership.user.id) ?? null,
    joinedAt: membership.createdAt,
    deactivatedAt: membership.deactivatedAt,
  }));
  const nameByUser = new Map(
    participants.map((participant) => [participant.id, participant.name]),
  );

  return {
    id: challenge.id,
    name: challenge.name,
    code: challenge.code,
    description: challenge.description,
    category: challenge.category,
    status: challenge.status,
    themeColor: challenge.themeColor,
    startDate: challenge.startDate,
    endDate: challenge.endDate,
    department: challenge.department?.name ?? null,
    departmentId: challenge.departmentId,
    participantCount: participants.length,
    participants,
    teams: challenge.teams.map((team) => ({
      id: team.id,
      name: team.name,
      memberCount: team.members.length,
    })),
    actions: challenge.challengeActions.map((challengeAction) => ({
      id: challengeAction.actionCatalog.id,
      title:
        challengeAction.titleOverride || challengeAction.actionCatalog.title,
      description: challengeAction.actionCatalog.description,
      category: challengeAction.actionCatalog.category,
      points:
        challengeAction.pointsOverride ?? challengeAction.actionCatalog.points,
    })),
    leaderboard: pointSums.map((row, index) => ({
      rank: index + 1,
      userId: row.userId,
      name: nameByUser.get(row.userId) ?? "Participant",
      team: teamByUser.get(row.userId) ?? null,
      points: row._sum.points ?? 0,
    })),
    recentActions: challenge.actions.map((action) => ({
      id: action.id,
      userName: action.user.name,
      actionType: action.actionType,
      category: action.category,
      points: action.points,
      date: action.date,
    })),
  };
}

/**
 * Fetches editable challenge fields formatted for HTML date inputs.
 *
 * @param id - Challenge ID.
 * @returns Editable fields object or null if missing/global.
 */
export async function getAdminChallengeForEdit(
  id: string,
): Promise<AdminChallengeEditData | null> {
  await requireAdmin();
  if (id === GLOBAL_CHALLENGE_ID) return null;

  const challenge = await db.challenge.findUnique({ where: { id } });
  if (!challenge) return null;

  return {
    id: challenge.id,
    name: challenge.name,
    code: challenge.code,
    description: challenge.description ?? "",
    category: challenge.category ?? "",
    departmentId: challenge.departmentId ?? "",
    startDate: toISODate(challenge.startDate),
    endDate: toISODate(challenge.endDate),
    themeColor: challenge.themeColor ?? "#10B981",
    status: challenge.status,
  };
}

/**
 * Lists departments alphabetically for challenge assignment dropdowns.
 *
 * @returns Array of `{ id, name }` department records.
 */
export async function getDepartmentOptions(): Promise<
  ChallengeFormDepartmentOption[]
> {
  await requireAdmin();
  return db.department.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

/**
 * Loads departments for dropdown selection and existing challenges for cloning.
 *
 * @returns Departments and existing challenges with resolved action lists.
 */
export async function getChallengeFormOptions(): Promise<ChallengeFormOptions> {
  await requireAdmin();

  const [departments, challenges] = await Promise.all([
    db.department.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.challenge.findMany({
      where: { id: { not: GLOBAL_CHALLENGE_ID } },
      include: { challengeActions: { include: { actionCatalog: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return {
    departments,
    challenges: challenges.map((challenge) => ({
      id: challenge.id,
      name: challenge.name,
      status: challenge.status,
      category: challenge.category,
      description: challenge.description,
      departmentId: challenge.departmentId,
      themeColor: challenge.themeColor,
      actions: challenge.challengeActions.map((challengeAction) => ({
        catalogId: challengeAction.actionCatalog.id,
        title:
          challengeAction.titleOverride || challengeAction.actionCatalog.title,
        description: challengeAction.actionCatalog.description ?? "",
        category: challengeAction.actionCatalog.category as string,
        points:
          challengeAction.pointsOverride ??
          challengeAction.actionCatalog.points,
      })),
    })),
  };
}

// Template presets use display categories; catalog actions use the enum
const ACTION_CATEGORY_ALIASES: Record<string, ActionCategory> = {
  Transportation: ActionCategory.TRANSPORT,
  Water: ActionCategory.WATER,
  Energy: ActionCategory.ENERGY,
  Waste: ActionCategory.RECYCLING,
  Food: ActionCategory.FOOD,
};

const stagedActionSchema = z.object({
  catalogId: z.string().optional(),
  title: z.string().trim().min(1),
  description: z.string().optional(),
  category: z
    .string()
    .transform(
      (value: string): string => ACTION_CATEGORY_ALIASES[value] ?? value,
    )
    .pipe(z.enum(ActionCategory)),
  points: z.coerce.number().int().min(0),
});

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

// Fields shared by the create and edit forms
const challengeFieldsSchema = z.object({
  name: z.string().trim().min(1, "Challenge name is required."),
  description: z
    .string()
    .trim()
    .min(10, "Add a short description (at least 10 characters)."),
  category: z.string().trim().min(1, "Pick a category."),
  // Empty means "All departments". Use null rather than undefined so updates
  // clear the assignment instead of keeping the old value.
  departmentId: z
    .string()
    .optional()
    .transform((value: string | undefined): string | null => value || null),
  startDate: z.string().regex(datePattern, "Start date is required."),
  endDate: z.string().regex(datePattern, "End date is required."),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid color."),
});

// Issue #57: startDate must be strictly before endDate
const endAfterStart = (data: {
  startDate: string;
  endDate: string;
}): boolean => data.endDate > data.startDate;
const endNotAfterStartIssue = {
  path: ["endDate"],
  message: "End date must be after the start date.",
};

const createChallengeSchema = challengeFieldsSchema
  .extend({
    actions: z
      .string()
      .optional()
      .transform(
        (value: string | undefined, ctx: z.RefinementCtx): unknown => {
          try {
            return value ? JSON.parse(value) : [];
          } catch {
            ctx.addIssue({
              code: "custom",
              message: "Invalid staged actions.",
            });
            return z.NEVER;
          }
        },
      )
      .pipe(z.array(stagedActionSchema)),
  })
  .refine(endAfterStart, endNotAfterStartIssue);

const updateChallengeSchema = challengeFieldsSchema
  .extend({ status: z.enum(ChallengeStatus, "Pick a status.") })
  .refine(endAfterStart, endNotAfterStartIssue);

/**
 * Extracts the first Zod validation message per field for inline UI errors.
 *
 * @param error - Zod validation failure.
 * @returns Map of field name to first validation message.
 */
function firstFieldErrors(
  error: z.ZodError,
): ChallengeFormResult["fieldErrors"] {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "");
    if (field && !(field in errors)) errors[field] = issue.message;
  }
  return errors;
}

/**
 * Generates an unused 6-character uppercase alphanumeric join code.
 *
 * @returns Unique challenge invite code.
 */
async function generateChallengeCode(): Promise<string> {
  let code = "";
  do {
    code = Math.random()
      .toString(36)
      .substring(2, 8)
      .toUpperCase()
      .padEnd(6, "0");
  } while (await db.challenge.findUnique({ where: { code } }));
  return code;
}

/**
 * Creates a new challenge, links staged catalog/override actions, and
 * redirects to the Admin Challenges directory on success.
 *
 * @param formData - Submitted challenge creation form data.
 * @returns Validation errors or server error payload; redirects on success.
 */
export async function createAdminChallenge(
  formData: FormData,
): Promise<ChallengeFormResult> {
  let challengeId: string;
  try {
    const actor = await requireAdminActor();

    const parsed = createChallengeSchema.safeParse(
      Object.fromEntries(formData),
    );
    if (!parsed.success) {
      return { fieldErrors: firstFieldErrors(parsed.error) };
    }
    const data = parsed.data;
    const code = await generateChallengeCode();

    const challenge = await db.$transaction(async (tx) => {
      const created = await tx.challenge.create({
        data: {
          name: data.name,
          code,
          description: data.description,
          category: data.category,
          departmentId: data.departmentId,
          startDate: new Date(data.startDate),
          endDate: new Date(data.endDate),
          themeColor: data.themeColor,
          status: statusForDates(data.startDate, data.endDate),
          createdBy: actor?.id,
        },
      });

      // Cloned actions keep their catalog entry; templates match by title +
      // category. Mismatched title/points save as isolated local overrides.
      const links = new Map<
        string,
        { titleOverride: string | null; pointsOverride: number | null }
      >();
      for (const action of data.actions) {
        const existing = action.catalogId
          ? await tx.actionCatalog.findUnique({
              where: { id: action.catalogId },
            })
          : await tx.actionCatalog.findFirst({
              where: { title: action.title, category: action.category },
            });
        const catalog =
          existing ??
          (await tx.actionCatalog.create({
            data: {
              title: action.title,
              description: action.description || null,
              category: action.category,
              points: action.points,
            },
          }));
        links.set(catalog.id, {
          titleOverride:
            action.title !== catalog.title ? action.title : null,
          pointsOverride:
            action.points !== catalog.points ? action.points : null,
        });
      }

      if (links.size > 0) {
        await tx.challengeAction.createMany({
          data: [...links].map(([actionCatalogId, overrides]) => ({
            challengeId: created.id,
            actionCatalogId,
            ...overrides,
          })),
        });
      }

      const actorLabel = actor?.name ?? "Admin";
      await tx.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Challenge Created",
          details: `${created.name} (${created.code}) by ${actorLabel}`,
        },
      });

      return created;
    });
    challengeId = challenge.id;
  } catch (err) {
    console.error(err);
    return {
      error: err instanceof Error ? err.message : "Something went wrong",
    };
  }

  revalidatePath(CHALLENGES_PATH);
  revalidatePath(`${CHALLENGES_PATH}/${challengeId}`);
  redirect(CHALLENGES_PATH);
}

/**
 * Transitions a challenge's lifecycle status and writes an ActivityLog entry.
 *
 * @param id - Challenge ID.
 * @param status - Target ChallengeStatus.
 * @returns Empty object on success or `{ error }` message.
 */
export async function updateChallengeStatus(
  id: string,
  status: ChallengeStatus,
): Promise<ChallengeMutationResult> {
  try {
    const actor = await requireAdminActor();
    if (!isChallengeStatus(status)) throw new Error("Invalid status");

    const challenge = await db.challenge.findUnique({ where: { id } });
    if (!challenge || challenge.id === GLOBAL_CHALLENGE_ID) {
      throw new Error("Challenge not found");
    }
    if (challenge.status === status) return {};

    const actorLabel = actor?.name ?? "Admin";
    await db.$transaction([
      db.challenge.update({ where: { id }, data: { status } }),
      db.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Challenge Status Changed",
          details:
            `${challenge.name}: ${challenge.status} -> ` +
            `${status} by ${actorLabel}`,
        },
      }),
    ]);
  } catch (err) {
    console.error(err);
    return {
      error: err instanceof Error ? err.message : "Something went wrong",
    };
  }

  revalidatePath(CHALLENGES_PATH);
  revalidatePath(`${CHALLENGES_PATH}/${id}`);
  return {};
}

/**
 * Edits a challenge's details and status, including reopening an
 * archived/completed challenge with new dates (Nov 5 2026 decision).
 *
 * @param id - Challenge ID.
 * @param formData - Submitted edit form payload.
 * @returns Field or server error object; redirects on success.
 */
export async function updateAdminChallenge(
  id: string,
  formData: FormData,
): Promise<ChallengeFormResult> {
  try {
    const actor = await requireAdminActor();
    const challenge = await db.challenge.findUnique({ where: { id } });
    if (!challenge || challenge.id === GLOBAL_CHALLENGE_ID) {
      throw new Error("Challenge not found");
    }

    const parsed = updateChallengeSchema.safeParse(
      Object.fromEntries(formData),
    );
    if (!parsed.success) {
      return { fieldErrors: firstFieldErrors(parsed.error) };
    }
    const data = parsed.data;

    // Statuses do not auto-advance with date, so only validate status vs dates
    // when either was changed by the admin.
    const statusChanged = data.status !== challenge.status;
    const datesChanged =
      data.startDate !== toISODate(challenge.startDate) ||
      data.endDate !== toISODate(challenge.endDate);
    if (statusChanged || datesChanged) {
      const problem = checkStatusAgainstDates(
        challenge.status,
        data.status,
        data.startDate,
        data.endDate,
      );
      if (problem) {
        return { fieldErrors: { [problem.field]: problem.message } };
      }
    }

    const reopened = isReopening(challenge.status, data.status);
    const statusNote = statusChanged
      ? `, ${challenge.status} -> ${data.status}`
      : "";
    const actorLabel = actor?.name ?? "Admin";

    await db.$transaction([
      db.challenge.update({
        where: { id },
        data: {
          name: data.name,
          description: data.description,
          category: data.category,
          departmentId: data.departmentId,
          startDate: new Date(data.startDate),
          endDate: new Date(data.endDate),
          themeColor: data.themeColor,
          status: data.status,
        },
      }),
      db.activityLog.create({
        data: {
          userId: actor?.id,
          action: reopened ? "Challenge Reopened" : "Challenge Updated",
          details:
            `${data.name} (${challenge.code})${statusNote}, ` +
            `${data.startDate} to ${data.endDate} by ${actorLabel}`,
        },
      }),
    ]);
  } catch (err) {
    console.error(err);
    return {
      error: err instanceof Error ? err.message : "Something went wrong",
    };
  }

  revalidatePath(CHALLENGES_PATH);
  revalidatePath(`${CHALLENGES_PATH}/${id}`);
  revalidatePath(`${CHALLENGES_PATH}/${id}/edit`);
  // Participant pages show the challenge name, dates, and color
  revalidatePath("/dashboard");
  revalidatePath("/log-action", "layout");
  redirect(`${CHALLENGES_PATH}/${id}`);
}

/**
 * Permanently deletes a challenge along with its teams, enrollments, team
 * requests, configured actions, and every action logged inside it.
 *
 * @param id - Challenge ID to delete.
 * @returns An empty object on success, or `{ error }` with a client message.
 *
 * Intent: Hard deletion is SuperAdmin-only; regular admins archive instead.
 * Dependents are cleared explicitly in one transaction because most schema
 * relations omit cascade rules.
 */
export async function deleteChallenge(
  id: string,
): Promise<ChallengeMutationResult> {
  try {
    await requireSuperAdmin();
    const actor = await requireAdminActor();

    const challenge = await db.challenge.findUnique({ where: { id } });
    if (!challenge || challenge.id === GLOBAL_CHALLENGE_ID) {
      throw new Error("Challenge not found");
    }

    const actorLabel = actor?.name ?? "SuperAdmin";
    await db.$transaction([
      db.teamMember.deleteMany({ where: { team: { challengeId: id } } }),
      db.team.deleteMany({ where: { challengeId: id } }),
      db.teamRequest.deleteMany({ where: { challengeId: id } }),
      db.userChallenge.deleteMany({ where: { challengeId: id } }),
      db.action.deleteMany({ where: { challengeId: id } }),
      db.challenge.delete({ where: { id } }),
      db.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Challenge Deleted",
          details:
            `${challenge.name} (${challenge.code}) ` +
            `permanently deleted by ${actorLabel}`,
        },
      }),
    ]);
  } catch (err) {
    console.error(err);
    return {
      error: err instanceof Error ? err.message : "Something went wrong",
    };
  }

  revalidatePath(CHALLENGES_PATH);
  return {};
}

/**
 * Deactivates or reactivates one participant within one challenge.
 *
 * @param challengeId - Challenge the participant is enrolled in.
 * @param userId - Database ID of the participant.
 * @param active - True to reactivate, false to deactivate.
 * @returns An empty object on success, or `{ error }` with a client message.
 *
 * Intent: Per-challenge deactivation (Nov 5 2026 decision): participant can
 * still sign in and keep points/teams, while participant APIs reject new
 * actions and team changes in that challenge.
 */
export async function setChallengeParticipantActive(
  challengeId: string,
  userId: string,
  active: boolean,
): Promise<ChallengeMutationResult> {
  try {
    const actor = await requireAdminActor();

    const enrollment = await db.userChallenge.findUnique({
      where: { userId_challengeId: { userId, challengeId } },
      include: {
        user: { select: { name: true } },
        challenge: { select: { name: true } },
      },
    });
    if (!enrollment || challengeId === GLOBAL_CHALLENGE_ID) {
      throw new Error("Participant not found in this challenge");
    }
    if (!!enrollment.deactivatedAt === !active) return {};

    const actionName = active
      ? "Challenge Participant Reactivated"
      : "Challenge Participant Deactivated";
    const actorLabel = actor?.name ?? "Admin";

    await db.$transaction([
      db.userChallenge.update({
        where: { id: enrollment.id },
        data: { deactivatedAt: active ? null : new Date() },
      }),
      db.activityLog.create({
        data: {
          userId,
          action: actionName,
          details:
            `${enrollment.user.name} in ${enrollment.challenge.name} ` +
            `by ${actorLabel}`,
        },
      }),
    ]);
  } catch (err) {
    console.error(err);
    return {
      error: err instanceof Error ? err.message : "Something went wrong",
    };
  }

  revalidatePath(`${CHALLENGES_PATH}/${challengeId}`);
  return {};
}
