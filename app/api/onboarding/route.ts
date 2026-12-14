/**
 * @file app/api/onboarding/route.ts
 * @description API endpoints loading onboarding department options and saving
 *   first-run participant department binding plus initial past actions.
 */

import { auth } from "@clerk/nextjs/server";
import { ActionCategory } from "@prisma/client";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { GLOBAL_CHALLENGE_ID } from "@/lib/constants";
import { ensureGlobalChallengeExists } from "@/lib/global-challenge";

interface OnboardingAction {
  readonly actionType: string;
  readonly category: ActionCategory;
  readonly points: number;
}

/**
 * Loads departments and any pre-assigned department for the onboarding picker.
 *
 * @returns JSON list of departments and assignedDepartmentId if already set.
 */
export async function GET(): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [departments, user] = await Promise.all([
      db.department.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      db.user.findUnique({
        where: { clerkId: userId },
        select: { departmentId: true },
      }),
    ]);
    return NextResponse.json({
      departments,
      assignedDepartmentId: user?.departmentId ?? null,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to load departments" },
      { status: 500 },
    );
  }
}

/**
 * Completes participant onboarding by storing selected past actions and
 * department membership.
 *
 * @param req - Incoming HTTP request with departmentId and initial actions.
 * @returns JSON `{ success: true }` or error status.
 */
export async function POST(req: Request): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureGlobalChallengeExists();

    const body = await req.json();
    const {
      departmentId,
      actions,
    }: { departmentId?: string; actions: OnboardingAction[] } = body;

    const user = await db.user.findUnique({
      where: { clerkId: userId },
      include: { challenges: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Tag onboarding actions to the user's most recent named challenge, or
    // fall back to global so actions are never orphaned.
    const specificChallenge = user.challenges.find(
      (enrollment) => enrollment.challengeId !== GLOBAL_CHALLENGE_ID,
    );
    const challengeId = specificChallenge?.challengeId ?? GLOBAL_CHALLENGE_ID;

    if (actions.length > 0) {
      await db.action.createMany({
        data: actions.map((action) => ({
          userId: user.id,
          category: action.category,
          actionType: action.actionType,
          points: action.points,
          challengeId,
        })),
      });
    }

    // A department pre-assigned via invite or /join wins over the onboarding
    // pick. Both department fields stay synced for legacy Users filters.
    const department =
      !user.departmentId && departmentId
        ? await db.department.findUnique({
            where: { id: departmentId },
            select: { id: true, name: true },
          })
        : null;

    await db.user.update({
      where: { id: user.id },
      data: {
        onboarded: true,
        ...(department && {
          departmentId: department.id,
          departmentName: department.name,
        }),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to complete onboarding" },
      { status: 500 },
    );
  }
}
