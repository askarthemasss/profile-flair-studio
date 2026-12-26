import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchLiveProfile } from "../src/services/github-rest.js";

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200, headers?: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers });

const user = {
  id: 1,
  login: "fixture",
  name: null,
  bio: null,
  created_at: "2020-01-01T00:00:00Z",
  avatar_url: "",
  followers: 0,
  following: 0,
  public_repos: 1,
  public_gists: 0,
};
const repo = {
  full_name: "fixture/demo",
  description: null,
  stargazers_count: 0,
  forks_count: 0,
  language: null,
  pushed_at: "2024-01-01T00:00:00Z",
  archived: false,
  fork: false,
};
const target = (input: string | URL | Request) =>
  new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);

function fallback(url: URL) {
  if (url.hostname === "github-contributions-api.jogruber.de")
    return json({ total: {}, contributions: [] });
  if (url.hostname !== "api.github.com") throw new Error("Unexpected request");
  if (url.pathname === "/users/fixture") return json(user);
  if (url.pathname === "/users/fixture/repos") return json([repo]);
  if (url.pathname === "/users/fixture/events/public" || url.pathname === "/users/fixture/orgs")
    return json([]);
  if (url.pathname.startsWith("/search/")) return json({ total_count: 0 });
  throw new Error("Unexpected fixture URL");
}

describe("REST throttling", () => {
  it.each([
    { status: 429, headers: { "retry-after": "60", "x-ratelimit-remaining": "0" } },
    { status: 403, headers: { "retry-after": "60", "x-ratelimit-remaining": "20" } },
    {
      status: 403,
      headers: {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": String(Math.ceil(Date.now() / 1000) + 120),
      },
    },
    { status: 403, headers: {} },
  ])("classifies a $status profile throttle before fanout", async ({ status, headers }) => {
    const fetch = vi.fn(async () =>
      json(
        { message: "You have exceeded a secondary rate limit" },
        status,
        headers as Record<string, string>,
      ),
    );
    vi.stubGlobal("fetch", fetch);
    await expect(fetchLiveProfile("fixture")).rejects.toMatchObject({
      kind: "rate_limit",
      status,
      retryAt: expect.any(Number),
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("keeps a genuine non-throttle 403 distinct", async () => {
    const fetch = vi.fn(async () =>
      json({ message: "Forbidden" }, 403, { "x-ratelimit-remaining": "20" }),
    );
    vi.stubGlobal("fetch", fetch);
    await expect(fetchLiveProfile("fixture")).rejects.toMatchObject({
      kind: "unauthenticated",
      status: 403,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    "/users/fixture/repos",
    "/users/fixture/events/public",
    "/users/fixture/orgs",
    "/search/issues",
    "/search/commits",
  ])("propagates a 429 from %s instead of swallowing it", async (path) => {
    const fetch = vi.fn(async (request: string | URL | Request) => {
      const url = target(request);
      return url.pathname === path ? json({}, 429, { "retry-after": "60" }) : fallback(url);
    });
    vi.stubGlobal("fetch", fetch);
    await expect(fetchLiveProfile("fixture")).rejects.toMatchObject({
      kind: "rate_limit",
      status: 429,
    });
    if (path !== "/search/commits") {
      expect(fetch.mock.calls.some(([url]) => target(url).pathname === "/search/commits")).toBe(
        false,
      );
    }
  });

  it("cancels in-flight page/event requests and starts no further pages after throttling", async () => {
    const aborted: string[] = [];
    const fetch = vi.fn(async (request: string | URL | Request, init?: RequestInit) => {
      const url = target(request);
      if (
        url.pathname === "/users/fixture/repos" ||
        url.pathname === "/users/fixture/events/public"
      ) {
        return new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => {
              aborted.push(url.pathname);
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true },
          );
        });
      }
      if (url.pathname === "/search/issues") return json({}, 403, { "retry-after": "120" });
      return fallback(url);
    });
    vi.stubGlobal("fetch", fetch);
    await expect(fetchLiveProfile("fixture")).rejects.toMatchObject({
      kind: "rate_limit",
      status: 403,
      message: expect.stringContaining("2 minutes"),
    });
    expect(aborted).toEqual(["/users/fixture/repos", "/users/fixture/events/public"]);
    expect(
      fetch.mock.calls.some(([request]) => Number(target(request).searchParams.get("page")) > 1),
    ).toBe(false);
    expect(
      fetch.mock.calls.some(([request]) => target(request).pathname === "/search/commits"),
    ).toBe(false);
  });

  it("does not retain a previous lookup's throttle and preserves caller cancellation", async () => {
    const initial = new AbortController();
    initial.abort();
    const fetch = vi.fn(async (request: string | URL | Request) => fallback(target(request)));
    vi.stubGlobal("fetch", fetch);
    await expect(fetchLiveProfile("fixture", initial.signal)).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(fetch).not.toHaveBeenCalled();
    await expect(fetchLiveProfile("fixture")).resolves.toMatchObject({ login: "fixture" });
  });
});
