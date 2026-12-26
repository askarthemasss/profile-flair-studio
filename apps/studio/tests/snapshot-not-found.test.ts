import { afterEach, expect, it, vi } from "vitest";

vi.mock("../src/lib/env.js", () => ({
  ENV: { HAS_RENDER_API: true, RENDER_API_URL: "https://fixture.example" },
}));

import { fetchSnapshot } from "../src/services/snapshot-service.js";

afterEach(() => vi.unstubAllGlobals());

it("does not fall through to the browser GitHub API for a genuine Worker not-found", async () => {
  const fetch = vi.fn(
    async () =>
      new Response(JSON.stringify({ code: "NOT_FOUND" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetch);
  await expect(fetchSnapshot("octocat", undefined, { force: true })).rejects.toMatchObject({
    kind: "not_found",
    status: 404,
  });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0]?.[0]).toBe("https://fixture.example/snapshot/octocat?force=1");
});

it("rejects invalid usernames without requesting a snapshot", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await expect(fetchSnapshot("not a login")).rejects.toMatchObject({ status: 400 });
  expect(fetch).not.toHaveBeenCalled();
});
