/**
 * @file app/api/team/list/route.ts
 * @description API endpoint listing teams and members scoped to a challenge.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * Handles GET requests for teams belonging to a specific challengeId.
 *
 * @param req - Incoming HTTP request with challengeId query parameter.
 * @returns JSON array of challenge teams and member summaries.
 */
export async function GET(req: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(req.url);
    const challengeId = searchParams.get("challengeId");

    // Teams are scoped to a challenge; without a context return empty list.
    if (!challengeId) {
      return NextResponse.json([]);
    }

    const teams = await db.team.findMany({
      where: { challengeId },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    return NextResponse.json(
      teams.map((team) => ({
        id: team.id,
        name: team.name,
        challengeId: team.challengeId,
        members: team.members.map((member) => ({
          id: member.user.id,
          name: member.user.name,
          email: member.user.email,
          teamId: member.teamId,
        })),
      })),
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch teams" },
      { status: 500 },
    );
  }
}
