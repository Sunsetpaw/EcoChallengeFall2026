/**
 * @file Server actions computing aggregated telemetry and recent activity for
 *   the Admin Console overview dashboard.
 */

"use server";

import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { ActionCategory, ChallengeStatus, UserStatus } from "@prisma/client";

import { CATEGORY_CONFIG } from "@/app/admin/dashboard-display";

export interface DashboardKpis {
  activeChallengesCount: number;
  upcomingChallengesCount: number;
  totalActionsTaken: number;
  activeUsersCount: number;
  totalPointsEarned: number;
  avgPointsPerUser: number;
  estimatedCO2: number;
  completionRate: number;
  departmentsCount: number;
}

export interface DashboardLeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  role: string;
  department: string;
  points: number;
  pct: number;
}

export interface DashboardCategoryEntry {
  category: ActionCategory;
  label: string;
  color: string;
  badge: string;
  count: number;
  pct: number;
}

export interface DashboardRecentAction {
  id: string;
  userId: string;
  userName: string;
  userDepartment: string;
  actionType: string;
  category: ActionCategory;
  label: string;
  badge: string;
  points: number;
  note: string | null;
  challengeId: string | null;
  challengeName: string;
  createdAt: string;
}

export interface DashboardTelemetry {
  kpis: DashboardKpis;
  leaderboard: DashboardLeaderboardEntry[];
  categoryDistribution: DashboardCategoryEntry[];
  recentActions: DashboardRecentAction[];
}

/**
 * Safely extracts a numeric count from Prisma's `_count` aggregate union.
 *
 * @param val - Prisma `_count` field value (number or `{ id?: number }`).
 * @returns Normalized non-negative integer count.
 */
function extractGroupCount(val: unknown): number {
  if (typeof val === "number") return val;
  if (val && typeof val === "object" && "id" in val) {
    return Number((val as { id?: number }).id ?? 0);
  }
  return 0;
}

/**
 * Fetches all KPI metrics, leaderboard standings, category breakdown, and
 * recent action feed for the Admin Console dashboard.
 *
 * @returns Strongly typed DashboardTelemetry payload.
 */
export async function getAdminDashboardTelemetry(): Promise<
  DashboardTelemetry
> {
  await requireAdmin();

  // Independent reads run in parallel; a batched $transaction would send them
  // one at a time (and under READ COMMITTED gave no stronger snapshot anyway).
  const [
    activeChallengesCount,
    upcomingChallengesCount,
    totalActionsTaken,
    activeUsersCount,
    pointsAggregate,
    departmentCountRaw,
    distinctLegacyDepts,
    recentActions,
    topUserPoints,
    categoryGroupCounts,
  ] = await Promise.all([
    db.challenge.count({ where: { status: ChallengeStatus.ACTIVE } }),
    db.challenge.count({ where: { status: ChallengeStatus.UPCOMING } }),
    db.action.count(),
    db.user.count({ where: { status: UserStatus.ACTIVE } }),
    db.action.aggregate({ _sum: { points: true } }),
    db.department.count(),
    db.user.findMany({
      where: { departmentName: { not: null } },
      distinct: ["departmentName"],
      select: { departmentName: true },
    }),
    db.action.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      // imageUrl holds inline base64 photos (MBs per row), never shown here
      omit: { imageUrl: true },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            departmentName: true,
            department: { select: { id: true, name: true } },
          },
        },
        challenge: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    }),
    db.action.groupBy({
      by: ["userId"],
      _sum: { points: true },
      orderBy: { _sum: { points: "desc" } },
      take: 5,
    }),
    db.action.groupBy({
      by: ["category"],
      _count: { id: true },
      orderBy: {
        category: "asc",
      },
    }),
  ]);

  const topUserIds = topUserPoints.map((entry) => entry.userId);
  const topUsers =
    topUserIds.length > 0
      ? await db.user.findMany({
          where: { id: { in: topUserIds } },
          select: {
            id: true,
            name: true,
            role: true,
            departmentName: true,
            department: { select: { id: true, name: true } },
          },
        })
      : [];

  const userMap = new Map(
    topUsers.map((userRecord) => [userRecord.id, userRecord]),
  );

  const totalPointsEarned = pointsAggregate._sum?.points ?? 0;
  const avgPointsPerUser =
    activeUsersCount > 0
      ? Math.round(totalPointsEarned / activeUsersCount)
      : 0;
  const estimatedCO2 = Math.round(totalActionsTaken * 0.27);
  const departmentsCount =
    departmentCountRaw > 0
      ? departmentCountRaw
      : distinctLegacyDepts.length;

  // Completion rate: actions logged vs expected baseline (5 per active user)
  const targetActions = Math.max(activeUsersCount * 5, 1);
  const completionRate = Math.min(
    100,
    Math.round((totalActionsTaken / targetActions) * 100),
  );

  const maxPoints = topUserPoints[0]?._sum?.points ?? 1;
  const leaderboard = topUserPoints.map((item, index) => {
    const user = userMap.get(item.userId);
    const points = item._sum?.points ?? 0;
    return {
      rank: index + 1,
      id: item.userId,
      name: user?.name ?? "Participant",
      role: user?.role ?? "GENERAL_USER",
      department:
        user?.department?.name ?? user?.departmentName ?? "Individual",
      points,
      pct: maxPoints > 0 ? Math.round((points / maxPoints) * 100) : 0,
    };
  });

  const totalCategoryActions = categoryGroupCounts.reduce(
    (acc, group) => acc + extractGroupCount(group._count),
    0,
  );
  const categoryDistribution = Object.values(ActionCategory).map(
    (category) => {
      const found = categoryGroupCounts.find(
        (group) => group.category === category,
      );
      const count = extractGroupCount(found?._count);
      const pct =
        totalCategoryActions > 0
          ? Math.round((count / totalCategoryActions) * 100)
          : 0;
      const meta = CATEGORY_CONFIG[category];
      return {
        category,
        label: meta.label,
        color: meta.color,
        badge: meta.badge,
        count,
        pct,
      };
    },
  );

  return {
    kpis: {
      activeChallengesCount,
      upcomingChallengesCount,
      totalActionsTaken,
      activeUsersCount,
      totalPointsEarned,
      avgPointsPerUser,
      estimatedCO2,
      completionRate,
      departmentsCount,
    },
    leaderboard,
    categoryDistribution,
    recentActions: recentActions.map((action) => {
      const meta = CATEGORY_CONFIG[action.category];
      const userDept =
        action.user.department?.name ??
        action.user.departmentName ??
        "Individual";
      return {
        id: action.id,
        userId: action.user.id,
        userName: action.user.name,
        userDepartment: userDept,
        actionType: action.actionType,
        category: action.category,
        label: meta?.label ?? action.category,
        badge: meta?.badge ?? "bg-slate-100 text-slate-700 ring-slate-200",
        points: action.points,
        note: action.note,
        challengeId: action.challenge?.id ?? null,
        challengeName: action.challenge?.name ?? "General Program",
        createdAt: action.createdAt.toISOString(),
      };
    }),
  };
}
