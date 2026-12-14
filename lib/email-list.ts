/**
 * @file lib/email-list.ts
 * @description Shared email list parser and invitation outcome interfaces used
 *   by both the admin invite form and invitation server utilities.
 */

// Upper bound per admin submission to stay well inside Clerk's API rate limits.
export const MAX_INVITES_PER_BATCH = 200;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Union type cannot be represented as an interface (exempt from Rule 10).
export type InviteStatus = "invited" | "already_member" | "failed";

/** Per-address result from sending a Clerk onboarding invitation. */
export interface InviteResult {
  readonly email: string;
  readonly status: InviteStatus;
  readonly error?: string;
}

/** Parsed unique email addresses partitioned by format validity. */
export interface ParsedEmailList {
  readonly valid: string[];
  readonly invalid: string[];
}

/**
 * Splits pasted text into unique, lowercased email addresses.
 *
 * @param raw - Emails separated by commas, semicolons, whitespace, or lines.
 * @returns Valid deduplicated addresses and tokens failing email validation.
 */
export function parseEmailList(raw: string): ParsedEmailList {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  const valid = [
    ...new Set(tokens.filter((token) => EMAIL_PATTERN.test(token))),
  ];
  const invalid = [
    ...new Set(tokens.filter((token) => !EMAIL_PATTERN.test(token))),
  ];
  return { valid, invalid };
}
