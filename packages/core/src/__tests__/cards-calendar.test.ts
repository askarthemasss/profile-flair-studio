import { describe, expect, it } from "vitest";
import { recentCalendar } from "../stats/recent-calendar.js";
import { renderActivity } from "../cards/activity.js";
import { renderSkyline } from "../cards/skyline.js";
import { renderHeatmap } from "../cards/heatmap.js";
import { renderStreak } from "../cards/streak.js";
import { SkylineParamsSchema, HeatmapParamsSchema, StreakParamsSchema, ActivityParamsSchema } from "../params.js";
import { resolveTheme } from "../themes/index.js";
import type { ContributionYear, GithubSnapshot } from "../types.js";

const theme = resolveTheme("obsidian");
const now = new Date("2025-01-01T00:01:00Z");
const makeYear = (year: number, length: number, contributions: Record<number, number>): ContributionYear => {
  const days = Array.from({ length }, (_, i) => contributions[i] ?? 0);
  return { year, days, total: days.reduce((sum, count) => sum + count, 0) };
};
// These renderers only consume the calendar; the fixture intentionally has no account data.
const snapshotFor = (...years: ContributionYear[]) => ({ years }) as GithubSnapshot;

describe("calendar cards", () => {
  it.each([
    makeYear(2023, 365, { 364: 7 }),
    makeYear(2024, 366, { 59: 4, 364: 3, 365: 7 }),
  ])("renders all contribution days for $year", (year) => {
    const svg = renderSkyline({
      snapshot: snapshotFor(year), theme, now,
      params: SkylineParamsSchema.parse({ user: "octocat", year: year.year, animate: "0" }),
    });
    const counts = [...svg.matchAll(/data-count="(\d+)"/g)].map((m) => Number(m[1]));
    expect(counts).toHaveLength(53);
    expect(counts[52]).toBe(year.days.slice(364).reduce((a, b) => a + b, 0));
    expect(counts.reduce((a, b) => a + b, 0)).toBe(year.total);
    expect(svg).toContain(`${year.total} contributions`);
  });

  it("keeps date-only cells and month labels invariant across timezones", () => {
    const input = {
      snapshot: snapshotFor(makeYear(2024, 366, { 365: 7 }), makeYear(2025, 1, { 0: 3 })),
      theme, now,
      params: HeatmapParamsSchema.parse({ user: "octocat", weeks: 12, animate: "0" }),
    };
    // Changing TZ is supported in Node and exercises both east and west of UTC.
    const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
    const original = env["TZ"];
    try {
      env["TZ"] = "UTC";
      const expected = renderHeatmap(input);
      expect(expected).toContain('data-date="2024-12-31" data-count="7"');
      expect(expected).toContain('data-date="2025-01-01" data-count="3"');
      for (const tz of ["Asia/Kolkata", "America/Los_Angeles"]) {
        env["TZ"] = tz;
        expect(renderHeatmap(input)).toBe(expected);
        expect(renderSkyline({
          snapshot: input.snapshot, theme, now,
          params: SkylineParamsSchema.parse({ user: "octocat", animate: "0" }),
        })).toContain("2025 Skyline");
      }
    } finally {
      if (original === undefined) delete env["TZ"];
      else env["TZ"] = original;
    }
  });


  it("keeps streak date labels identical in UTC and browser-local timezones", () => {
    const snapshot = {
      streak: {
        current: 2, currentStart: "2024-12-31", longest: 2,
        longestStart: "2024-12-31", longestEnd: "2025-01-01",
        totalContributions: 2, activeDays: 2, busiestDay: null,
      },
    } as GithubSnapshot;
    const input = {
      snapshot, theme, now,
      params: StreakParamsSchema.parse({ user: "octocat", animate: "0" }),
    };
    const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
    const original = env["TZ"];
    try {
      env["TZ"] = "UTC";
      const expected = renderStreak(input);
      expect(expected).toContain("Dec 31, 2024 → Jan 1, 2025");
      for (const tz of ["Asia/Kolkata", "America/Los_Angeles"]) {
        env["TZ"] = tz;
        expect(renderStreak(input)).toEqual(expected);
      }
    } finally {
      if (original === undefined) delete env["TZ"];
      else env["TZ"] = original;
    }
  });
});

it("keeps missing years and stale calendar days unknown in a UTC window", () => {
  const now = new Date("2026-01-10T05:00:00Z");
  const years = [makeYear(2024, 366, { 365: 7 }), makeYear(2026, 3, { 0: 2 })];
  const days = recentCalendar(years, 12, now);
  expect(days).toHaveLength(84);
  expect(days[0]?.date).toBe("2025-10-19");
  expect(days.at(-1)).toEqual({ date: "2026-01-10", count: null });
  expect(days.find(d => d.date === "2026-01-02")?.count).toBe(0);
  const snapshot = { years, totals: { commits: 0, prsOpened: 0, reviews: 0, issues: 0 } } as GithubSnapshot;
  const heat = renderHeatmap({ snapshot, theme, now, params: HeatmapParamsSchema.parse({ user: "octocat", weeks: 12 }) });
  expect(heat).toContain('data-date="2025-12-31" data-count="unavailable"');
  expect(heat).not.toContain("2024-12-31");
  expect(heat).toMatch(/<text x="24" y="44"[^>]*>Outlined = unavailable<\/text>/);
  const params = ActivityParamsSchema.parse({ user: "octocat" });
  expect(renderActivity({ snapshot, theme, now, params })).toContain("2 known · 3/84 days");
  expect(renderActivity({ snapshot: { ...snapshot, years: years.slice(0, 1) }, theme, now, params })).toContain("Recent data unavailable");
});
