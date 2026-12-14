/**
 * @file Clerk sign-in route page.
 */

import React from "react";
import { SignIn } from "@clerk/nextjs";

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function SignInPage(): React.JSX.Element {
  return (
    // Tailwind utility classes kept contiguous on a single line (>80 cols).
    <div className="flex min-h-screen items-center justify-center bg-[#f5f5f3] px-4 py-8">
      <SignIn />
    </div>
  );
}
