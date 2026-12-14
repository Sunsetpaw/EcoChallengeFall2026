/**
 * @file lib/participation.ts
 * @description Per-challenge participant deactivation checks and messaging.
 */

import { db } from "@/lib/db";

export const DEACTIVATED_IN_CHALLENGE_MESSAGE =
  "You've been deactivated from this challenge. Contact an admin if you " +
  "think this is a mistake.";

/**
 * Checks whether a participant has been deactivated within a specific
 * challenge while preserving their access across other challenges.
 *
 * @param userId - Database ID of the participant.
 * @param challengeId - Challenge ID to evaluate.
 * @returns True only when enrolled with a non-null deactivatedAt timestamp.
 */
export async function isDeactivatedInChallenge(
  userId: string,
  challengeId: string,
): Promise<boolean> {
  const enrollment = await db.userChallenge.findUnique({
    where: { userId_challengeId: { userId, challengeId } },
    select: { deactivatedAt: true },
  });
  return !!enrollment?.deactivatedAt;
}
