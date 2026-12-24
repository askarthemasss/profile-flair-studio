import { describe, expect, it } from "vitest";
import { renderRepo } from "../cards/repo.js";
import { renderAlmanac } from "../cards/almanac.js";
import { renderSkyline } from "../cards/skyline.js";
import { RepoParamsSchema, AlmanacParamsSchema, SkylineParamsSchema } from "../params.js";
import { resolveTheme } from "../themes/index.js";
import type { GithubSnapshot } from "../types.js";

const snapshot = {
  login: "octocat",
  topRepos: [
    { nameWithOwner: "octocat/alpha", description: "First repo", stars: 18, forks: 2, language: null, pushedAt: "2024-01-01", isArchived: false },
    { nameWithOwner: "octocat/beta", description: "Second repo", stars: 8, forks: 1, language: null, pushedAt: "2024-12-31", isArchived: false },
  ],
  years: [{ year: 2024, total: 7, days: Array.from({ length: 366 }, (_, i) => i === 365 ? 7 : 0) }],
  languages: [],
  totals: { starsEarned: 26 },
} as unknown as GithubSnapshot;
const theme = resolveTheme("obsidian");
const now = new Date("2024-12-31T12:00:00Z");

describe("selection-specific cards", () => {
  it("selects matching repositories and defaults only when selection is omitted", () => {
    for (const repo of ["beta", "OCTOCAT/BETA"]) {
      const svg = renderRepo({ snapshot, theme, now, params: RepoParamsSchema.parse({ user: "octocat", repo }) });
      expect(svg).toContain("octocat/beta");
      expect(svg).not.toContain("octocat/alpha");
    }
    for (const repo of [undefined, ""]) {
      const svg = renderRepo({ snapshot, theme, now, params: RepoParamsSchema.parse({ user: "octocat", repo }) });
      expect(svg).toContain("octocat/alpha");
    }
  });
  it("never substitutes another or invented repository when selection is not available", () => {
    for (const data of [snapshot, { ...snapshot, topRepos: [] }]) {
      const svg = renderRepo({ snapshot: data, theme, now, params: RepoParamsSchema.parse({ user: "octocat", repo: "missing" }) });
      expect(svg).toContain("Repository unavailable");
      expect(svg).toContain("missing");
      expect(svg).toContain("top 30");
      expect(svg).not.toContain("octocat/alpha");
      expect(svg).not.toContain("★ 0");
    }
  });
  it("marks an explicitly uncached year consistently, without data fallback or synthetic zero counts", () => {
    const almanac = renderAlmanac({ snapshot, theme, now, params: AlmanacParamsSchema.parse({ user: "octocat", year: 2020 }) });
    const skyline = renderSkyline({ snapshot, theme, now, params: SkylineParamsSchema.parse({ user: "octocat", year: 2020 }) });
    for (const svg of [almanac, skyline]) {
      expect(svg).toContain("2020");
      expect(svg).toContain("Year unavailable");
      expect(svg).not.toContain("2024");
      expect(svg).not.toContain("0 contributions");
    }
    const defaultAlmanac = renderAlmanac({ snapshot, theme, now: new Date("2025-01-01"), params: AlmanacParamsSchema.parse({ user: "octocat" }) });
    expect(defaultAlmanac).toContain("Almanac · 2024");
    const defaultSkyline = renderSkyline({ snapshot, theme, now, params: SkylineParamsSchema.parse({ user: "octocat" }) });
    expect(defaultSkyline).toContain("2024 Skyline");
    expect(defaultSkyline).toContain("7 contributions");
  });
});
