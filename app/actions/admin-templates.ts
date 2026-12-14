/**
 * @file Server actions for managing reusable ChallengeTemplate records in the
 *   Admin Console.
 */

"use server";

import { revalidatePath } from "next/cache";
import { ChallengeTemplate, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin, requireSuperAdmin } from "@/lib/authz";

const TEMPLATES_PATH = "/admin/templates";
const NEW_CHALLENGE_PATH = "/admin/challenges/new";

export interface TemplateActionItem {
  catalogId?: string;
  title: string;
  description: string;
  category: string;
  points: number;
}

export interface AdminTemplateItem {
  id: string;
  name: string;
  code?: string;
  description: string;
  category: string;
  categories: string[];
  duration: string;
  days: number;
  themeColor: string;
  actions: TemplateActionItem[];
  createdAt: Date;
}

export interface CreateTemplateInput {
  name: string;
  description?: string;
  category?: string;
  categories?: string[];
  themeColor?: string;
  actions?: TemplateActionItem[];
}

export interface UpdateTemplateInput {
  name?: string;
  description?: string;
  category?: string;
  categories?: string[];
  themeColor?: string;
  actions?: TemplateActionItem[];
}

export interface CreateTemplateResult {
  success: boolean;
  template?: AdminTemplateItem;
  error?: string;
}

export interface TemplateMutationResult {
  success: boolean;
  error?: string;
}

/**
 * Normalizes a list of template action definitions for storage or API output.
 *
 * @param rawActions - Array of raw template actions.
 * @returns Normalized array of TemplateActionItem objects.
 */
function normalizeTemplateActions(
  rawActions: TemplateActionItem[] | undefined,
): TemplateActionItem[] {
  return (rawActions || []).map((actionItem) => ({
    catalogId: actionItem.catalogId,
    title: actionItem.title,
    description: actionItem.description ?? "",
    category: actionItem.category,
    points: actionItem.points,
  }));
}

/**
 * Maps a persisted ChallengeTemplate Prisma record into an AdminTemplateItem.
 *
 * @param template - Prisma ChallengeTemplate row.
 * @returns AdminTemplateItem view model.
 */
function mapTemplateItem(template: ChallengeTemplate): AdminTemplateItem {
  const rawActions =
    (template.actions as unknown as TemplateActionItem[]) || [];
  const primaryCategory = template.categories[0] || "General Sustainability";
  return {
    id: template.id,
    name: template.name,
    description: template.description ?? "",
    category: primaryCategory,
    categories: template.categories,
    duration: "1 week",
    days: 7,
    themeColor: template.themeColor ?? "#10B981",
    actions: normalizeTemplateActions(rawActions),
    createdAt: template.createdAt,
  };
}

/**
 * Lists all saved challenge templates ordered newest first.
 *
 * @returns Array of AdminTemplateItem view models.
 */
export async function getAdminTemplates(): Promise<AdminTemplateItem[]> {
  await requireAdmin();

  const templates = await db.challengeTemplate.findMany({
    orderBy: { createdAt: "desc" },
  });

  return templates.map(mapTemplateItem);
}

/**
 * Fetches a single challenge template by ID.
 *
 * @param id - Template record ID.
 * @returns Matching AdminTemplateItem or null if not found.
 */
export async function getAdminTemplateById(
  id: string,
): Promise<AdminTemplateItem | null> {
  await requireAdmin();

  const template = await db.challengeTemplate.findUnique({
    where: { id },
  });
  if (!template) return null;

  return mapTemplateItem(template);
}

/**
 * Creates a new reusable challenge template.
 *
 * @param data - Template metadata and default actions.
 * @returns Result object containing the created template or an error message.
 */
export async function createAdminTemplate(
  data: CreateTemplateInput,
): Promise<CreateTemplateResult> {
  await requireAdmin();

  try {
    const categories = data.categories?.length
      ? data.categories
      : data.category
        ? [data.category]
        : ["General Sustainability"];

    const normalizedActions = normalizeTemplateActions(data.actions);
    const actionsJson = normalizedActions as unknown as Prisma.InputJsonValue;

    const created = await db.challengeTemplate.create({
      data: {
        name: data.name.trim(),
        description: data.description?.trim() || null,
        categories,
        themeColor: data.themeColor || "#10B981",
        actions: actionsJson,
      },
    });

    revalidatePath(TEMPLATES_PATH);
    revalidatePath(NEW_CHALLENGE_PATH);

    return {
      success: true,
      template: {
        ...mapTemplateItem(created),
        actions: normalizedActions,
      },
    };
  } catch (err) {
    console.error("Failed to create template:", err);
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Failed to create template",
    };
  }
}

/**
 * Updates an existing challenge template.
 *
 * @param id - Template record ID.
 * @param data - Partial template fields to update.
 * @returns Mutation status payload.
 */
export async function updateAdminTemplate(
  id: string,
  data: UpdateTemplateInput,
): Promise<TemplateMutationResult> {
  await requireAdmin();

  try {
    const updateData: Prisma.ChallengeTemplateUpdateInput = {};
    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.description !== undefined) {
      updateData.description = data.description.trim() || null;
    }
    if (data.themeColor !== undefined) updateData.themeColor = data.themeColor;

    if (data.categories !== undefined) {
      updateData.categories = data.categories;
    } else if (data.category !== undefined) {
      updateData.categories = [data.category];
    }

    if (data.actions !== undefined) {
      updateData.actions = normalizeTemplateActions(
        data.actions,
      ) as unknown as Prisma.InputJsonValue;
    }

    await db.challengeTemplate.update({
      where: { id },
      data: updateData,
    });

    revalidatePath(TEMPLATES_PATH);
    revalidatePath(`${TEMPLATES_PATH}/${id}/edit`);
    revalidatePath(NEW_CHALLENGE_PATH);
    return { success: true };
  } catch (err) {
    console.error("Failed to update template:", err);
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Failed to update template",
    };
  }
}

/**
 * Permanently deletes a challenge template (SuperAdmin-only policy).
 *
 * @param id - Template record ID.
 * @returns Mutation status payload.
 */
export async function deleteAdminTemplate(
  id: string,
): Promise<TemplateMutationResult> {
  try {
    await requireSuperAdmin();
    await db.challengeTemplate.delete({
      where: { id },
    });

    revalidatePath(TEMPLATES_PATH);
    revalidatePath(NEW_CHALLENGE_PATH);
    return { success: true };
  } catch (err) {
    console.error("Failed to delete template:", err);
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Failed to delete template",
    };
  }
}
