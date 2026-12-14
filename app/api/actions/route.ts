/**
 * @file app/api/actions/route.ts
 * @description API endpoint for fetching and logging sustainable actions.
 * Optimized with explicit column projection to avoid retrieving large
 * base64 payloads on feed and summary list queries.
 */

import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { GLOBAL_CHALLENGE_ID } from "@/lib/constants";
import { ensureGlobalChallengeExists } from "@/lib/global-challenge";
import {
  DEACTIVATED_IN_CHALLENGE_MESSAGE,
  isDeactivatedInChallenge,
} from "@/lib/participation";
import { loggingBlockedReason } from "@/lib/challenge-logging";
import { NextResponse } from "next/server";
import { ActionCategory, Prisma } from "@prisma/client";

const DUPLICATE_SUBMISSION_WINDOW_MS = 10_000;

/**
 * Handles GET requests to retrieve logged actions.
 * Supports filters for popular actions, global community feed, recent actions,
 * and scoped personal activity.
 *
 * @param req - Incoming HTTP Request.
 * @returns JSON response containing action lists.
 */
export async function GET(req: Request): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const filter = searchParams.get("filter");
    const challengeId = searchParams.get("challengeId") ?? undefined;
    const category = searchParams.get("category") ?? undefined;
    const challengeFilter = challengeId ? { challengeId } : {};
    const categoryFilter = category
      ? { category: category as ActionCategory }
      : {};

    if (filter === "popular") {
      const popular = await db.action.groupBy({
        by: ["actionType", "category"],
        _count: { actionType: true },
        orderBy: { _count: { actionType: "desc" } },
        take: 10,
      });
      return NextResponse.json(
        popular.map((p) => ({
          actionType: p.actionType,
          category: p.category,
          count: p._count.actionType,
        })),
      );
    }

    if (filter === "global") {
      const showAll = searchParams.get("all") === "true";
      const limitParam = searchParams.get("limit");
      const limit = limitParam
        ? Math.min(Math.max(1, parseInt(limitParam, 10) || 20), 50)
        : showAll
          ? 50
          : 10;

      const recent = await db.action.findMany({
        where: { ...challengeFilter, ...categoryFilter },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          actionType: true,
          points: true,
          createdAt: true,
          challengeId: true,
          user: { select: { name: true } },
          challenge: { select: { name: true } },
        },
      });

      return NextResponse.json(
        recent.map((a) => ({
          id: a.id,
          actionType: a.actionType,
          points: a.points,
          createdAt: a.createdAt,
          userName: a.user.name,
          challengeId: a.challengeId,
          challengeName: a.challenge?.name ?? null,
        })),
      );
    }

    if (filter === "recent") {
      const recent = await db.action.findMany({
        where: { ...categoryFilter },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: { actionType: true, category: true },
      });
      const seen = new Set<string>();
      const unique = recent
        .filter((a) => {
          if (seen.has(a.actionType)) return false;
          seen.add(a.actionType);
          return true;
        })
        .slice(0, 10);
      return NextResponse.json(unique);
    }

    const user = await db.user.findUnique({
      where: { clerkId: userId },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const actions = await db.action.findMany({
      where: { userId: user.id, ...challengeFilter, ...categoryFilter },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        actionType: true,
        category: true,
        points: true,
        createdAt: true,
        challengeId: true,
        challenge: { select: { name: true } },
      },
    });

    return NextResponse.json(
      actions.map((action) => ({
        id: action.id,
        actionType: action.actionType,
        category: action.category,
        points: action.points,
        createdAt: action.createdAt,
        challengeId: action.challengeId,
        challengeName: action.challenge?.name ?? null,
      })),
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to load actions" },
      { status: 500 },
    );
  }
}

/**
 * Handles POST requests to log a newly completed sustainable action.
 * Calculates bonus points, checks for duplicates, and updates user streak.
 *
 * @param req - Incoming HTTP Request containing action parameters.
 * @returns JSON response containing created action and updated streak.
 */
export async function POST(req: Request): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      category,
      actionType,
      points,
      challengeId: bodyChallenge,
      note,
      imageUrl,
    } = body;

    if (!category || !actionType) {
      return NextResponse.json(
        { error: "category and actionType are required" },
        { status: 400 },
      );
    }

    const user = await db.user.findUnique({
      where: { clerkId: userId },
      include: {
        // The user's challenges, newest first, for the fallback below
        challenges: {
          orderBy: { createdAt: "desc" },
          include: {
            challenge: {
              select: { id: true, status: true, endDate: true },
            },
          },
        },
      },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Use the provided challengeId, or auto-assign from the user's latest
    // active challenge, always falling back to global so actions aren't lost.
    await ensureGlobalChallengeExists();

    const normalizedBodyChallenge =
      typeof bodyChallenge === "string" && bodyChallenge.startsWith("CATEGORY_")
        ? undefined
        : bodyChallenge;

    const latestLoggable = user.challenges.find(
      (membership) => loggingBlockedReason(membership.challenge) === null,
    );
    const challengeId: string =
      normalizedBodyChallenge ??
      latestLoggable?.challengeId ??
      GLOBAL_CHALLENGE_ID;

    // A client-supplied challengeId must be one the user actually joined
    if (
      challengeId !== GLOBAL_CHALLENGE_ID &&
      !user.challenges.some((uc) => uc.challengeId === challengeId)
    ) {
      return NextResponse.json(
        { error: "Join this challenge before logging actions in it." },
        { status: 403 },
      );
    }

    if (await isDeactivatedInChallenge(user.id, challengeId)) {
      return NextResponse.json(
        { error: DEACTIVATED_IN_CHALLENGE_MESSAGE },
        { status: 403 },
      );
    }

    // Challenge lifecycle (#54): block archived or expired grace period
    const challenge = await db.challenge.findUnique({
      where: { id: challengeId },
      select: { id: true, status: true, endDate: true },
    });
    if (!challenge) {
      return NextResponse.json(
        { error: "Challenge not found" },
        { status: 404 },
      );
    }

    const blockedReason = loggingBlockedReason(challenge);
    if (blockedReason) {
      return NextResponse.json({ error: blockedReason }, { status: 403 });
    }

    const normalizedNote = note?.trim() || null;
    const normalizedImageUrl = imageUrl || null;

    // Bonus points for optional story/image
    const noteBonus = normalizedNote ? 10 : 0;
    const imageBonus = normalizedImageUrl ? 15 : 0;
    const totalPoints = (points ?? 0) + noteBonus + imageBonus;
    const duplicateCutoff = new Date(
      Date.now() - DUPLICATE_SUBMISSION_WINDOW_MS,
    );

    const action = await db.$transaction(
      async (tx) => {
        const existingAction = await tx.action.findFirst({
          where: {
            userId: user.id,
            challengeId,
            category,
            actionType,
            points: totalPoints,
            note: normalizedNote,
            imageUrl: normalizedImageUrl,
            createdAt: { gte: duplicateCutoff },
          },
          orderBy: { createdAt: "desc" },
        });

        if (existingAction) {
          throw new Error("DUPLICATE_ACTION_SUBMISSION");
        }

        return tx.action.create({
          data: {
            userId: user.id,
            category,
            actionType,
            points: totalPoints,
            note: normalizedNote,
            imageUrl: normalizedImageUrl,
            challengeId,
          },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    // ── Streak calculation ──────────────────────────────────────────────
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(todayStart.getDate() - 1);

    let newStreak = 1;
    if (user.lastActionDate) {
      const last = new Date(user.lastActionDate);
      last.setHours(0, 0, 0, 0);
      if (last.getTime() === todayStart.getTime()) {
        newStreak = user.streak; // already logged today
      } else if (last.getTime() === yesterdayStart.getTime()) {
        newStreak = user.streak + 1; // consecutive day
      } else {
        newStreak = 1; // gap, reset
      }
    }

    await db.user.update({
      where: { id: user.id },
      data: { streak: newStreak, lastActionDate: new Date() },
    });

    return NextResponse.json({ ...action, streak: newStreak });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "DUPLICATE_ACTION_SUBMISSION"
    ) {
      return NextResponse.json(
        { error: "This action was already logged a moment ago." },
        { status: 409 },
      );
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        { error: "This action was already logged a moment ago." },
        { status: 409 },
      );
    }

    console.error(error);
    return NextResponse.json(
      { error: "Failed to create action" },
      { status: 500 },
    );
  }
}
