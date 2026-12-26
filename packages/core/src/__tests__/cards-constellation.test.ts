import { describe, it, expect } from "vitest";
import { renderConstellation } from "../cards/constellation.js";
import { ConstellationParamsSchema } from "../params.js";
import { resolveTheme } from "../themes/index.js";
import type { GithubSnapshot } from "../types.js";

const snapshot: GithubSnapshot = {
  schema: 1,
  login: "octocat",
  githubId: 583231,
  name: "The Octocat",
  bio: null,
  createdAt: "2011-01-25T18:44:36Z",
  avatarDataUri: null,
  followers: 10,
  following: 1,
  gists: 0,
  organizations: 0,
  totals: {
    commits: 100, prsOpened: 5, prsMerged: 4, reviews: 2, issues: 3,
    ownedRepos: 4, contributedTo: 2, discussionAnswers: 0,
    starsEarned: 150, forksEarned: 20, restrictedContributions: 0,
  },
  streak: {
    current: 3, currentStart: null, longest: 9, longestStart: null,
    longestEnd: null, totalContributions: 365, activeDays: 120,
    busiestDay: { date: "2026-06-15", count: 12 },
  },
  years: [{ year: 2026, total: 365, days: Array.from({ length: 365 }, (_, i) => (i % 5 === 0 ? 5 : 1)) }],
  languages: [{ name: "TypeScript", color: "#3178c6", bytes: 1000 }],
  topRepos: [
    { nameWithOwner: "octocat/alpha", description: null, stars: 100, forks: 10, language: { name: "TypeScript", color: "#3178c6" }, pushedAt: "2026-12-20T00:00:00Z", isArchived: false },
    { nameWithOwner: "octocat/beta", description: null, stars: 40, forks: 4, language: { name: "Rust", color: "#dea584" }, pushedAt: "2026-11-01T00:00:00Z", isArchived: false },
    { nameWithOwner: "octocat/gamma", description: null, stars: 5, forks: 1, language: null, pushedAt: "2025-01-01T00:00:00Z", isArchived: false },
  ],
  fetchedAt: "2026-12-22T00:00:00Z",
  source: "public_pool",
};

describe("renderConstellation", () => {
  it("renders a valid themed SVG with defaults", () => {
    const svg = renderConstellation({
      snapshot,
      theme: resolveTheme("obsidian"),
      params: ConstellationParamsSchema.parse({ user: "octocat" }),
      now: new Date("2026-12-22T00:00:00Z"),
    });
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("Constellation");
    expect(svg).not.toContain("NaN");
    expect(svg).not.toContain("undefined");
  });

  it("is deterministic and handles empty data", () => {
    const empty = { ...snapshot, years: [], topRepos: [], languages: [] };
    const input = {
      snapshot: empty,
      theme: resolveTheme("paper"),
      params: ConstellationParamsSchema.parse({ user: "octocat", animate: "0", hide_border: "1" }),
      now: new Date("2026-12-22T00:00:00Z"),
    };
    expect(renderConstellation(input)).toBe(renderConstellation(input));
    expect(renderConstellation(input)).not.toContain("NaN");
  });
});

it("distinguishes missing repository data from confirmed empty repositories", () => {
  const input = { theme: resolveTheme("obsidian"), params: ConstellationParamsSchema.parse({ user: "octocat" }), now: new Date("2026-12-22T00:00:00Z") };
  expect(renderConstellation({ ...input, snapshot: { ...snapshot, topRepos: [], topReposAvailable: false } })).toContain("Repository data unavailable");
  expect(renderConstellation({ ...input, snapshot: { ...snapshot, topRepos: [], topReposAvailable: true, totals: { ...snapshot.totals, ownedRepos: 0 } } })).toContain("No public repositories yet");
});
