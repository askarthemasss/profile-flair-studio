import type { ContributionYear } from "../types.js";

export interface CalendarDay {
  date: string;
  count: number | null;
}

/** Exactly the requested UTC days ending today. Missing dates are not zero. */
export function recentCalendar(years: ContributionYear[], weeks: number, now: Date): CalendarDay[] {
  const byYear = new Map(years.map((year) => [year.year, year]));
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: weeks * 7 }, (_, index) => {
    const day = new Date(end - (weeks * 7 - 1 - index) * 86_400_000);
    const year = day.getUTCFullYear();
    const offset = (day.getTime() - Date.UTC(year, 0, 1)) / 86_400_000;
    const entry = byYear.get(year);
    const count = entry?.observedDays && !entry.observedDays[offset] ? undefined : entry?.days[offset];
    return { date: day.toISOString().slice(0, 10), count: typeof count === "number" && Number.isFinite(count) && count >= 0 ? count : null };
  });
}
