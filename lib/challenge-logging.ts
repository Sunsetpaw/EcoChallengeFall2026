/**
 * @file lib/challenge-logging.ts
 * @description Participant logging eligibility, 14-day post-challenge grace
 *   period cutoffs (Issue #54), and Central timezone boundary math.
 */

import type { ChallengeStatus } from "@prisma/client";
import { APP_TIME_ZONE, GLOBAL_CHALLENGE_ID } from "@/lib/constants";

export const GRACE_PERIOD_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

interface LifecycleChallenge {
  readonly id: string;
  readonly status: ChallengeStatus;
  readonly endDate: Date | null;
}

// Returns APP_TIME_ZONE's offset from UTC at this instant in milliseconds,
// accounting for daylight saving transitions.
function timeZoneOffsetMs(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(date);
  const readPart = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((partItem) => partItem.type === type)?.value);
  const wallClockAsUTC = Date.UTC(
    readPart("year"),
    readPart("month") - 1,
    readPart("day"),
    readPart("hour"),
    readPart("minute"),
    readPart("second"),
  );
  return wallClockAsUTC - Math.floor(date.getTime() / 1000) * 1000;
}

// Computes midnight in APP_TIME_ZONE `days` after a stored UTC date, checking
// the DST offset twice in case a clock change occurs between passes.
function midnightInAppZone(date: Date, days: number): Date {
  const wallClock = date.getTime() + days * DAY_MS;
  const firstGuess = wallClock - timeZoneOffsetMs(new Date(wallClock));
  return new Date(wallClock - timeZoneOffsetMs(new Date(firstGuess)));
}

/**
 * Computes the exact instant when a challenge finishes (midnight APP_TIME_ZONE
 * after its calendar endDate).
 *
 * @param endDate - Challenge endDate stored as UTC midnight.
 * @returns Instant when the final challenge day ends.
 */
export function challengeEndsAt(endDate: Date): Date {
  return midnightInAppZone(endDate, 1);
}

/**
 * Computes the instant when the 14-day post-challenge logging grace period
 * closes in APP_TIME_ZONE.
 *
 * @param endDate - Challenge endDate stored as UTC midnight.
 * @returns Cutoff timestamp after which logging is rejected.
 */
export function loggingClosesAt(endDate: Date): Date {
  return midnightInAppZone(endDate, 1 + GRACE_PERIOD_DAYS);
}

/**
 * Returns the reason action logging is blocked for a challenge, or null when
 * participants are permitted to submit actions (including during the 14-day
 * grace period). The global challenge has no end date and stays open.
 *
 * @param challenge - Minimal challenge lifecycle fields.
 * @param now - Reference timestamp defaulting to current time.
 * @returns User-facing error reason or null when open.
 */
export function loggingBlockedReason(
  challenge: LifecycleChallenge,
  now: Date = new Date(),
): string | null {
  if (challenge.id === GLOBAL_CHALLENGE_ID) return null;
  if (challenge.status === "ARCHIVED") {
    return "This challenge has been archived.";
  }
  if (challenge.endDate && now >= loggingClosesAt(challenge.endDate)) {
    return (
      "The 2-week grace period for logging actions to this challenge has " +
      "ended."
    );
  }
  return null;
}

/**
 * Determines whether a challenge should appear in the participant dashboard
 * switcher (Active or Upcoming challenges still within their logging window).
 *
 * @param challenge - Minimal challenge lifecycle fields.
 * @param now - Reference timestamp defaulting to current time.
 * @returns True if visible in the participant switcher.
 */
export function isVisibleToParticipant(
  challenge: LifecycleChallenge,
  now: Date = new Date(),
): boolean {
  if (challenge.id === GLOBAL_CHALLENGE_ID) return true;
  if (challenge.status !== "ACTIVE" && challenge.status !== "UPCOMING") {
    return false;
  }
  return loggingBlockedReason(challenge, now) === null;
}

/**
 * Determines whether new participants can enroll via code or invite link
 * (not Completed/Archived and still before midnight after endDate).
 *
 * @param challenge - Minimal challenge lifecycle fields.
 * @param now - Reference timestamp defaulting to current time.
 * @returns True if new enrollments are accepted.
 */
export function isJoinable(
  challenge: LifecycleChallenge,
  now: Date = new Date(),
): boolean {
  if (challenge.id === GLOBAL_CHALLENGE_ID) return false;
  if (challenge.status === "COMPLETED" || challenge.status === "ARCHIVED") {
    return false;
  }
  return !challenge.endDate || now < challengeEndsAt(challenge.endDate);
}
