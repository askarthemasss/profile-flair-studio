import { expect, it } from "vitest";
import { STATS_QUERY, TOP_REPOS_QUERY } from "../github/queries.js";

it("requests only public owned repository metadata in both GraphQL queries", () => {
  for (const query of [STATS_QUERY, TOP_REPOS_QUERY]) {
    const args = /repositories\(([^)]*)\)/s.exec(query)?.[1];
    expect(args).toContain("privacy: PUBLIC");
    expect(args).toContain("ownerAffiliations: OWNER");
    expect(args).toContain("isFork: false");
  }
});
