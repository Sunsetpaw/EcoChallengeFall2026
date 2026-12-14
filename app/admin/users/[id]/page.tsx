/**
 * @file Admin user profile detail route resolving live user metrics and role
 *   controls.
 */

import React from "react";
import { notFound } from "next/navigation";
import { getAdminUserDetail } from "@/app/actions/admin-users";
import { isCurrentUserSuperAdmin } from "@/lib/authz";
import { UserDetail } from "./UserDetail";

export const dynamic = "force-dynamic";

export interface UserProfilePageProps {
  params: Promise<{ id: string }>;
}

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default async function UserProfilePage({
  params,
}: UserProfilePageProps): Promise<React.JSX.Element> {
  const { id } = await params;
  const [user, isSuperAdmin] = await Promise.all([
    getAdminUserDetail(id),
    isCurrentUserSuperAdmin(),
  ]);

  if (!user) notFound();

  return <UserDetail user={user} isSuperAdmin={isSuperAdmin} />;
}
