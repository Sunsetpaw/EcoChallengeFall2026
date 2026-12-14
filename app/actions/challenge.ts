/**
 * @file Participant-facing server actions for challenge creation, joining, and
 *   listing joined challenges.
 */

"use server";

import { Challenge, UserChallenge } from "@prisma/client";
import { db } from "@/lib/db";
import { isCurrentUserAdmin } from "@/lib/authz";
import { auth } from "@clerk/nextjs/server";
import { isJoinable, isVisibleToParticipant } from "@/lib/challenge-logging";

export interface CreateChallengeInput {
  name: string;
  startDate?: Date;
  endDate?: Date;
}

/**
 * Generates a unique 6-character uppercase alphanumeric challenge invite code.
 *
 * @returns An unused challenge code guaranteed not to collide in the database.
 */
async function generateUniqueChallengeCode(): Promise<string> {
  let code = "";
  do {
    code = Math.random().toString(36).substring(2, 8).toUpperCase();
  } while (await db.challenge.findUnique({ where: { code } }));
  return code;
}

/**
 * Creates a new challenge as an administrator and enrolls the creator.
 *
 * @param data - Challenge name and optional start/end date bounds.
 * @returns The newly created Challenge record.
 */
export async function createChallenge(
  data: CreateChallengeInput,
): Promise<Challenge> {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  if (!(await isCurrentUserAdmin())) throw new Error("Forbidden");

  const user = await db.user.findUnique({ where: { clerkId: userId } });
  if (!user) throw new Error("User not found");
  if (!data.name.trim()) throw new Error("Challenge name is required");

  const code = await generateUniqueChallengeCode();

  const challenge = await db.challenge.create({
    data: {
      name: data.name.trim(),
      code,
      startDate: data.startDate,
      endDate: data.endDate,
    },
  });

  // Automatically join the user to the challenge they created
  await db.userChallenge.create({
    data: {
      userId: user.id,
      challengeId: challenge.id,
    },
  });

  return challenge;
}

/**
 * Joins the authenticated participant to a challenge using its invite code.
 *
 * @param code - Invite code entered by the participant (case-insensitive).
 * @returns The newly created UserChallenge membership record.
 */
export async function joinChallenge(code: string): Promise<UserChallenge> {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({ where: { clerkId: userId } });
  if (!user) throw new Error("User not found");

  const challenge = await db.challenge.findUnique({
    where: { code: code.toUpperCase() },
  });

  if (!challenge || challenge.id === "global") {
    throw new Error("Invalid challenge code");
  }

  if (!isJoinable(challenge)) {
    throw new Error("This challenge has ended");
  }

  const existing = await db.userChallenge.findUnique({
    where: {
      userId_challengeId: {
        userId: user.id,
        challengeId: challenge.id,
      },
    },
  });

  if (existing) {
    throw new Error("You have already joined this challenge");
  }

  const join = await db.userChallenge.create({
    data: {
      userId: user.id,
      challengeId: challenge.id,
    },
  });

  return join;
}

/**
 * Lists challenges visible in the authenticated participant's switcher.
 *
 * @returns Joined Challenge records filtering out archived or expired ones.
 */
export async function getUserChallenges(): Promise<Challenge[]> {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkId: userId },
    include: {
      challenges: {
        include: {
          challenge: true,
        },
      },
    },
  });

  if (!user) throw new Error("User not found");

  // #54: completed/archived challenges, and ones past their logging grace
  // period, are omitted from the switcher (the global challenge always stays)
  const now = new Date();
  return user.challenges
    .map((membership) => membership.challenge)
    .filter((challenge) => isVisibleToParticipant(challenge, now));
}
