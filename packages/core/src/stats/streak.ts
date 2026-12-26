import type { StreakStats } from "../types.js";

interface Day {
  date: string;
  count: number;
}

const DAY_MS = 86_400_000;

/**
 * Compute streak statistics from UTC contribution calendar days, in any order.
 * Missing dates break a streak; repeated daily totals are counted once.
 * Pure — no I/O. Supply now for deterministic tests and shared snapshot windows.
 */
export function computeStreak(days: Day[], now: Date = new Date()): StreakStats {
  const today = Date.parse(now.toISOString().slice(0, 10));
  const yesterday = today - DAY_MS;
  const byDate = new Map<string, number>();
  for (const day of days) {
    const date = Date.parse(day.date);
    if (!Number.isFinite(date) || date > today || new Date(date).toISOString().slice(0, 10) !== day.date) {
      continue;
    }
    if (!Number.isFinite(day.count) || day.count < 0) continue;
    // A calendar row is a daily total, not an independent event.
    byDate.set(day.date, Math.max(byDate.get(day.date) ?? 0, day.count));
  }

  const sorted = [...byDate].sort(([a], [b]) => a.localeCompare(b));
  let totalContributions = 0;
  let activeDays = 0;
  let busiestDay: { date: string; count: number } | null = null;
  let longest = 0;
  let longestStart: string | null = null;
  let longestEnd: string | null = null;
  let current = 0;
  let currentStart: string | null = null;
  let runLen = 0;
  let runStart: string | null = null;
  let previousDate: number | null = null;

  for (const [date, count] of sorted) {
    const timestamp = Date.parse(date);
    totalContributions += count;
    if (count > 0) {
      activeDays++;
      if (!busiestDay || count > busiestDay.count) busiestDay = { date, count };
      if (runLen === 0 || previousDate === null || timestamp - previousDate !== DAY_MS) {
        runStart = date;
        runLen = 0;
      }
      runLen++;
      if (runLen > longest) {
        longest = runLen;
        longestStart = runStart;
        longestEnd = date;
      }
      // A run ending yesterday remains current until today is fully missed.
      // Today's zero-count row must not erase yesterday's still-active run.
      if (timestamp === today || timestamp === yesterday) {
        current = runLen;
        currentStart = runStart;
      }
    } else {
      runLen = 0;
      runStart = null;
    }
    previousDate = timestamp;
  }

  return {
    current,
    currentStart,
    longest,
    longestStart,
    longestEnd,
    totalContributions,
    activeDays,
    busiestDay,
  };
}
