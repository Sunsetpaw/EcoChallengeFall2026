/**
 * @file Category badge and color styling mappings for Admin Reports views.
 * @deprecated Mock participation datasets were replaced by live Neon Prisma
 *   queries; retained only for category badge styles.
 */

export const CATEGORY_COLORS: Record<string, string> = {
  TRANSPORT: "#10B981",
  WATER: "#06B6D4",
  ENERGY: "#F59E0B",
  RECYCLING: "#3B82F6",
  FOOD: "#8B5CF6",
  Transportation: "#10B981",
  "Water Conservation": "#06B6D4",
  "Energy Conservation": "#F59E0B",
  "Waste & Recycling": "#3B82F6",
};

export const CATEGORY_BADGES: Record<string, string> = {
  TRANSPORT: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  WATER: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  ENERGY: "bg-amber-50 text-amber-700 ring-amber-200",
  RECYCLING: "bg-blue-50 text-blue-700 ring-blue-200",
  FOOD: "bg-purple-50 text-purple-700 ring-purple-200",
  Transportation: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "Water Conservation": "bg-cyan-50 text-cyan-700 ring-cyan-200",
  "Energy Conservation": "bg-amber-50 text-amber-700 ring-amber-200",
  "Waste & Recycling": "bg-blue-50 text-blue-700 ring-blue-200",
};
