/**
 * @file app/api/stats/route.ts
 * @description API endpoint computing participant vs. community average points
 *   across week, month, or six-month chart buckets using lib/date-utils.
 */

import { auth } from "@clerk/nextjs/server";
import { ActionCategory } from "@prisma/client";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildStatsBuckets, type StatsRange } from "@/lib/date-utils";

/**
 * Handles GET requests for weekly, monthly, or all-time chart metrics.
 *
 * @param req - Incoming HTTP request with range, challengeId, category params.
 * @returns JSON array of chart buckets `{ label, you, average }`.
 */
export async function GET(req: Request): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const rawRange = searchParams.get("range") ?? "week";
    const range: StatsRange =
      rawRange === "month" || rawRange === "alltime" ? rawRange : "week";
    const challengeId = searchParams.get("challengeId") ?? undefined;
    const category = searchParams.get("category") ?? undefined;

    const user = await db.user.findUnique({ where: { clerkId: userId } });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const buckets = buildStatsBuckets(range);
    const rangeFrom = buckets[0].fromDate;
    const rangeTo = buckets[buckets.length - 1].toDate;

    const challengeFilter = challengeId ? { challengeId } : {};
    const categoryFilter = category
      ? { category: category as ActionCategory }
      : {};

    const [userActions, allActions] = await Promise.all([
      db.action.findMany({
        where: {
          userId: user.id,
          ...challengeFilter,
          ...categoryFilter,
          createdAt: { gte: rangeFrom, lte: rangeTo },
        },
        select: { points: true, createdAt: true },
      }),
      db.action.findMany({
        where: {
          ...challengeFilter,
          ...categoryFilter,
          createdAt: { gte: rangeFrom, lte: rangeTo },
        },
        select: { points: true, createdAt: true, userId: true },
      }),
    ]);

    const activeUserIds = new Set(
      allActions.map((actionRecord) => actionRecord.userId),
    );
    const userCount = Math.max(1, activeUserIds.size);

    const chartPoints = buckets.map(({ label, fromDate, toDate }) => {
      const myPoints = userActions
        .filter(
          (action) =>
            action.createdAt >= fromDate && action.createdAt <= toDate,
        )
        .reduce((sum, action) => sum + action.points, 0);

      const totalPoints = allActions
        .filter(
          (action) =>
            action.createdAt >= fromDate && action.createdAt <= toDate,
        )
        .reduce((sum, action) => sum + action.points, 0);

      return {
        label,
        you: myPoints,
        average: Math.round(totalPoints / userCount),
      };
    });

    return NextResponse.json(chartPoints);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 },
    );
  }
}
