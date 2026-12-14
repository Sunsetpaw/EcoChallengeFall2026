/**
 * @file app/api/challenge/leave/route.ts
 * @description API endpoint allowing active participants to leave a named
 *   challenge while blocking deactivated members from bypassing deactivation.
 */

import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { GLOBAL_CHALLENGE_ID } from "@/lib/constants";
import { DEACTIVATED_IN_CHALLENGE_MESSAGE } from "@/lib/participation";

/**
 * Handles DELETE requests removing the signed-in user's enrollment and team
 * membership from a challenge.
 *
 * @param req - Incoming HTTP request with `{ challengeId }`.
 * @returns JSON confirmation or error payload.
 */
export async function DELETE(req: Request): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { challengeId } = await req.json();
    if (!challengeId) {
      return NextResponse.json(
        { error: "challengeId is required" },
        { status: 400 },
      );
    }

    if (challengeId === GLOBAL_CHALLENGE_ID) {
      return NextResponse.json(
        { error: "The default All Activity challenge cannot be left." },
        { status: 400 },
      );
    }

    const user = await db.user.findUnique({ where: { clerkId: userId } });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const membership = await db.userChallenge.findUnique({
      where: {
        userId_challengeId: { userId: user.id, challengeId },
      },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "You are not a member of this challenge." },
        { status: 404 },
      );
    }

    // Leaving and rejoining would create a fresh active enrollment, so
    // deactivated participants must remain enrolled as deactivated.
    if (membership.deactivatedAt) {
      return NextResponse.json(
        { error: DEACTIVATED_IN_CHALLENGE_MESSAGE },
        { status: 403 },
      );
    }

    await db.$transaction([
      db.teamMember.deleteMany({
        where: { userId: user.id, team: { challengeId } },
      }),
      db.userChallenge.delete({
        where: {
          userId_challengeId: { userId: user.id, challengeId },
        },
      }),
    ]);

    return NextResponse.json({ success: true, challengeId });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to leave challenge" },
      { status: 500 },
    );
  }
}
