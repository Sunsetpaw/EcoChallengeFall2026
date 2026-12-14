/**
 * @file lib/categories.ts
 * @description Action category normalization and UI display formatting helpers.
 */

import { ActionCategory } from "@prisma/client";

/**
 * Maps arbitrary category text or display labels to a canonical Prisma
 * ActionCategory enum value, defaulting to TRANSPORT when unrecognized.
 *
 * @param category - Raw category label or enum string.
 * @returns Canonical ActionCategory enum member.
 */
export function normalizeActionCategory(
  category: string | undefined,
): ActionCategory {
  if (!category) return ActionCategory.TRANSPORT;
  const upperCategory = category.trim().toUpperCase();
  if (upperCategory in ActionCategory) {
    return upperCategory as ActionCategory;
  }

  const isTransportKeyword =
    upperCategory.includes("TRANS") ||
    upperCategory.includes("BIKE") ||
    upperCategory.includes("COMMUT");
  if (isTransportKeyword) return ActionCategory.TRANSPORT;

  const isWaterKeyword =
    upperCategory.includes("WATER") || upperCategory.includes("H2O");
  if (isWaterKeyword) return ActionCategory.WATER;

  const isEnergyKeyword =
    upperCategory.includes("ENERGY") ||
    upperCategory.includes("POWER") ||
    upperCategory.includes("ELEC");
  if (isEnergyKeyword) return ActionCategory.ENERGY;

  const isRecyclingKeyword =
    upperCategory.includes("WASTE") ||
    upperCategory.includes("RECYCL") ||
    upperCategory.includes("ZERO");
  if (isRecyclingKeyword) return ActionCategory.RECYCLING;

  const isFoodKeyword =
    upperCategory.includes("FOOD") ||
    upperCategory.includes("PLANT") ||
    upperCategory.includes("MEAL");
  if (isFoodKeyword) return ActionCategory.FOOD;

  return ActionCategory.TRANSPORT;
}

/**
 * Formats an ActionCategory enum or legacy label into a clean display label.
 *
 * @param categoryLabel - Category enum member or raw label string.
 * @returns Human-readable category name.
 */
export function formatCategoryLabel(
  categoryLabel: ActionCategory | string,
): string {
  switch (categoryLabel) {
    case ActionCategory.TRANSPORT:
    case "TRANSPORT":
    case "Transportation":
      return "Transportation";
    case ActionCategory.WATER:
    case "WATER":
    case "Water":
      return "Water";
    case ActionCategory.ENERGY:
    case "ENERGY":
    case "Energy":
      return "Energy";
    case ActionCategory.RECYCLING:
    case "RECYCLING":
    case "Waste":
    case "Waste & Recycling":
      return "Waste";
    case ActionCategory.FOOD:
    case "FOOD":
    case "Food":
      return "Food";
    default:
      return String(categoryLabel);
  }
}
