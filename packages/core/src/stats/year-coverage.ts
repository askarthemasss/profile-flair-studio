import type { ContributionYear } from "../types.js";

const DAY_MS = 86_400_000;

/** Calendar days elapsed in this UTC year; future days are not missing observations. */
export function yearCoverage(entry: ContributionYear, now: Date): (number | null)[] {
  const start = Date.UTC(entry.year, 0, 1);
  const yearLength = Math.round((Date.UTC(entry.year + 1, 0, 1) - start) / DAY_MS);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const elapsed = Math.max(0, Math.min(yearLength, Math.floor((today - start) / DAY_MS) + 1));
  return Array.from({ length: elapsed }, (_, i) =>
    (entry.observedDays === undefined || entry.observedDays[i] === true) ? entry.days[i] ?? null : null,
  );
}

export function periodCoverage(days: readonly (number | null)[]) {
  const known = days.filter((count): count is number => count !== null);
  return {
    total: known.reduce((sum, count) => sum + count, 0),
    observed: known.length,
    elapsed: days.length,
    complete: days.length > 0 && known.length === days.length,
  };
}

export function periodLabel(period: ReturnType<typeof periodCoverage>): string {
  if (!period.elapsed) return "Not elapsed";
  if (!period.observed) return "Unavailable";
  if (!period.complete) return `${period.total.toLocaleString()} known contributions (${period.observed}/${period.elapsed} days)`;
  return `${period.total.toLocaleString()} contributions`;
}
