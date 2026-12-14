/**
 * @file app/api/team/join/route.ts
 * @description API endpoint enrolling an active participant onto a challenge
 *   team while enforcing single-team-per-challenge and deactivation guards.
 */

import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  DEACTIVATED_IN_CHALLENGE_MESSAGE,
  isDeactivatedInChallenge,
} from "@/lib/participation";

/**
 * Handles POST requests adding the signed-in user to the specified team.
 *
 * @param req - Incoming HTTP request with `{ teamId }`.
 * @returns JSON `{ success: true, teamId }` or error response.
 */
export async function POST(req: Request): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { teamId } = body;

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 },
      );
    }

    const team = await db.team.findUnique({ where: { id: teamId } });
    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    const user = await db.user.findUnique({
      where: { clerkId: userId },
      include: {
        teams: { include: { team: { select: { challengeId: true } } } },
        challenges: { select: { challengeId: true } },
      },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Team belongs to a challenge: verify enrollment and single-team rule.
    if (team.challengeId) {
      const inChallenge = user.challenges.some(
        (enrollment) => enrollment.challengeId === team.challengeId,
      );
      if (!inChallenge) {
        return NextResponse.json(
          { error: "You must join the challenge before picking a team" },
          { status: 400 },
        );
      }

      const alreadyOnTeamInChallenge = user.teams.some(
        (membership) => membership.team.challengeId === team.challengeId,
      );
      if (alreadyOnTeamInChallenge) {
        return NextResponse.json(
          { error: "You are already on a team in this challenge" },
          { status: 400 },
        );
      }
    }

    if (user.teams.some((membership) => membership.teamId === teamId)) {
      return NextResponse.json(
        { error: "You are already a member of this team" },
        { status: 400 },
      );
    }

    if (
      team.challengeId &&
      (await isDeactivatedInChallenge(user.id, team.challengeId))
    ) {
      return NextResponse.json(
        { error: DEACTIVATED_IN_CHALLENGE_MESSAGE },
        { status: 403 },
      );
    }

    await db.teamMember.create({ data: { userId: user.id, teamId } });

    return NextResponse.json({ success: true, teamId });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to join team" },
      { status: 500 },
    );
  }
}
