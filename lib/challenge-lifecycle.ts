/**
 * @file lib/challenge-lifecycle.ts
 * @description Challenge date and status transition validation rules shared
 *   across admin Server Actions and client challenge authoring forms.
 */

import type { ChallengeStatus } from "@prisma/client";
import { APP_TIME_ZONE } from "@/lib/constants";

const CLOSED_STATUSES: ChallengeStatus[] = ["COMPLETED", "ARCHIVED"];
const OPEN_STATUSES: ChallengeStatus[] = ["ACTIVE", "UPCOMING"];

/** Validation failure identifying the conflicting date or status field. */
export interface StatusDateCheck {
  readonly field: "status" | "startDate" | "endDate";
  readonly message: string;
}

/**
 * Formats a Date as YYYY-MM-DD in APP_TIME_ZONE (using en-CA ISO formatting)
 * so US evening edits never jump ahead to UTC's tomorrow.
 *
 * @param now - Reference timestamp defaulting to current time.
 * @returns YYYY-MM-DD calendar date string in APP_TIME_ZONE.
 */
export function todayISODate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Converts a stored UTC midnight Date back to a YYYY-MM-DD form string.
 *
 * @param date - Stored challenge boundary date or null.
 * @returns YYYY-MM-DD date string or empty string.
 */
export function toISODate(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : "";
}

/**
 * Infers initial ChallengeStatus from calendar start and end dates.
 *
 * @param startDate - Challenge start date (YYYY-MM-DD).
 * @param endDate - Challenge end date (YYYY-MM-DD).
 * @returns ACTIVE, UPCOMING, or COMPLETED status relative to todayISODate().
 */
export function statusForDates(
  startDate: string,
  endDate: string,
): ChallengeStatus {
  const today = todayISODate();
  if (endDate < today) return "COMPLETED";
  if (startDate <= today) return "ACTIVE";
  return "UPCOMING";
}

/**
 * Checks whether a challenge status prevents ongoing activity (Completed or
 * Archived).
 *
 * @param status - Target ChallengeStatus value.
 * @returns True if Completed or Archived.
 */
export function isClosedStatus(status: ChallengeStatus): boolean {
  return CLOSED_STATUSES.includes(status);
}

/**
 * Detects transitions reopening a closed challenge to Active or Upcoming.
 *
 * @param from - Current persisted ChallengeStatus.
 * @param to - Requested target ChallengeStatus.
 * @returns True when transitioning from Completed/Archived to Active/Upcoming.
 */
export function isReopening(
  from: ChallengeStatus,
  to: ChallengeStatus,
): boolean {
  return CLOSED_STATUSES.includes(from) && OPEN_STATUSES.includes(to);
}

/**
 * Validates that a selected status agrees with start/end dates. Completed and
 * Archived statuses are allowed with any dates so admins can close early.
 *
 * @param from - Existing challenge status.
 * @param to - Desired challenge status.
 * @param startDate - Start date string (YYYY-MM-DD).
 * @param endDate - End date string (YYYY-MM-DD).
 * @returns Null when consistent, otherwise field-scoped validation error.
 */
export function checkStatusAgainstDates(
  from: ChallengeStatus,
  to: ChallengeStatus,
  startDate: string,
  endDate: string,
): StatusDateCheck | null {
  const today = todayISODate();

  if (isReopening(from, to) && endDate < today) {
    return {
      field: "endDate",
      message: "Set an end date of today or later to reopen this challenge.",
    };
  }
  if (to === "ACTIVE" && startDate > today) {
    return {
      field: "status",
      message:
        "This challenge hasn't started yet. Choose Upcoming, or move the " +
        "start date to today or earlier.",
    };
  }
  if (to === "ACTIVE" && endDate < today) {
    return {
      field: "endDate",
      message:
        "An active challenge can't have already ended. Move the end date " +
        "to today or later.",
    };
  }
  if (to === "UPCOMING" && startDate <= today) {
    return {
      field: "status",
      message:
        "An upcoming challenge must start after today. Choose Active, or " +
        "move the start date later.",
    };
  }
  return null;
}
