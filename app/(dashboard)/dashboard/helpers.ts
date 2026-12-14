/**
 * @file Pure presentation helpers for the participant dashboard — relative time
 *   formatting, challenge labels/pill colors, level computation, badge
 *   animation class selection, and rank grouping.
 */

import { GLOBAL_CHALLENGE_ID } from "@/lib/constants";

export interface LevelInfo {
  level: number;
  title: string;
  current: number;
  goal: number | null;
  isMaxLevel: boolean;
  nextLevelAt: number | null;
  totalPoints: number;
}

/**
 * Formats an ISO timestamp as a short relative string (e.g. "5 mins ago").
 *
 * @param createdAt - ISO creation timestamp.
 * @returns Human-readable elapsed time string.
 */
export function timeAgo(createdAt: string): string {
  const now = new Date().getTime();
  const created = new Date(createdAt).getTime();
  const diffInMinutes = Math.max(1, Math.floor((now - created) / 60000));
  if (diffInMinutes < 60) {
    return `${diffInMinutes} min${diffInMinutes === 1 ? "" : "s"} ago`;
  }
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} hr${diffInHours === 1 ? "" : "s"} ago`;
  }
  const diffInDays = Math.floor(diffInHours / 24);
  return `${diffInDays} day${diffInDays === 1 ? "" : "s"} ago`;
}

/**
 * Returns the display label for a challenge, falling back to "All Activity"
 * for the global challenge and "Challenge" when no name is provided.
 *
 * @param challengeId - Challenge ID, or null/undefined for global.
 * @param challengeName - Challenge display name, if known.
 * @returns Human-readable challenge label.
 */
export function getChallengeLabel(
  challengeId?: string | null,
  challengeName?: string | null,
): string {
  if (!challengeId || challengeId === GLOBAL_CHALLENGE_ID) {
    return "All Activity";
  }

  return challengeName ?? "Challenge";
}

/**
 * Picks a stable Tailwind color-pill class for a challenge ID so the same
 * challenge always renders the same color.
 *
 * @param challengeId - Challenge ID, or null/undefined for global.
 * @returns Tailwind background and text color utility string.
 */
export function getChallengePillClasses(challengeId?: string | null): string {
  if (!challengeId || challengeId === GLOBAL_CHALLENGE_ID) {
    return "bg-slate-100 text-slate-700";
  }

  const palette = [
    "bg-emerald-100 text-emerald-800",
    "bg-sky-100 text-sky-800",
    "bg-amber-100 text-amber-800",
    "bg-rose-100 text-rose-800",
    "bg-violet-100 text-violet-800",
    "bg-cyan-100 text-cyan-800",
  ];

  const hash = challengeId
    .split("")
    .reduce((sum, char) => sum + char.charCodeAt(0), 0);

  return palette[hash % palette.length];
}

/**
 * Computes level metadata (title, current progress, goal) from a point total.
 *
 * @param totalPoints - User's point total for the active scope.
 * @returns Computed LevelInfo progress descriptor.
 */
export function getLevelInfo(totalPoints: number): LevelInfo {
  const levels = [
    { level: 1, title: "Green Starter", min: 0, max: 99 },
    { level: 2, title: "Eco Learner", min: 100, max: 249 },
    { level: 3, title: "Eco Enthusiast", min: 250, max: 499 },
    { level: 4, title: "Green Champion", min: 500, max: 999 },
    { level: 5, title: "Eco Hero", min: 1000, max: Infinity },
  ];
  const entry =
    levels.findLast((levelTier) => totalPoints >= levelTier.min) ?? levels[0];
  const isMaxLevel = entry.max === Infinity;
  const nextLevelAt = isMaxLevel ? null : entry.max + 1;
  const goal = nextLevelAt ? nextLevelAt - entry.min : null;
  return {
    level: entry.level,
    title: entry.title,
    current: isMaxLevel ? totalPoints : totalPoints - entry.min,
    goal,
    isMaxLevel,
    nextLevelAt,
    totalPoints,
  };
}

/**
 * Maps a badge ID to its CSS hover-animation class.
 *
 * @param id - Badge identifier.
 * @returns CSS animation class name.
 */
export function getBadgeAnimationClass(id: string): string {
  switch (id) {
    case "first_steps":
    case "go_getter":
    case "plant_based_pro":
      return "badge-sway";
    case "team_player":
      return "badge-team-bounce";
    case "on_fire":
    case "week_warrior":
      return "badge-flame";
    case "century_club":
    case "zero_waste":
    case "overachiever":
      return "badge-crown-shine";
    case "rising_star":
    case "quarter_grand":
    case "eco_champion":
    case "legend":
      return "badge-trophy-pop";
    case "action_hero":
    case "energy_saver":
    case "fortnight":
      return "badge-zap";
    case "transport_hero":
      return "badge-drift";
    case "water_guardian":
      return "badge-ripple";
    default:
      return "badge-sway";
  }
}

/**
 * Groups consecutive ranked items that share the same rank (for ties).
 *
 * @param items - Items already sorted by rank.
 * @returns Grouped arrays sharing equal rank numbers.
 */
export function groupByRank<T extends { rank: number }>(items: T[]): T[][] {
  return items.reduce<T[][]>((groups, item) => {
    const lastGroup = groups[groups.length - 1];
    if (lastGroup?.[0]?.rank === item.rank) {
      lastGroup.push(item);
    } else {
      groups.push([item]);
    }

    return groups;
  }, []);
}
