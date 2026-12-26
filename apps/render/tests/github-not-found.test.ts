import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index.js";
import { createEdgeSnapshotCache, clearMemorySnapshotCache, CACHE_DATA_REVISION } from "../src/pipeline/edge-cache.js";
import { executeGithubGraphQL, isMissingGithubUser } from "../src/pipeline/github-client.js";
import { getOrRefreshSnapshot, type SnapshotCache } from "../src/pipeline/refresh-snapshot.js";
import { TokenPool } from "../src/pipeline/token-pool.js";
import type { GithubSnapshot } from "@sigil/core";

const missing = { data: { user: null }, errors: [{ message: "not found", type: "NOT_FOUND", path: ["user"] }] };
const upstream = { data: { user: null }, errors: [{ message: "rate limited", type: "RATE_LIMITED", path: ["user"] }] };
const stub = (body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), {
  headers: { "Content-Type": "application/json" },
})));

afterEach(() => {
  vi.unstubAllGlobals();
  clearMemorySnapshotCache();
});

function cacheFor(snapshot: GithubSnapshot) {
  let value: { snapshot: GithubSnapshot; fetchedAt: number } | null = { snapshot, fetchedAt: 0 };
  return {
    get: vi.fn(async () => value),
    put: vi.fn(async (_login: string, next: GithubSnapshot) => { value = { snapshot: next, fetchedAt: Date.now() }; }),
    delete: vi.fn(async () => { value = null; }),
  } satisfies SnapshotCache;
}

describe("GitHub missing-user handling", () => {
  it("preserves structured errors and explicitly null user data", async () => {
    stub(missing);
    const result = await executeGithubGraphQL<{ user: unknown }>("query", {}, "fixture");
    expect(result.data).toEqual({ user: null });
    expect(result.errors).toEqual(missing.errors);
    expect(isMissingGithubUser(result)).toBe(true);
  });

  it.each([
    upstream,
    { data: { user: null }, errors: [{ type: "NOT_FOUND", path: ["user", "repository"] }] },
    { data: { user: null }, errors: [...missing.errors, ...upstream.errors] },
    { data: {} },
    { errors: missing.errors },
  ])("does not misclassify transient, nested or malformed answers: %j", async (body) => {
    stub(body);
    expect(isMissingGithubUser(await executeGithubGraphQL<{ user: unknown }>("query", {}, "fixture"))).toBe(false);
  });

  it("does not evict stale snapshots for transport, HTTP or authentication failures", async () => {
    for (const mock of [
      vi.fn(async () => { throw new Error("network"); }),
      vi.fn(async () => new Response("unauthorized", { status: 401 })),
      vi.fn(async () => new Response("server error", { status: 503 })),
    ]) {
      vi.stubGlobal("fetch", mock);
      const cache = cacheFor({ login: "octocat" } as GithubSnapshot);
      const result = await getOrRefreshSnapshot({ login: "octocat", tokenPool: new TokenPool("fixture"), cache, forceRefresh: true });
      expect(result.error).toBe("UPSTREAM");
      expect(cache.delete).not.toHaveBeenCalled();
    }
  });

  it("serves stale data temporarily, evicts confirmed missing users, and preserves stale data after outages", async () => {
    for (const [body, shouldEvict] of [[missing, true], [upstream, false]] as const) {
      stub(body);
      const snapshot = { login: "octocat" } as GithubSnapshot;
      const cache = cacheFor(snapshot);
      const opts = { login: "octocat", tokenPool: new TokenPool("fixture"), cache };
      const result = await getOrRefreshSnapshot(opts);
      expect(result.snapshot).toBe(snapshot);
      expect(result.stale).toBe(true);
      await result.revalidate;
      expect(cache.delete).toHaveBeenCalledTimes(shouldEvict ? 1 : 0);
      if (shouldEvict) expect((await getOrRefreshSnapshot(opts)).error).toBe("NOT_FOUND");
      else expect(await cache.get()).not.toBeNull();
    }
  });

  it("returns the documented 404 JSON and embed-safe NOT_FOUND SVG, not UPSTREAM", async () => {
    stub(missing);
    const env = { GITHUB_TOKEN: "fixture" };
    const ctx = { waitUntil: vi.fn() };
    const json = await worker.fetch(new Request("https://fixture.example/v1/snapshot/octocat"), env, ctx as never);
    expect(json.status).toBe(404);
    expect(await json.json()).toMatchObject({ code: "NOT_FOUND" });
    const svg = await worker.fetch(new Request("https://fixture.example/v1/c/overview/octocat"), env, ctx as never);
    expect(svg.status).toBe(200);
    expect(svg.headers.get("X-Sigil-Error")).toBe("NOT_FOUND");
    expect(svg.headers.get("Cache-Control")).toBe("no-store");
    expect(await svg.text()).toContain("User not found on GitHub");

    stub(upstream);
    const retry = await worker.fetch(new Request("https://fixture.example/v1/snapshot/octocat"), env, ctx as never);
    expect(retry.status).toBe(503);
    expect(await retry.json()).toMatchObject({ code: "UPSTREAM" });
    const retrySvg = await worker.fetch(new Request("https://fixture.example/v1/c/overview/octocat"), env, ctx as never);
    expect(retrySvg.headers.get("X-Sigil-Error")).toBe("UPSTREAM");
    expect(retrySvg.headers.get("Retry-After")).toBe("60");
  });
});

it("uses a data-revision cache namespace for normalized snapshots", async () => {
  const match = vi.fn(async (_req: Request) => undefined);
  const put = vi.fn(async (_req: Request, _res: Response) => undefined);
  const cache = createEdgeSnapshotCache({ match, put } as unknown as Cache);
  const snapshot = { login: "fixture" } as GithubSnapshot;
  expect(await cache.get("fixture")).toBeNull();
  await cache.put("fixture", snapshot);
  expect(match.mock.calls[0]?.[0].url).toContain(`/snapshots/${CACHE_DATA_REVISION}/fixture`);
  expect(put.mock.calls[0]?.[0].url).toContain(`/snapshots/${CACHE_DATA_REVISION}/fixture`);
});

it("rejects invalid path usernames before any network lookup, even with user query overrides", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const ctx = { waitUntil: vi.fn() };
  const env = { GITHUB_TOKEN: "fixture" };
  const snapshot = await worker.fetch(new Request("https://fixture.example/v1/snapshot/not%20a%20login"), env, ctx as never);
  expect(snapshot.status).toBe(400);
  expect(await snapshot.json()).toMatchObject({ code: "BAD_PARAMS" });
  const card = await worker.fetch(new Request("https://fixture.example/v1/c/overview/not%20a%20login?user=octocat"), env, ctx as never);
  expect(card.headers.get("X-Sigil-Error")).toBe("BAD_PARAMS");
  expect(fetch).not.toHaveBeenCalled();
});

it("preserves public profile data when the independent top-repository GraphQL query fails", async () => {
  const emptyCalendar = { totalContributions: 0, weeks: [] };
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    const { query } = JSON.parse(String(init.body));
    const result = query.includes("SigilStats") ? { data: { user: {
      databaseId: 1, login: "fixture", name: null, bio: null, createdAt: "2020-01-01T00:00:00Z", avatarUrl: "",
      followers: { totalCount: 0 }, following: { totalCount: 0 }, gists: { totalCount: 0 }, organizations: { totalCount: 0 },
      repositories: { totalCount: 12, nodes: [] },
      contributionsCollection: { totalCommitContributions: 0, totalIssueContributions: 0, totalPullRequestContributions: 0,
        totalRepositoriesWithContributedCommits: 0, restrictedContributionsCount: 0, contributionCalendar: emptyCalendar },
    } } } : query.includes("SigilTopRepos") ? { errors: [{ message: "fixture query failure", type: "INTERNAL" }] }
      : query.includes("SigilYears") ? { data: { user: { contributionsCollection: { contributionYears: [] } } } }
      : { data: { user: { contributionsCollection: { contributionCalendar: emptyCalendar } } } };
    return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
  }));
  const result = await getOrRefreshSnapshot({ login: "fixture", tokenPool: new TokenPool("synthetic"), forceRefresh: true });
  expect(result.error).toBeNull();
  expect(result.snapshot).toMatchObject({ totals: { ownedRepos: 12 }, topRepos: [], topReposAvailable: false, metricCoverage: { prsOpened: "rolling-year", issues: "rolling-year" } });
});
