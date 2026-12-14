/**
 * @file next.config.ts
 * @description Next.js configuration maintaining backward-compatible redirects
 *   for consolidated /admin routes.
 */

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects(): Promise<
    { source: string; destination: string; permanent: boolean }[]
  > {
    return [
      // Keep old /admin/admin bookmarks working after console consolidation.
      {
        source: "/admin/admin/:path*",
        destination: "/admin/:path*",
        permanent: true,
      },
      // Admins and SuperAdmins share one console with role-gated controls.
      {
        source: "/superadmin/:path*",
        destination: "/admin/:path*",
        permanent: false,
      },
    ];
  },
};

// Default export required by Next.js configuration loader (exempt from the
// named-exports-only rule in code_guidelines.md).
export default nextConfig;
