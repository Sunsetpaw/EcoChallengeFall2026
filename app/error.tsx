/**
 * @file Global Next.js error boundary component with retry recovery.
 */

"use client";

import React from "react";

export interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function Error({
  error,
  reset,
}: ErrorPageProps): React.JSX.Element {
  return (
    // Tailwind utility classes kept contiguous on a single line (>80 cols).
    <div className="flex flex-col items-center justify-center min-h-screen p-4">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-red-600 mb-4">
          Something went wrong!
        </h2>
        <p className="text-gray-600 mb-4">
          {error.message || "An unexpected error occurred"}
        </p>
        {/* Tailwind utility classes kept contiguous on a single line. */}
        <button
          onClick={reset}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
