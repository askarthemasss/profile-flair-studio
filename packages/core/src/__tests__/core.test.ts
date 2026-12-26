import { describe, it, expect } from "vitest";
import { computeRank } from "../stats/rank.js";
import { computeStreak } from "../stats/streak.js";
import { computeAchievements } from "../stats/achievements-defs.js";
import type { GithubSnapshot } from "../types.js";
import { renderAchievements } from "../cards/achievements.js";
import { renderOverview } from "../cards/overview.js";
import { AchievementsParamsSchema, OverviewParamsSchema } from "../params.js";
import { resolveTheme } from "../themes/index.js";
import { normalizeStatsResponse, type RawStatsResponse } from "../github/normalize.js";

function createMockSnapshot(overrides: Partial<GithubSnapshot> = {}): GithubSnapshot {
  return {
    schema: 1,
    login: "octocat",
    githubId: 583231,
    name: "The Octocat",
    bio: "Building cool things",
    createdAt: "2011-01-25T18:44:36Z",
    avatarDataUri: null,
    followers: 500,
    following: 10,
    gists: 8,
    organizations: 2,
    totals: {
      commits: 1200,
      prsOpened: 80,
      prsMerged: 75,
      issues: 30,
      reviews: 45,
      starsEarned: 350,
      forksEarned: 50,
      discussionAnswers: 5,
      ownedRepos: 25,
      contributedTo: 15,
      restrictedContributions: 100,
    },
    metricCoverage: { commits: "rolling-year", reviews: "rolling-year", discussionAnswers: "public-total", prsOpened: "rolling-year", prsMerged: "unavailable", issues: "rolling-year" },
    streak: {
      current: 5,
      currentStart: "2024-01-01",
      longest: 30,
      longestStart: "2023-05-01",
      longestEnd: "2023-05-30",
      totalContributions: 1500,
      activeDays: 120,
      busiestDay: { date: "2023-06-15", count: 25 },
    },
    years: [],
    languages: [
      { name: "TypeScript", color: "#3178c6", bytes: 100000 },
      { name: "Rust", color: "#dea584", bytes: 50000 },
    ],
    topRepos: [],
    fetchedAt: new Date().toISOString(),
    source: "public_pool",
    ...overrides,
  };
}

describe("computeRank", () => {
  it("computes high rank for prolific contributor", () => {
    const prolific = createMockSnapshot({
      followers: 4000,
      totals: {
        commits: 14000,
        prsOpened: 900,
        prsMerged: 850,
        issues: 400,
        reviews: 400,
        starsEarned: 8000,
        forksEarned: 500,
        discussionAnswers: 50,
        ownedRepos: 150,
        contributedTo: 200,
        restrictedContributions: 500,
      },
      streak: {
        current: 100,
        currentStart: null,
        longest: 300,
        longestStart: null,
        longestEnd: null,
        totalContributions: 15000,
        activeDays: 300,
        busiestDay: null,
      },
    });

    const result = computeRank(prolific);
    expect(["master", "grandmaster", "legend"]).toContain(result.tier);
    expect(result.score).toBeGreaterThan(0.7);
  });

  it("covers all rank tiers monotonically from no activity to every cap", () => {
    const observed = new Set<string>();
    let previous = -1;
    for (let i = 0; i <= 1000; i++) {
      const fraction = i / 1000;
      const count = (cap: number) => Math.floor(cap * fraction);
      const sample = createMockSnapshot();
      sample.followers = count(5000);
      sample.totals = {
        ...sample.totals,
        commits: count(15000), starsEarned: count(10000), prsOpened: count(1000),
        reviews: count(500), issues: count(500), ownedRepos: count(200),
      };
      sample.streak.longest = count(365);
      const rank = computeRank(sample);
      expect(rank.score).toBeGreaterThanOrEqual(previous);
      expect(rank.score).toBeLessThanOrEqual(1);
      previous = rank.score;
      observed.add(rank.tier);
      if (i === 0) expect(rank).toMatchObject({ score: 0, tier: "initiate", nextTier: "apprentice" });
      if (i === 1000) expect(rank).toMatchObject({ score: 1, tier: "legend", nextTier: null, toNext: 0 });
    }
    expect([...observed]).toEqual([
      "initiate", "apprentice", "journeyman", "adept", "artisan", "virtuoso", "master", "grandmaster", "legend",
    ]);
  });

  it("computes initiate or apprentice for beginner", () => {
    const beginner = createMockSnapshot({
      followers: 2,
      totals: {
        commits: 15,
        prsOpened: 1,
        prsMerged: 1,
        issues: 0,
        reviews: 0,
        starsEarned: 0,
        forksEarned: 0,
        discussionAnswers: 0,
        ownedRepos: 1,
        contributedTo: 0,
        restrictedContributions: 0,
      },
      streak: {
        current: 1,
        currentStart: null,
        longest: 2,
        longestStart: null,
        longestEnd: null,
        totalContributions: 15,
        activeDays: 2,
        busiestDay: null,
      },
    });

    const result = computeRank(beginner);
    expect(["initiate", "apprentice"]).toContain(result.tier);
  });
});

describe("computeStreak", () => {
  it("returns zero streak for empty input", () => {
    const result = computeStreak([]);
    expect(result.current).toBe(0);
    expect(result.longest).toBe(0);
  });

  it("computes longest streak correctly", () => {
    const days = [
      { date: "2024-01-01", count: 1 },
      { date: "2024-01-02", count: 2 },
      { date: "2024-01-03", count: 0 },
      { date: "2024-01-04", count: 1 },
      { date: "2024-01-05", count: 3 },
      { date: "2024-01-06", count: 2 },
    ];
    const result = computeStreak(days, new Date("2024-01-06T12:00:00Z"));
    expect(result.longest).toBe(3);
    expect(result.longestStart).toBe("2024-01-04");
    expect(result.longestEnd).toBe("2024-01-06");
  });
  const now = new Date("2025-01-02T12:00:00Z");
  const active = [
    { date: "2024-12-31", count: 1 },
    { date: "2025-01-01", count: 2 },
  ];

  it("keeps yesterday's streak current while today is zero or absent", () => {
    for (const days of [active, [...active, { date: "2025-01-02", count: 0 }]]) {
      expect(computeStreak(days, now)).toMatchObject({
        current: 2, longest: 2, currentStart: "2024-12-31", longestEnd: "2025-01-01",
      });
    }
    expect(computeStreak([...active, { date: "2025-01-02", count: 1 }], now).current).toBe(3);
    expect(computeStreak(active, new Date("2025-01-03T00:00:00Z")).current).toBe(0);
  });

  it("breaks streaks across gaps and counts repeated calendar days only once", () => {
    const days = [
      { date: "2025-01-01", count: 2 },
      { date: "2024-12-28", count: 4 },
      { date: "2025-01-01", count: 1 },
      { date: "2025-01-05", count: 100 }, // future row
    ];
    expect(computeStreak(days, now)).toMatchObject({
      current: 1, longest: 1, currentStart: "2025-01-01", totalContributions: 6, activeDays: 2,
    });
  });

  it("uses UTC calendar adjacency across leap day", () => {
    const days = ["2024-02-28", "2024-02-29", "2024-03-01"].map((date) => ({ date, count: 1 }));
    expect(computeStreak(days, new Date("2024-03-01T23:59:00Z"))).toMatchObject({
      current: 3, longest: 3, currentStart: "2024-02-28",
    });
  });
});

describe("computeAchievements", () => {
  it("computes achievements based on snapshot metrics", () => {
    const snapshot = createMockSnapshot({
      totals: {
        commits: 2500,
        prsOpened: 200,
        prsMerged: 180,
        issues: 10,
        reviews: 60,
        starsEarned: 150,
        forksEarned: 5,
        discussionAnswers: 0,
        ownedRepos: 10,
        contributedTo: 30,
        restrictedContributions: 20,
      },
    });

    const achievements = computeAchievements(snapshot);
    const marathoner = achievements.find((a) => a.id === "commit-marathoner");
    expect(marathoner?.tier).toBe("silver");

    const pullShark = achievements.find((a) => a.id === "pull-shark");
    expect(pullShark?.tier).toBe("silver");
  });

  it("distinguishes known zero from unavailable and legacy placeholder metrics", () => {
    const sample = createMockSnapshot();
    sample.totals.discussionAnswers = 0;
    const known = computeAchievements(sample).find((a) => a.id === "galaxy-brain");
    expect(known).toMatchObject({ value: 0, tier: null, nextAt: 2 });

    sample.metricCoverage = { commits: "rolling-year", reviews: "rolling-year", discussionAnswers: "unavailable" };
    expect(computeAchievements(sample).find((a) => a.id === "galaxy-brain")).toMatchObject({
      value: null, tier: null, nextAt: null,
    });
    delete sample.metricCoverage;
    expect(computeAchievements(sample).find((a) => a.id === "galaxy-brain")?.value).toBeNull();
    expect(computeAchievements(sample).find((a) => a.id === "commit-marathoner")?.value).toBeNull();
  });

  it("renders source scope and explicit unavailability, never a false locked zero", () => {
    const sample = createMockSnapshot({
      metricCoverage: { commits: "owned-repo-sample", reviews: "recent-public-events", discussionAnswers: "unavailable", prsOpened: "public-total", issues: "public-total" },
    });
    const theme = resolveTheme("obsidian");
    const now = new Date("2025-01-01T00:00:00Z");
    const achievements = renderAchievements({
      snapshot: sample, theme, now, params: AchievementsParamsSchema.parse({ user: "octocat", animate: "0" }),
    });
    expect(achievements).toContain("Commits: top 15 owned repos · Reviews: recent public events");
    expect(achievements).toContain("Unavailable: Galaxy Brain");
    expect(achievements).toContain("/ 8 measured unlocked");
    expect(achievements).not.toContain("Locked (0/2)");
    const overview = renderOverview({
      snapshot: sample, theme, now, params: OverviewParamsSchema.parse({ user: "octocat", animate: "0" }),
    });
    expect(overview).toContain("Commits (repo sample)");
    expect(overview).toContain("Reviews (recent)");

    sample.metricCoverage = { commits: "unavailable", reviews: "unavailable", discussionAnswers: "unavailable" };
    const failed = renderOverview({
      snapshot: sample, theme, now, params: OverviewParamsSchema.parse({ user: "octocat", animate: "0" }),
    });
    expect(failed).toContain("Commits (n/a)");
    expect(failed).toContain("Reviews (n/a)");
    expect(failed).not.toContain("1,200");
    expect(failed).toContain("partial rank");
  });

  it("normalizes a GraphQL rolling-year snapshot without inventing discussion or missing review counts", () => {
    const raw: RawStatsResponse = { user: {
      databaseId: 1, login: "octocat", name: null, bio: null, createdAt: "2020-01-01T00:00:00Z", avatarUrl: "",
      followers: { totalCount: 0 }, following: { totalCount: 0 }, gists: { totalCount: 0 }, organizations: { totalCount: 0 },
      repositories: { totalCount: 0, nodes: [] },
      contributionsCollection: {
        totalCommitContributions: 0, totalIssueContributions: 0, restrictedContributionsCount: 0,
        totalRepositoriesWithContributedCommits: 0, contributionCalendar: { totalContributions: 0, weeks: [] },
      },
    } };
    const missing = normalizeStatsResponse(raw);
    expect(missing.metricCoverage).toMatchObject({ commits: "rolling-year", reviews: "unavailable", discussionAnswers: "unavailable", prsMerged: "unavailable" });
    expect(computeAchievements(missing).find((a) => a.id === "commit-marathoner")?.value).toBe(0);
    expect(computeAchievements(missing).find((a) => a.id === "code-reviewer")?.value).toBeNull();
    raw.user.contributionsCollection.totalPullRequestReviewContributions = 0;
    const zero = normalizeStatsResponse(raw);
    expect(zero.metricCoverage?.reviews).toBe("rolling-year");
    expect(computeAchievements(zero).find((a) => a.id === "code-reviewer")?.value).toBe(0);
  });
});
