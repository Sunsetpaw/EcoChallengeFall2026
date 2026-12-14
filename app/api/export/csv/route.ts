/**
 * @file app/api/export/csv/route.ts
 * @description Admin-only endpoint streaming RFC 4180 CSV participation
 *   reports with UTF-8 BOM and OWASP formula-injection protection.
 */

import { auth } from "@clerk/nextjs/server";
import { ActionCategory, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { isCurrentUserAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";

const ESCAPED_DOUBLE_QUOTE = "\"\"";
const FORMULA_PREFIX = "'";

/**
 * Characters that start a formula in Excel or Sheets, full-width forms
 * included, checked after any leading whitespace.
 */
const FORMULA_TRIGGER_PATTERN =
  /^(?:[\t\r]|\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20])/;

/**
 * Turns one value into an RFC 4180 CSV cell for the MPCA export.
 * Text is always quoted, so a locale that splits on ';' or tabs cannot
 * break it into extra cells, and text that could run as a formula gets
 * a leading quote (OWASP CSV injection guidance). Numbers stay bare.
 *
 * @param value - Raw cell value; null and undefined become empty
 * @returns Cell text ready to join with commas
 */
function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") return String(value);
  const safeText = FORMULA_TRIGGER_PATTERN.test(value)
    ? `${FORMULA_PREFIX}${value}`
    : value;
  return `"${safeText.replace(/"/g, ESCAPED_DOUBLE_QUOTE)}"`;
}

/**
 * Handles GET requests to stream filtered participation data as CSV.
 *
 * @param req - HTTP request with optional challenge/category/date filters.
 * @returns CSV file download response or JSON error payload.
 */
export async function GET(req: Request): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!(await isCurrentUserAdmin())) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const challengeId = searchParams.get("challengeId") ?? undefined;
    const category = searchParams.get("category") ?? undefined;
    const startDate = searchParams.get("startDate") ?? undefined;
    const endDate = searchParams.get("endDate") ?? undefined;

    const filters: Prisma.ActionWhereInput = {};

    if (challengeId && challengeId !== "All") {
      filters.challengeId = challengeId;
    }

    if (
      category &&
      category !== "All" &&
      Object.values(ActionCategory).includes(category as ActionCategory)
    ) {
      filters.category = category as ActionCategory;
    }

    if (startDate || endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (startDate) {
        dateFilter.gte = new Date(`${startDate}T00:00:00.000Z`);
      }
      if (endDate) {
        dateFilter.lte = new Date(`${endDate}T23:59:59.999Z`);
      }
      filters.date = dateFilter;
    }

    const actions = await db.action.findMany({
      where: filters,
      orderBy: { date: "desc" },
      // imageUrl holds inline base64 photos (MBs per row) and is never exported
      omit: { imageUrl: true },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            departmentName: true,
            department: {
              select: { name: true },
            },
          },
        },
        challenge: {
          select: {
            name: true,
          },
        },
      },
    });

    const header =
      "Date,User Name,Email,Department,Challenge,Category,Action,Points," +
      "Notes\r\n";
    const rows = actions.map((actionRecord) => {
      const department =
        actionRecord.user.department?.name ||
        actionRecord.user.departmentName ||
        "";
      const timestampIso = actionRecord.date
        ? new Date(actionRecord.date).toISOString()
        : new Date(actionRecord.createdAt).toISOString();
      return [
        escapeCsvCell(timestampIso),
        escapeCsvCell(actionRecord.user.name),
        escapeCsvCell(actionRecord.user.email),
        escapeCsvCell(department),
        escapeCsvCell(actionRecord.challenge?.name ?? ""),
        escapeCsvCell(actionRecord.category),
        escapeCsvCell(actionRecord.actionType),
        escapeCsvCell(actionRecord.points),
        escapeCsvCell(actionRecord.note ?? ""),
      ].join(",");
    });

    // BOM lets Excel read UTF-8 names correctly; RFC 4180 ends each
    // record, including the last, with CRLF
    const csvBody = rows.map((row) => `${row}\r\n`).join("");
    const csv = `\uFEFF${header}${csvBody}`;

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `mpca-participation-report-${timestamp}.csv`;
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Failed to export CSV:", error);
    return NextResponse.json(
      { error: "Failed to export data" },
      { status: 500 },
    );
  }
}
