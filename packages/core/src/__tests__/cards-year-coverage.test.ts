import { describe, expect, it } from "vitest";
import { renderAlmanac } from "../cards/almanac.js";
import { renderSkyline } from "../cards/skyline.js";
import { renderRhythmDial } from "../cards/rhythm-dial.js";
import { AlmanacParamsSchema, RhythmDialParamsSchema, SkylineParamsSchema } from "../params.js";
import { resolveTheme } from "../themes/index.js";
import type { ContributionYear, GithubSnapshot } from "../types.js";
import { yearCoverage } from "../stats/year-coverage.js";

const theme = resolveTheme("obsidian");
const now = new Date("2026-02-02T00:00:00Z");
const input = (entry: ContributionYear, date = now) => ({
  snapshot: { login: "fixture", years: [entry] } as GithubSnapshot,
  now: date, theme,
});
const almanac = (entry: ContributionYear, date = now) => renderAlmanac({
  ...input(entry, date), params: AlmanacParamsSchema.parse({ user: "fixture", year: entry.year }),
});
const skyline = (entry: ContributionYear, date = now) => renderSkyline({
  ...input(entry, date), params: SkylineParamsSchema.parse({ user: "fixture", year: entry.year }),
});
const rhythm = (entry: ContributionYear, date = now) => renderRhythmDial({
  ...input(entry, date), params: RhythmDialParamsSchema.parse({ user: "fixture", show_values: "1" }),
});

describe("year card coverage", () => {
  it("distinguishes known partial contributions from missing historical periods", () => {
    const entry = {
      year: 2025, total: 2,
      days: Array.from({ length: 365 }, (_, i) => i === 0 ? 2 : 0),
      observedDays: Array.from({ length: 365 }, (_, i) => i === 0),
    };
    const a = almanac(entry);
    expect(a).toContain("Jan: 2 known contributions (1/31 days)");
    expect(a).toContain("Feb: Unavailable");
    expect(a).not.toContain("Feb: 0 contributions");
    expect(a).toContain("Known contribs");
    expect(a.match(/data-count="unavailable"/g)).toHaveLength(12);

    const s = skyline(entry);
    expect(s).toContain("2 known · 1/365 days");
    expect(s.match(/data-count="unavailable"/g)).toHaveLength(53);
    expect(s).not.toContain('data-count="0"');
    expect(s).toContain("Week 1: 2 known contributions (1/7 days)");

    const r = rhythm(entry);
    expect(r).toContain("Calendar incomplete");
    expect(r).not.toContain("<polygon");
    expect(r).toContain("Wed: 2 known contributions");
    expect(r).toContain("Sun: Unavailable");
    expect(r).toContain("Sun ?");
    expect(r).not.toMatch(/\b\d+%<\/text>/);
  });

  it("keeps complete genuine zero periods as numerical counts", () => {
    const entry = { year: 2025, total: 0, days: Array(365).fill(0) };
    expect(almanac(entry)).toContain("Feb: 0 contributions");
    expect(skyline(entry).match(/data-count="0"/g)).toHaveLength(53);
    const r = rhythm(entry);
    expect(r).toContain("<polygon");
    expect(r).toContain("Sun: 0 contributions");
    expect(r).not.toContain("Calendar incomplete");
    expect(r).not.toMatch(/\b\d+%<\/text>/);
  });

  it("marks stale current-year dates missing without padding future months or weeks", () => {
    const entry = { year: 2026, total: 0, days: Array(31).fill(0) };
    expect(yearCoverage(entry, now)).toEqual([...entry.days, null, null]);
    const a = almanac(entry);
    expect(a).toContain("Jan: 0 contributions");
    expect(a).toContain("Feb: Unavailable");
    expect(a).not.toContain("Mar:");
    const s = skyline(entry);
    expect(s.match(/data-count="0"/g)).toHaveLength(4);
    expect(s.match(/data-count="unavailable"/g)).toHaveLength(1);
    expect(s).toContain("0 known · 31/33 days");
  });

  it("does not mark the not-yet-elapsed part of a current month or week missing", () => {
    const days = Array(33).fill(1);
    const entry = { year: 2026, total: 33, days };
    const a = almanac(entry);
    expect(a).toContain("Feb: 2 contributions");
    expect(a).not.toContain("Outlined = incomplete");
    const s = skyline(entry);
    expect(s).toContain("33 contributions");
    expect(s.match(/data-count="/g)).toHaveLength(5);
    expect(s).not.toContain('data-count="unavailable"');
    expect(rhythm(entry)).toContain("<polygon");
  });
});
