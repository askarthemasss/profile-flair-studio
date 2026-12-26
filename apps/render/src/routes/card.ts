import { Hono } from "hono";
import {
  CARD_IDS,
  CARD_PARAM_SCHEMAS,
  CARD_RENDERERS,
  escapeXml,
  resolveTheme,
  type CardId,
  type Theme,
} from "@sigil/core";
import { getOrRefreshSnapshot } from "../pipeline/refresh-snapshot.js";
import { getTokenPool } from "../pipeline/token-pool.js";
import { CACHE_DATA_REVISION, createEdgeSnapshotCache, getDefaultCache } from "../pipeline/edge-cache.js";

export interface RenderEnv {
  GITHUB_TOKEN?: string;
  GITHUB_TOKEN_POOL?: string;
  ENVIRONMENT?: string;
}

export const cardRoute = new Hono<{ Bindings: RenderEnv }>();

export type CardErrorCode = "UNKNOWN_KIND" | "BAD_PARAMS" | "NOT_FOUND" | "UPSTREAM";

/**
 * Embed-safe error card.
 *
 * Card URLs live in README <img> tags, where a 400 JSON body or a 404 shows
 * up as a broken image with no explanation. Every card-route failure
 * therefore returns HTTP 200 with an SVG that says what went wrong, plus an
 * `X-Sigil-Error` header so programmatic callers can still tell failures
 * apart. `no-store` keeps a fixed embed from serving a cached error.
 */
export function errorCard(
  code: CardErrorCode,
  message: string,
  detail?: string,
  headers: Record<string, string> = {},
): Response {
  const detailLine = detail
    ? `<text x="20" y="56" fill="#a8a29e" font-family="monospace" font-size="10">${escapeXml(detail.slice(0, 64))}</text>`
    : "";
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="80" role="img" aria-label="${escapeXml(message)}"><rect width="100%" height="100%" fill="#121115"/><text x="20" y="34" fill="#f87171" font-family="monospace" font-size="12">${escapeXml(message)}</text>${detailLine}</svg>`,
    {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Sigil-Error": code,
        ...headers,
      },
    },
  );
}

cardRoute.get("/c/:kind/:username", async (c) => {
  const kindParam = c.req.param("kind") as CardId;
  const username = c.req.param("username");

  if (!CARD_IDS.includes(kindParam)) {
    return errorCard(
      "UNKNOWN_KIND",
      "Unknown card kind",
      `Valid kinds: ${CARD_IDS.join(", ")}`,
    );
  }

  // Parse query params with the schema for this card kind, so defaults and
  // coercions (weeks, cols, hide lists) apply before rendering. The schema
  // also validates the username shape, so a malformed handle lands here
  // instead of reaching GitHub.
  const searchParams = Object.fromEntries(new URL(c.req.url).searchParams);
  const parsedParams = CARD_PARAM_SCHEMAS[kindParam].safeParse({
    ...searchParams,
    user: username,
  });

  if (!parsedParams.success) {
    const issue = parsedParams.error.issues[0];
    const where = issue?.path.join(".") || "params";
    return errorCard(
      "BAD_PARAMS",
      "Invalid card parameters",
      issue ? `${where}: ${issue.message}` : "Check the embed URL query string.",
    );
  }

  // --- Check the colo-local Cloudflare Cache API ---
  // `undefined` on `*.workers.dev`, where Cache API operations are no-ops. The
  // snapshot cache still works there through its in-isolate layer.
  const cache = getDefaultCache();
  // Isolate cached renders by data revision when metric or public-data contracts change.
  const cacheUrl = new URL(c.req.url);
  cacheUrl.pathname = `/_sigil_cache/${CACHE_DATA_REVISION}${cacheUrl.pathname}`;
  const cacheKey = new Request(cacheUrl);
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }
  }

  // --- Prepare Token Pool & edge snapshot cache ---
  const tokenPool = getTokenPool(c.env.GITHUB_TOKEN_POOL || c.env.GITHUB_TOKEN);
  const snapshotCache = createEdgeSnapshotCache(cache);

  // --- Retrieve Snapshot ---
  const { snapshot, error, stale, revalidate } = await getOrRefreshSnapshot({
    login: username,
    tokenPool,
    cache: snapshotCache,
  });

  // A stale snapshot is already served; keep the isolate alive so the refresh
  // can finish and land in the edge cache.
  if (revalidate) {
    c.executionCtx.waitUntil(revalidate);
  }

  if (error === "NOT_FOUND") {
    return errorCard("NOT_FOUND", "User not found on GitHub", `No GitHub user named ${username}.`);
  }

  // Missing snapshot without a NOT_FOUND answer means GitHub was unreachable or
  // out of quota. Report it as transient instead of pretending the user is gone.
  if (error === "UPSTREAM" || !snapshot) {
    return errorCard("UPSTREAM", "GitHub is temporarily unavailable", "Try again shortly.", {
      "Retry-After": "60",
    });
  }

  // --- Resolve Theme with Hex Overrides ---
  const overrides: Partial<Theme["colors"]> = {};
  if (parsedParams.data.bg) overrides.bg = `#${parsedParams.data.bg}`;
  if (parsedParams.data.text) overrides.text = `#${parsedParams.data.text}`;
  if (parsedParams.data.accent) overrides.accent = `#${parsedParams.data.accent}`;

  const theme = resolveTheme(parsedParams.data.theme, overrides);

  // --- Render SVG via pure string operations (< 10ms CPU budget) ---
  const renderer = CARD_RENDERERS[kindParam];
  const svg = renderer({
    snapshot,
    theme,
    params: parsedParams.data,
    now: new Date(),
  });

  const response = new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // A stale render may belong to a since-deleted account, and the refresh
      // that evicts it runs after this response. Keep it out of every cache so
      // the eviction takes effect on the next request instead of in five
      // minutes.
      "Cache-Control": stale ? "no-store" : "public, s-maxage=300, stale-while-revalidate=86400",
      "X-Sigil-Kind": kindParam,
      "X-Sigil-Theme": theme.id,
      "X-Sigil-Mode": theme.mode,
      ...(stale ? { "X-Sigil-Stale": "1" } : {}),
    },
  });

  // Asynchronously store in the Cloudflare cache. Stale renders are skipped for
  // the same reason as the header above, and the Cache API is skipped entirely
  // where it is a no-op (`*.workers.dev`).
  if (!stale && cache) {
    c.executionCtx.waitUntil(cache.put(cacheKey, response.clone()));
  }

  return response;
});
