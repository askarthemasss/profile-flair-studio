/**
 * Normalize raw GitHub API responses into GithubSnapshot shape.
 * Pure — no I/O, no side effects.
 */
import type { GithubSnapshot, LanguageStat, RepoStat, ContributionYear } from "../types.js";
import { computeStreak } from "../stats/streak.js";

/** Raw shape returned by the STATS_QUERY GraphQL response */
export interface RawStatsResponse {
  user: {
    databaseId: number;
    login: string;
    name: string | null;
    bio: string | null;
    createdAt: string;
    avatarUrl: string;
    followers: { totalCount: number };
    following: { totalCount: number };
    gists: { totalCount: number };
    organizations: { totalCount: number };
    repositories: {
      totalCount: number;
      nodes: Array<{
        stargazerCount: number;
        forkCount: number;
        primaryLanguage: { name: string; color: string | null } | null;
        languages: {
          edges: Array<{ size: number; node: { name: string; color: string | null } }>;
        };
      }>;
    };
    contributionsCollection: {
      totalCommitContributions: number;
      restrictedContributionsCount: number;
      totalIssueContributions: number;
      totalPullRequestContributions?: number;
      totalPullRequestReviewContributions?: number;
      totalRepositoriesWithContributedCommits: number;
      contributionCalendar: {
        totalContributions: number;
        weeks: Array<{
          contributionDays: Array<{ date: string; contributionCount: number }>;
        }>;
      };
    };
  };
}

/** Aggregate bytes and the number of sampled repositories containing each language. */
function aggregateLanguages(
  repos: RawStatsResponse["user"]["repositories"]["nodes"],
): LanguageStat[] {
  const map = new Map<string, { color: string | null; bytes: number; repoCount: number }>();
  for (const repo of repos) {
    const seen = new Set<string>();
    for (const edge of repo.languages.edges) {
      const { name, color } = edge.node;
      const existing = map.get(name) ?? { color, bytes: 0, repoCount: 0 };
      existing.bytes += edge.size;
      if (!seen.has(name)) existing.repoCount++;
      seen.add(name);
      map.set(name, existing);
    }
  }
  return [...map.entries()]
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
}

const DAY_MS = 86_400_000;

export interface RawContributionCalendar {
  totalContributions: number;
  weeks: Array<{
    contributionDays: Array<{ date: string; contributionCount: number }>;
  }>;
}

/** Raw shape returned by CONTRIBUTION_YEARS_QUERY. */
export interface RawYearsResponse {
  user: { contributionsCollection: { contributionYears: number[] } } | null;
}

/** Raw shape returned by YEAR_CONTRIBUTIONS_QUERY. */
export interface RawYearResponse {
  user: {
    contributionsCollection: { contributionCalendar: RawContributionCalendar };
  } | null;
}

/**
 * Converts one year's contribution calendar into the `days[]` shape the cards
 * read: `days[i]` is the count for Jan 1 + i.
 *
 * Trailing days are trimmed for the current year so the heatmap window ends on
 * the last real day instead of padding into the future.
 */
export function buildContributionYear(
  year: number,
  calendar: RawContributionCalendar,
  now: Date = new Date(),
): ContributionYear | null {
  const yearStart = Date.UTC(year, 0, 1);
  const daysInYear = Math.floor((Date.UTC(year + 1, 0, 1) - yearStart) / DAY_MS);
  const days = new Array<number>(daysInYear).fill(0);

  let lastIndex = -1;
  const observedDays = new Array<boolean>(daysInYear).fill(false);
  for (const week of calendar.weeks) {
    for (const day of week.contributionDays) {
      const [y, m, d] = day.date.split("-").map(Number);
      const index = Math.floor((Date.UTC(y!, m! - 1, d!) - yearStart) / DAY_MS);
      if (index < 0 || index >= daysInYear) continue;
      days[index] = day.contributionCount;
      observedDays[index] = true;
      if (index > lastIndex) lastIndex = index;
    }
  }

  if (lastIndex < 0) return null;

  const isCurrentYear = year === now.getUTCFullYear();
  const todayIndex = Math.floor(
    (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - yearStart) / DAY_MS,
  );
  const length = isCurrentYear ? Math.min(lastIndex + 1, todayIndex + 1) : daysInYear;

  const observed = observedDays.slice(0, Math.max(length, 0));
  const trimmed = days.slice(0, observed.length);
  return { year, total: trimmed.reduce((sum, count) => sum + count, 0), days: trimmed, ...(observed.every(Boolean) ? {} : { observedDays: observed }) };
}

/**
 * Picks the most recent years to fetch, always including the current year so
 * the skyline's default (`now.getUTCFullYear()`) has data.
 */
export function selectContributionYears(
  years: number[],
  now: Date = new Date(),
  limit = 3,
): number[] {
  const current = now.getUTCFullYear();
  const unique = new Set(
    years.filter((year) => Number.isInteger(year) && year > 0 && year <= current),
  );
  unique.add(current);
  return [...unique]
    .sort((a, b) => b - a)
    .slice(0, Math.max(limit, 1))
    .sort((a, b) => a - b);
}

export function normalizeStatsResponse(
  raw: RawStatsResponse,
  topRepos: RepoStat[] = [],
  years: ContributionYear[] = [],
): GithubSnapshot {
  const { user } = raw;
  const cc = user.contributionsCollection;
  const days = cc.contributionCalendar.weeks.flatMap((w) =>
    w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })),
  );

  const starsEarned = user.repositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0);
  const forksEarned = user.repositories.nodes.reduce((sum, r) => sum + r.forkCount, 0);

  return {
    schema: 1,
    login: user.login,
    githubId: user.databaseId,
    name: user.name,
    bio: user.bio,
    createdAt: user.createdAt,
    avatarDataUri: null, // fetched separately by the avatar pipeline
    followers: user.followers.totalCount,
    following: user.following.totalCount,
    gists: user.gists.totalCount,
    organizations: user.organizations.totalCount,
    totals: {
      commits: cc.totalCommitContributions,
      prsOpened: cc.totalPullRequestContributions ?? 0,
      prsMerged: 0, // not returned by GitHub; enriched separately
      reviews: cc.totalPullRequestReviewContributions ?? 0,
      issues: cc.totalIssueContributions ?? 0,
      ownedRepos: user.repositories.totalCount,
      contributedTo: cc.totalRepositoriesWithContributedCommits,
      discussionAnswers: 0, // legacy numeric field; coverage marks this unavailable
      starsEarned,
      forksEarned,
      restrictedContributions: cc.restrictedContributionsCount,
    },
    metricCoverage: {
      commits: "rolling-year",
      prsOpened: Number.isFinite(cc.totalPullRequestContributions) ? "rolling-year" : "unavailable",
      prsMerged: "unavailable",
      issues: Number.isFinite(cc.totalIssueContributions) ? "rolling-year" : "unavailable",
      reviews: cc.totalPullRequestReviewContributions === undefined ? "unavailable" : "rolling-year",
      discussionAnswers: "unavailable",
    },
    streak: computeStreak(days),
    years,
    languages: aggregateLanguages(user.repositories.nodes),
    topRepos,
    fetchedAt: new Date().toISOString(),
    source: "public_pool",
  };
}
