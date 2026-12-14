/**
 * @file lib/global-challenge.ts
 * @description Ensures the permanent "global" Challenge row exists in Neon
 *   before recording default or fallback participant actions.
 */

import { db } from "@/lib/db";
import { GLOBAL_CHALLENGE_ID } from "@/lib/constants";

/**
 * Idempotently upserts the permanent global Challenge record.
 *
 * @returns Promise resolving once the global Challenge row is guaranteed.
 */
export async function ensureGlobalChallengeExists(): Promise<void> {
  await db.challenge.upsert({
    where: { id: GLOBAL_CHALLENGE_ID },
    update: {},
    create: {
      id: GLOBAL_CHALLENGE_ID,
      name: "GreenStep",
      code: "__GLOBAL__",
      startDate: null,
      endDate: null,
    },
  });
}
