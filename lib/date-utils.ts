/**
 * @file lib/date-utils.ts
 * @description Date bucketing utilities extracted from app/api/stats/route.ts
 *   for weekly, monthly, and six-month activity performance charts.
 */

/** Single time window bucket for activity chart aggregation. */
export interface DateRangeBucket {
  readonly label: string;
  readonly fromDate: Date;
  readonly toDate: Date;
}

// Union type cannot be represented as an interface (exempt from Rule 10).
export type StatsRange = "week" | "month" | "alltime";

const DAY_ABBREVIATIONS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_ABBREVIATIONS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function getDayLabel(targetDate: Date): string {
  return DAY_ABBREVIATIONS[targetDate.getDay()];
}

function getMonthLabel(targetDate: Date): string {
  return MONTH_ABBREVIATIONS[targetDate.getMonth()];
}

/**
 * Builds ordered chronological date buckets for the requested chart range.
 *
 * @param range - Timeframe preset ("week" | "month" | "alltime").
 * @param referenceDate - Anchor timestamp defaulting to current time.
 * @returns Non-empty ordered list of date buckets covering the period.
 */
export function buildStatsBuckets(
  range: StatsRange,
  referenceDate: Date = new Date(),
): DateRangeBucket[] {
  const buckets: DateRangeBucket[] = [];

  if (range === "week") {
    const dayOfWeek = referenceDate.getDay();
    const monday = new Date(referenceDate);
    monday.setDate(referenceDate.getDate() - ((dayOfWeek + 6) % 7));
    monday.setHours(0, 0, 0, 0);
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const fromDate = new Date(monday);
      fromDate.setDate(monday.getDate() + dayOffset);
      const toDate = new Date(fromDate);
      toDate.setHours(23, 59, 59, 999);
      buckets.push({ label: getDayLabel(fromDate), fromDate, toDate });
    }
    return buckets;
  }

  if (range === "month") {
    for (let weekIndex = 3; weekIndex >= 0; weekIndex--) {
      const toDate = new Date(referenceDate);
      toDate.setDate(referenceDate.getDate() - weekIndex * 7);
      toDate.setHours(23, 59, 59, 999);
      const fromDate = new Date(toDate);
      fromDate.setDate(toDate.getDate() - 6);
      fromDate.setHours(0, 0, 0, 0);
      buckets.push({ label: `Wk${4 - weekIndex}`, fromDate, toDate });
    }
    return buckets;
  }

  for (let monthOffset = 5; monthOffset >= 0; monthOffset--) {
    const monthStart = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() - monthOffset,
      1,
    );
    const fromDate = new Date(
      monthStart.getFullYear(),
      monthStart.getMonth(),
      1,
    );
    const toDate = new Date(
      monthStart.getFullYear(),
      monthStart.getMonth() + 1,
      0,
      23,
      59,
      59,
      999,
    );
    buckets.push({ label: getMonthLabel(fromDate), fromDate, toDate });
  }

  return buckets;
}
