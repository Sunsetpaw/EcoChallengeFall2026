/**
 * @file Route loading skeleton shown instantly while Admin Console pages load.
 */

import React from "react";

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function AdminLoading(): React.JSX.Element {
  return (
    // Tailwind utility classes kept contiguous on single lines (>80 cols).
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-64 rounded-lg bg-slate-200" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-32 rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>
      <div className="h-72 rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}
