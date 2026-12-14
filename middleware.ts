/**
 * @file middleware.ts
 * @description Clerk Edge Middleware enforcing authentication on all non-public
 *   routes across the application.
 */

import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  // Evergreen general invitation link.
  "/join",
]);

// Default export required by Next.js middleware convention (exempt from the
// named-exports-only rule in code_guidelines.md).
export default clerkMiddleware(async (auth, request): Promise<void> => {
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Next.js static matcher requires a single contiguous regex string literal,
    // which exceeds 80 columns and cannot be split across expressions.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
