/**
 * @file lib/challenge-invite.ts
 * @description Helper building shareable relative invite URLs for challenges.
 */

/**
 * Constructs the /join invite path pre-filled with a challenge code and
 * optional department identifier.
 *
 * @param code - Six-character challenge join code.
 * @param departmentId - Optional department ID to preselect on /join.
 * @returns Relative URL path starting with "/join?".
 */
export function challengeInvitePath(
  code: string,
  departmentId?: string | null,
): string {
  const params = new URLSearchParams({ code });
  if (departmentId) params.set("dept", departmentId);
  return `/join?${params}`;
}
