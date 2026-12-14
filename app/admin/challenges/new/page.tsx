/**
 * @file Admin Console route to create a new sustainability challenge from
 *   scratch, from a template preset, or by cloning an existing challenge.
 */

// Runs in the browser: needed for form state and the submit handler.
"use client";

import React, { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { ArrowLeft, Sparkles, Layers, X, Copy } from "lucide-react";
import {
  getAdminTemplates,
  type AdminTemplateItem,
} from "@/app/actions/admin-templates";
import { normalizeActionCategory } from "@/lib/categories";
import {
  createAdminChallenge,
  getChallengeFormOptions,
} from "@/app/actions/admin-challenges";
import {
  ChallengeFormFields,
  DEFAULT_THEME_COLOR,
  EMPTY_CHALLENGE_VALUES,
  type ChallengeFormErrors,
  type ChallengeFormValues,
} from "../ChallengeFormFields";

// Derived server-action return type cannot be declared as an interface directly.
type FormOptions = Awaited<ReturnType<typeof getChallengeFormOptions>>;

interface StagedAction {
  catalogId?: string;
  title: string;
  description: string;
  category: string;
  points: number;
}

/**
 * Computes a local calendar YYYY-MM-DD date string shifted by `days`.
 *
 * Avoids `toISOString()` because UTC already flips to tomorrow on US evenings.
 *
 * @param days - Signed day offset from today.
 * @returns Local YYYY-MM-DD date string.
 */
function formatDateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

interface TemplateFormSeed {
  values: {
    name: string;
    category: string;
    description: string;
    themeColor: string;
    startDate: string;
    endDate: string;
  };
  actions: StagedAction[];
}

/**
 * Extracts initial challenge form fields and normalized actions from a preset.
 *
 * @param preset - Admin template configuration.
 * @returns Prefilled form values and staged actions.
 */
function fromTemplate(preset: AdminTemplateItem): TemplateFormSeed {
  return {
    values: {
      name: preset.name,
      category: preset.category,
      description: preset.description,
      themeColor: preset.themeColor || DEFAULT_THEME_COLOR,
      startDate: formatDateOffset(0),
      endDate: formatDateOffset(preset.days || 7),
    },
    actions: preset.actions.map((actionItem) => ({
      catalogId: actionItem.catalogId,
      title: actionItem.title,
      description: actionItem.description,
      category: normalizeActionCategory(actionItem.category),
      points: actionItem.points,
    })),
  };
}

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function NewChallengePage(): React.JSX.Element {
  const [options, setOptions] = useState<FormOptions>({
    departments: [],
    challenges: [],
  });
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [selectedCloneId, setSelectedCloneId] = useState<string>("");
  const [values, setValues] = useState<ChallengeFormValues>(
    EMPTY_CHALLENGE_VALUES,
  );
  const [stagedActions, setStagedActions] = useState<StagedAction[]>([]);

  const [presetList, setPresetList] = useState<AdminTemplateItem[]>([]);
  const [errors, setErrors] = useState<ChallengeFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  const challengesList = options.challenges;

  const setField = (field: keyof ChallengeFormValues, value: string): void =>
    setValues((current) => ({ ...current, [field]: value }));

  // Templates omit departments so existing admin department selections remain.
  const applyTemplateValues = (preset: AdminTemplateItem): void => {
    const { values: templateValues, actions } = fromTemplate(preset);
    setValues((current) => ({ ...current, ...templateValues }));
    setStagedActions(actions);
  };

  useEffect(() => {
    getAdminTemplates()
      .then((templates) => {
        setPresetList(templates);
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const templateId = params.get("template");
          if (templateId) {
            const found = templates.find((preset) => preset.id === templateId);
            if (found) {
              setSelectedTemplateId(found.id);
              const { values: templateValues, actions } = fromTemplate(found);
              setValues((current) => ({ ...current, ...templateValues }));
              setStagedActions(actions);
            }
          }
        }
      })
      .catch((err) => {
        unstable_rethrow(err);
        console.error("Failed to load templates:", err);
      });
  }, []);

  useEffect(() => {
    getChallengeFormOptions()
      .then(setOptions)
      .catch((err) => {
        unstable_rethrow(err);
        setFormError(
          "Couldn't load departments and past challenges. Refresh to try again.",
        );
      });
  }, []);

  const resetForm = (): void => {
    setSelectedTemplateId("");
    setSelectedCloneId("");
    setValues(EMPTY_CHALLENGE_VALUES);
    setStagedActions([]);
  };

  const applyTemplate = (templateId: string): void => {
    setSelectedCloneId("");
    setSelectedTemplateId(templateId);
    const preset = templateId
      ? presetList.find((item) => item.id === templateId)
      : undefined;
    if (!preset) {
      setStagedActions([]);
      return;
    }
    applyTemplateValues(preset);
  };

  const applyClone = (challengeId: string): void => {
    setSelectedTemplateId("");
    setSelectedCloneId(challengeId);
    if (!challengeId) {
      setStagedActions([]);
      return;
    }

    const pastChallenge = challengesList.find(
      (challenge) => challenge.id === challengeId,
    );
    if (!pastChallenge) return;

    setValues({
      name: `${pastChallenge.name} (Clone)`,
      category: pastChallenge.category ?? "",
      departmentId: pastChallenge.departmentId ?? "",
      themeColor: pastChallenge.themeColor || DEFAULT_THEME_COLOR,
      description: pastChallenge.description ?? "",
      startDate: formatDateOffset(0),
      endDate: formatDateOffset(7),
    });

    setStagedActions(
      pastChallenge.actions.map((actionItem) => ({
        catalogId: actionItem.catalogId,
        title: actionItem.title,
        description: actionItem.description ?? "",
        category: normalizeActionCategory(actionItem.category),
        points: actionItem.points,
      })),
    );
  };

  // Validation runs on server (Zod); success redirects to challenge directory.
  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setErrors({});
    setFormError(null);

    startSaving(async () => {
      const result = await createAdminChallenge(formData);
      if (result?.fieldErrors) setErrors(result.fieldErrors);
      if (result?.error) setFormError(result.error);
    });
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <Link
        href="/admin/challenges"
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to challenges
      </Link>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          New Challenge
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Set up a new sustainability sprint from scratch, clone a past
          challenge, or fast-track with an MPCA template.
        </p>
      </div>

      {/* Quick Start Card: Both Templates and Clone past challenge */}
      <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-700" />
            <h2 className="text-sm font-bold text-emerald-950">
              Quick Start: Apply Template or Clone Challenge
            </h2>
          </div>
          {(selectedTemplateId || selectedCloneId) && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Reset Form
            </button>
          )}
        </div>

        <p className="text-xs text-emerald-800 leading-relaxed">
          Auto-fill parameters and pre-stage action items from a pre-configured
          template or previous campus challenge.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-[11px] font-bold text-emerald-900 uppercase tracking-wider mb-1">
              From Template:
            </label>
            <select
              value={selectedTemplateId}
              onChange={(event) => applyTemplate(event.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-emerald-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium"
            >
              <option value="">Select a template...</option>
              {presetList.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name} ({preset.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-emerald-900 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Copy className="w-3 h-3" />
              Clone Past Challenge:
            </label>
            <select
              value={selectedCloneId}
              onChange={(event) => applyClone(event.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-emerald-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium"
            >
              <option value="">Select a past challenge...</option>
              {challengesList.map((challenge) => (
                <option key={challenge.id} value={challenge.id}>
                  {challenge.name} ({challenge.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-emerald-700">
            {stagedActions.length > 0
              ? `${stagedActions.length} action items will be cloned and attached.`
              : "Or fill out the form manually below."}
          </span>
          <Link
            href="/admin/templates"
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 underline"
          >
            Manage Templates &rarr;
          </Link>
        </div>
      </div>

      {/* Main Creation Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5"
      >
        <input
          type="hidden"
          name="actions"
          value={JSON.stringify(stagedActions)}
        />

        {formError && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </p>
        )}

        <ChallengeFormFields
          values={values}
          onChange={setField}
          errors={errors}
          departments={options.departments}
        />

        {/* Staged Actions Preview when Template or Clone Applied */}
        {stagedActions.length > 0 && (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Bundled Actions to Attach ({stagedActions.length})
                </h3>
              </div>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full ring-1 ring-emerald-200">
                +
                {stagedActions.reduce(
                  (sum, actionItem) => sum + (Number(actionItem.points) || 0),
                  0,
                )}{" "}
                total pts
              </span>
            </div>

            <p className="text-xs text-slate-500">
              These actions will be created and automatically attached to the new
              challenge upon submission.
            </p>
            {errors.actions && (
              <p className="text-xs text-red-600">{errors.actions}</p>
            )}

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {stagedActions.map((action, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900 truncate">
                      {action.title}
                    </div>
                    <p className="text-slate-500 truncate mt-0.5">
                      {action.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200 text-[10px] font-semibold">
                      {action.category}
                    </span>
                    <span className="font-bold text-emerald-700">
                      +{action.points} pts
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            A unique 6-character join code is generated automatically.
          </p>
          <div className="flex gap-3">
            {/* Tailwind utility classes kept contiguous on single lines. */}
            <Link
              href="/admin/challenges"
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
            >
              {isSaving ? "Creating…" : "Create Challenge"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
