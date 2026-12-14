"use client";

/**
 * @file components/admin/CopyJoinLinkButton.tsx
 * @description Button copying the evergreen /join invitation URL for admins.
 */

import React, { useState } from "react";
import { Check, Link2 } from "lucide-react";

/**
 * Copies the evergreen general invitation link (/join on the current host) to
 * the clipboard.
 *
 * Intent: The link never expires, so admins can paste it into staff newsletters
 * or onboarding emails once and keep reusing it.
 *
 * @returns React JSX element rendering the copy button.
 */
export function CopyJoinLinkButton(): React.JSX.Element {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async (): Promise<void> => {
    const joinUrl = `${window.location.origin}/join`;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked (e.g. insecure origin); fall back to prompt.
      window.prompt("Copy the invitation link:", joinUrl);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopyLink}
      title="Anyone with this link can request an invitation. It never expires."
      // Single-line Tailwind className preserved to avoid utility churn.
      className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors shadow-sm"
    >
      {copied ? (
        <Check className="w-4 h-4 text-emerald-600" />
      ) : (
        <Link2 className="w-4 h-4 text-slate-500" />
      )}
      {copied ? "Link copied" : "Copy Invite Link"}
    </button>
  );
}
