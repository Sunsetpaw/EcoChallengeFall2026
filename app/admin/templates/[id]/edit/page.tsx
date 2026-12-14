/**
 * @file Admin route loading a template by ID into TemplateForm for editing.
 */

"use client";

import React, { use, useState, useEffect } from "react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { TemplateForm } from "../../TemplateForm";
import {
  getAdminTemplateById,
  type AdminTemplateItem,
} from "@/app/actions/admin-templates";

export interface EditTemplatePageProps {
  params: Promise<{ id: string }>;
}

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function EditTemplatePage({
  params,
}: EditTemplatePageProps): React.JSX.Element {
  const { id } = use(params);
  const [mounted, setMounted] = useState(false);
  const [template, setTemplate] = useState<AdminTemplateItem | null>(null);

  useEffect(() => {
    getAdminTemplateById(id)
      .then((data) => {
        setTemplate(data);
        setMounted(true);
      })
      .catch((err) => {
        unstable_rethrow(err);
        console.error("Failed to load template:", err);
        setMounted(true);
      });
  }, [id]);

  if (!mounted) {
    return (
      // Tailwind utility classes kept contiguous on single lines (>80 cols).
      <div className="p-8 text-center text-slate-500">
        <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        Loading template configuration from database...
      </div>
    );
  }

  if (!template) {
    return (
      // Tailwind utility classes kept contiguous on single lines (>80 cols).
      <div className="space-y-4">
        <Link
          href="/admin/templates"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to templates
        </Link>
        <div className="p-12 text-center bg-white border border-slate-200 rounded-xl">
          <h2 className="text-lg font-bold text-slate-900">
            Template Not Found
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            The template with ID &ldquo;{id}&rdquo; could not be found.
          </p>
          <Link
            href="/admin/templates"
            className="inline-block mt-4 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            Return to Templates Directory
          </Link>
        </div>
      </div>
    );
  }

  return <TemplateForm initialData={template} isEdit={true} />;
}
