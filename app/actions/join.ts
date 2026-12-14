/**
 * @file Public server action for self-service challenge/program invitation
 *   requests on the evergreen `/join` route.
 */

"use server";

import { db } from "@/lib/db";
import { isJoinable } from "@/lib/challenge-logging";
import { parseEmailList } from "@/lib/email-list";
import { appUrl, inviteParticipant } from "@/lib/invitations";

export interface JoinRequestResult {
  status?: "invited" | "already_member";
  error?: string;
}

export interface RequestJoinInput {
  email: string;
  departmentId: string;
  challengeCode?: string;
}

/**
 * Checks whether an email address matches the configured domain allow-list.
 *
 * @param email - Normalized lowercase email address.
 * @returns True when JOIN_ALLOWED_EMAIL_DOMAINS is empty or matches.
 */
function isAllowedDomain(email: string): boolean {
  // Optional comma-separated allow-list (e.g. "stpaul.gov,minneapolismn.gov");
  // empty allows any domain
  const allowed = (process.env.JOIN_ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  const domain = email.split("@")[1];
  return allowed.some(
    (allowedDomain) =>
      domain === allowedDomain || domain.endsWith(`.${allowedDomain}`),
  );
}

/**
 * Handles the evergreen /join link: emails the visitor a Clerk invitation and
 * pre-creates their pending user with the department they picked.
 *
 * @param input - Visitor email, selected department ID, and optional code.
 * @returns `{ status }` on success, or `{ error }` with a visitor-safe message.
 *
 * Intent: Public, unauthenticated action so it only invites the typed address
 * and never grants roles. Set JOIN_ALLOWED_EMAIL_DOMAINS to restrict domains.
 */
export async function requestJoinInvitation(
  input: RequestJoinInput,
): Promise<JoinRequestResult> {
  const { valid } = parseEmailList(input.email);
  if (valid.length !== 1) {
    return { error: "Enter a single valid email address." };
  }
  const email = valid[0];
  if (!isAllowedDomain(email)) {
    return { error: "Please use your work email address." };
  }

  const department = await db.department.findUnique({
    where: { id: input.departmentId },
    select: { id: true },
  });
  if (!department) {
    return { error: "Please choose your department." };
  }

  const challenge = input.challengeCode
    ? await db.challenge.findUnique({
        where: { code: input.challengeCode.toUpperCase() },
        select: { id: true, status: true, endDate: true },
      })
    : null;
  const challengeId =
    challenge && isJoinable(challenge) ? challenge.id : null;

  const result = await inviteParticipant(
    email,
    department.id,
    await appUrl("/sign-up"),
    challengeId,
  );
  if (result.status === "failed") {
    return {
      error: "We couldn't send your invitation. Please try again shortly.",
    };
  }
  return { status: result.status };
}
