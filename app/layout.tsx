/**
 * @file Root Next.js App Router layout configuring Clerk authentication and
 *   global stylesheet imports.
 */

import type { Metadata } from "next";
import React from "react";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "GreenStep",
  description: "Gamified employee sustainability challenge platform",
  icons: {
    icon: "/favicon.ico",
  },
};

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
