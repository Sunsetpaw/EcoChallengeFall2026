/**
 * @file app/(dashboard)/dashboard/page.tsx
 * @description Server Component entrypoint for the participant dashboard.
 *   Resolves user identity, ensures global challenge enrollment, and passes
 *   scoped team memberships and initial streak stats to DashboardClient.
 */

import React from "react";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/authz";
import { db } from "@/lib/db";
import { GLOBAL_CHALLENGE_ID } from "@/lib/constants";
import { ensureGlobalChallengeExists } from "@/lib/global-challenge";
import { resolveOrCreateDashboardUser } from "@/lib/users";
import { DashboardClient } from "./DashboardClient";

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default async function DashboardPage(): Promise<React.JSX.Element> {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const email = user.emailAddresses[0]?.emailAddress;
  if (!email) {
    redirect("/sign-in");
  }

  const dbUser = await resolveOrCreateDashboardUser(user, email);

  if (!dbUser.onboarded) {
    redirect("/onboarding");
  }

  // Ensure user is enrolled in the global challenge only if not already joined
  const isEnrolledInGlobal = dbUser.challenges.length > 0;
  if (!isEnrolledInGlobal) {
    await ensureGlobalChallengeExists();
    await db.userChallenge.upsert({
      where: {
        userId_challengeId: {
          userId: dbUser.id,
          challengeId: GLOBAL_CHALLENGE_ID,
        },
      },
      update: {},
      create: { userId: dbUser.id, challengeId: GLOBAL_CHALLENGE_ID },
    });
  }

  const targetName = user.firstName || "User";
  // Pass all team memberships so the client can derive the active team
  // based on whichever challenge is currently selected.
  const teamMemberships = dbUser.teams.map(
    (membership: {
      teamId: string;
      team: { id: string; challengeId: string | null };
    }) => ({
      teamId: membership.teamId,
      challengeId: membership.team.challengeId,
    }),
  );

  return (
    <DashboardClient
      firstName={targetName}
      teamMemberships={teamMemberships}
      initialStreak={dbUser.streak}
      isAdmin={isAdminUser(user)}
    />
  );
}
