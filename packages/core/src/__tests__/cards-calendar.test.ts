import { describe, expect, it } from "vitest";
import { renderSkyline } from "../cards/skyline.js";
import { renderHeatmap } from "../cards/heatmap.js";
import { SkylineParamsSchema, HeatmapParamsSchema } from "../params.js";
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
});
