/**
 * @file lib/constants.ts
 * @description Application-wide immutable constants for global scope and
 *   canonical Minnesota timezone calculations.
 */

/**
 * The permanent global challenge ID. Every user is auto-enrolled on first
 * visit; it represents the default All Activity dashboard experience.
 */
export const GLOBAL_CHALLENGE_ID = "global";

/**
 * Timezone for challenge days ("today", end-of-day, and grace-period cutoffs).
 */
export const APP_TIME_ZONE = "America/Chicago";
