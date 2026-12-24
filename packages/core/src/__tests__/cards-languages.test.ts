import { describe, expect, it } from "vitest";
import { renderLanguages } from "../cards/languages.js";
import { computeLanguageMix } from "../stats/languages.js";
import { normalizeStatsResponse, type RawStatsResponse } from "../github/normalize.js";
import { LanguagesParamsSchema } from "../params.js";
import { resolveTheme } from "../themes/index.js";
import type { GithubSnapshot } from "../types.js";

const snapshot = {
  languages: [
    { name: "TypeScript", color: "#3178c6", bytes: 75, repoCount: 1 },
    { name: "Rust", color: "#dea584", bytes: 25, repoCount: 3 },
  ],
} as GithubSnapshot;

function render(overrides: Record<string, string> = {}, data = snapshot) {
  return renderLanguages({
    snapshot: data, theme: resolveTheme("obsidian"), now: new Date("2024-12-31"),
    params: LanguagesParamsSchema.parse({ user: "octocat", ...overrides }),
  });
}

describe("weighted language cards", () => {
  it("renders distinct layouts and changes the result when weights change", () => {
    const bar = render({ layout: "bar", size_weight: "1", count_weight: "0" });
    const donut = render({ layout: "donut", size_weight: "1", count_weight: "0" });
    const compact = render({ layout: "compact", size_weight: "1", count_weight: "0" });
    expect(new Set([bar, donut, compact]).size).toBe(3);
    expect(donut).toContain('pathLength="100"');
    const size = computeLanguageMix(snapshot, 8, [], 1, 0).shares;
    const count = computeLanguageMix(snapshot, 8, [], 0, 1).shares;
    expect(size.map(({ name, pct }) => [name, pct])).toEqual([["TypeScript", 75], ["Rust", 25]]);
    expect(count.map(({ name, pct }) => [name, pct])).toEqual([["Rust", 75], ["TypeScript", 25]]);
    expect(render({ size_weight: "1", count_weight: "0" })).not.toBe(render({ size_weight: "0", count_weight: "1" }));
    expect(computeLanguageMix(snapshot, 1, [], 0, 1).shares[0]?.name).toBe("Rust");
  });

  it("rejects two zero weights and accurately discloses missing metrics", () => {
    expect(LanguagesParamsSchema.safeParse({ user: "octocat", size_weight: "0", count_weight: "0" }).success).toBe(false);
    const legacy = { ...snapshot, languages: [{ name: "Rust", color: null, bytes: 50 }] };
    expect(render({}, legacy)).toContain("Repository counts unavailable; using bytes");
    expect(render({ size_weight: "0", count_weight: "1" }, legacy)).toContain("Requested language data unavailable");
    const primary = { ...snapshot, languageCountBasis: "primary" as const, languages: [{ name: "Rust", color: null, bytes: 0, repoCount: 2 }] };
    expect(render({}, primary)).toContain("Primary-language repository counts");
    expect(render({ size_weight: "1", count_weight: "0" }, primary)).toContain("Requested language data unavailable");
  });

  it("counts repositories containing a language from the real GraphQL normalization", () => {
    const edge = (name: string, size: number) => ({ size, node: { name, color: null } });
    const repo = (...edges: ReturnType<typeof edge>[]) => ({ stargazerCount: 0, forkCount: 0, primaryLanguage: null, languages: { edges } });
    const raw = { user: {
      databaseId: 1, login: "octocat", name: null, bio: null, createdAt: "", avatarUrl: "",
      followers: { totalCount: 0 }, following: { totalCount: 0 }, gists: { totalCount: 0 }, organizations: { totalCount: 0 },
      repositories: { totalCount: 3, nodes: [repo(edge("Rust", 5), edge("TypeScript", 75)), repo(edge("Rust", 10)), repo(edge("Rust", 10))] },
      contributionsCollection: { totalCommitContributions: 0, restrictedContributionsCount: 0, totalIssueContributions: 0, totalRepositoriesWithContributedCommits: 0, contributionCalendar: { totalContributions: 0, weeks: [] } },
    } } satisfies RawStatsResponse;
    expect(normalizeStatsResponse(raw).languages.map(({ name, bytes, repoCount }) => [name, bytes, repoCount]))
      .toEqual([["TypeScript", 75, 1], ["Rust", 25, 3]]);
  });
});
