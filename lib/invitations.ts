/**
 * @file lib/invitations.ts
 * @description Clerk email invitation dispatch, pending User row creation,
 *   challenge pre-enrollment, and pending invitation revocation utilities.
 */

import { headers } from "next/headers";
import { clerkClient } from "@clerk/nextjs/server";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { UserStatus } from "@prisma/client";
import { db } from "@/lib/db";
import type { InviteResult } from "@/lib/email-list";

// Clerk API calls in flight concurrently while dispatching a batch.
const INVITE_CONCURRENCY = 5;

/**
 * Builds the absolute URL of an app path from the incoming request headers so
 * invitation links target whichever deployment received the request.
 *
 * @param path - Relative path starting with "/".
 * @returns Absolute HTTP(S) URL for the current deployment.
 */
export async function appUrl(path: string): Promise<string> {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3000";
  const proto =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}${path}`;
}

function errorMessage(err: unknown): string {
  if (isClerkAPIResponseError(err)) {
    return (
      err.errors[0]?.longMessage ??
      err.errors[0]?.message ??
      err.message
    );
  }
  return err instanceof Error ? err.message : "Something went wrong";
}

/**
 * Sends one Clerk invitation email and pre-creates (or refreshes) the pending
 * User row with optional department and challenge enrollment bindings.
 *
 * Intent: Clerk sends the email first so failed deliveries never leave phantom
 * "Invited" rows behind. Pending rows link by email when the user signs in.
 *
 * @param email - Lowercased email address to invite.
 * @param departmentId - Department ID to pre-assign, or null.
 * @param redirectUrl - Absolute sign-up URL opened by the invitation link.
 * @param challengeId - Optional challenge ID to pre-enroll the invitee into.
 * @returns Outcome for this email; never throws so batch invites keep running.
 */
export async function inviteParticipant(
  email: string,
  departmentId: string | null,
  redirectUrl: string,
  challengeId: string | null = null,
): Promise<InviteResult> {
  try {
    const existingUser = await db.user.findUnique({ where: { email } });
    if (existingUser?.clerkId) return { email, status: "already_member" };

    const department = departmentId
      ? await db.department.findUnique({
          where: { id: departmentId },
          select: { id: true, name: true },
        })
      : null;

    const client = await clerkClient();
    await client.invitations.createInvitation({
      emailAddress: email,
      redirectUrl,
      ignoreExisting: true,
    });

    // Keep both department fields synced: Users filters legacy name; Groups uses id.
    const departmentData = department
      ? { departmentId: department.id, departmentName: department.name }
      : {};
    const pendingUser = existingUser
      ? await db.user.update({
          where: { id: existingUser.id },
          data: departmentData,
        })
      : await db.user.create({
          data: {
            email,
            name: email.split("@")[0],
            status: UserStatus.INVITED,
            ...departmentData,
          },
        });

    if (challengeId) {
      await db.userChallenge.upsert({
        where: {
          userId_challengeId: { userId: pendingUser.id, challengeId },
        },
        update: {},
        create: { userId: pendingUser.id, challengeId },
      });
    }

    return { email, status: "invited" };
  } catch (err) {
    console.error(`Failed to invite ${email}:`, err);
    return { email, status: "failed", error: errorMessage(err) };
  }
}

/**
 * Invites a list of addresses with bounded concurrency, preserving input order.
 *
 * @param emails - Deduplicated, lowercased target email addresses.
 * @param departmentId - Optional department ID to assign across the batch.
 * @param redirectUrl - Absolute sign-up URL opened by each invitation.
 * @returns Ordered list of per-email invitation results.
 */
export async function inviteParticipants(
  emails: string[],
  departmentId: string | null,
  redirectUrl: string,
): Promise<InviteResult[]> {
  const results: InviteResult[] = [];
  for (let offset = 0; offset < emails.length; offset += INVITE_CONCURRENCY) {
    const chunk = emails.slice(offset, offset + INVITE_CONCURRENCY);
    const settled = await Promise.all(
      chunk.map((email) =>
        inviteParticipant(email, departmentId, redirectUrl),
      ),
    );
    results.push(...settled);
  }
  return results;
}

/**
 * Revokes any pending Clerk invitations for an email address.
 *
 * @param email - Target email address whose pending invitations should expire.
 * @returns Promise resolving once pending Clerk invitations are revoked.
 */
export async function revokePendingInvitations(email: string): Promise<void> {
  const client = await clerkClient();
  const { data: pendingInvites } = await client.invitations.getInvitationList({
    status: "pending",
    query: email,
  });
  await Promise.all(
    pendingInvites
      .filter(
        (invitation) =>
          invitation.emailAddress.toLowerCase() === email.toLowerCase(),
      )
      .map((invitation) => client.invitations.revokeInvitation(invitation.id)),
  );
}
