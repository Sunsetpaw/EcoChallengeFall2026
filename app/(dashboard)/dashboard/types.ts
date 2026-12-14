/**
 * @file Shared TypeScript types and interfaces for the participant dashboard
 *   client and helper modules (challenges, teams, leaderboard, actions).
 */

export interface ChallengeType {
  id: string;
  name: string;
  code: string;
}

export interface Team {
  id: string;
  name: string;
  members: Array<{
    id: string;
    name: string;
    email: string;
    teamId: string | null;
  }>;
}

export interface LeaderboardTeam {
  id: string;
  rank: number;
  name: string;
  totalPoints: number;
  memberCount: number;
}

export interface ActionItem {
  id: string;
  actionType: string;
  category: string;
  points: number;
  createdAt: string;
  challengeId?: string | null;
  challengeName?: string | null;
}

export interface GlobalActionItem {
  id: string;
  actionType: string;
  points: number;
  createdAt: string;
  userName: string;
  challengeId?: string | null;
  challengeName?: string | null;
}

export interface TeamRequestItem {
  id: string;
  name: string;
  message: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  reviewedAt: string | null;
  requestedBy: {
    id: string;
    name: string;
    email: string;
  };
  reviewedBy?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

// TypeScript interfaces cannot declare string literal unions.
export type Tab = "home" | "leaderboard" | "activity" | "teams";

export interface BadgeCtx {
  actionCount: number;
  pts: number;
  streak: number;
  hasTeam: boolean;
  transportCount: number;
  energyCount: number;
  recyclingCount: number;
  foodCount: number;
  waterCount: number;
  inTop10: boolean;
}
