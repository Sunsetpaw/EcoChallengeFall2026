/**
 * @file app/api/me/route.ts
 * @description Current-user summary endpoint returning streak, active team, and
 *   challenge/category-scoped points and action counts.
 */

import { auth } from "@clerk/nextjs/server";
import { ActionCategory } from "@prisma/client";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * Handles GET requests for the signed-in user's scoped dashboard metrics.
 *
 * @param req - Incoming HTTP request with optional challengeId & category.
 * @returns JSON user summary (`streak`, `lastActionDate`, `teamId`, points).
 */
export async function GET(req: Request): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const challengeId = searchParams.get("challengeId");
    const category = searchParams.get("category");

    const user = await db.user.findUnique({
      where: { clerkId: userId },
      select: {
        streak: true,
        lastActionDate: true,
        teams: {
          include: { team: { select: { id: true, challengeId: true } } },
        },
        actions: {
          where: {
            ...(challengeId ? { challengeId } : {}),
            ...(category ? { category: category as ActionCategory } : {}),
          },
          select: { points: true },
        },
      },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Team scoped to active challenge.
    let teamId: string | null = null;
    if (challengeId) {
      const match = user.teams.find(
        (membership) => membership.team.challengeId === challengeId,
      );
      teamId = match?.teamId ?? null;
    } else {
      teamId = user.teams[0]?.teamId ?? null;
    }

    // Category-scoped stats (or global if no category).
    const categoryPoints = user.actions.reduce(
      (sum, action) => sum + action.points,
      0,
    );
    const categoryActionCount = user.actions.length;

    return NextResponse.json({
      streak: user.streak,
      lastActionDate: user.lastActionDate,
      teamId,
      globalPoints: categoryPoints,
      globalActionCount: categoryActionCount,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch user" },
      { status: 500 },
    );
  }
}
