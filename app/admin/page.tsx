/**
 * @file Admin Console overview entry route loading live telemetry for
 *   DashboardView.
 */

import React from "react";
import { getAdminDashboardTelemetry } from "@/app/actions/admin-dashboard";
import { DashboardView } from "./DashboardView";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard Overview | GreenStep Admin",
  description:
    "Real-time sustainability metrics, leaderboards, and recent activities.",
};

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default async function AdminDashboardPage(): Promise<React.JSX.Element> {
  const telemetry = await getAdminDashboardTelemetry();

  return <DashboardView telemetry={telemetry} />;
}
