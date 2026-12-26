# Sigil render Worker

Edge API that renders SVG cards and serves normalized snapshots.

- `GET /c/:kind/:user` — SVG card
- `GET /snapshot/:user` — normalized snapshot JSON
- `GET /themes` — builtin themes
- `GET /health` — status and API version

Every route is also available under `/v1`. See `apps/studio/src/pages/docs.tsx` for the public docs.

Card routes (`/c/:kind/:user` and `/v1/c/:kind/:user`) always return an SVG with HTTP 200, including for an unknown kind, invalid query parameters, a malformed or nonexistent username, and a transient GitHub failure. Embeds live in `<img>` tags, where a 400 JSON body or a 404 renders as a broken image; the error SVG says what went wrong instead. Programmatic callers can distinguish failures via the `X-Sigil-Error` response header (`UNKNOWN_KIND`, `BAD_PARAMS`, `NOT_FOUND`, or `UPSTREAM`). Error cards are served `no-store`, and upstream failures also carry `Retry-After: 60`. The JSON routes keep conventional status codes (404 for a missing user, 503 for upstream failures).

There is no database. GitHub responses are normalized in memory and cached in the per-colo Cloudflare Cache API for 4 hours, with stale-while-revalidate: an expired entry is served immediately and refreshed in the background. A confirmed missing root GitHub user evicts its cached snapshot; the next request returns the not-found response. Transient authentication, quota, network, or nested GraphQL errors retain the stale snapshot.

## Local development

```bash
cp apps/render/.dev.vars.example apps/render/.dev.vars
# Add a GitHub token to apps/render/.dev.vars
pnpm --filter @sigil/render dev
```

Wrangler serves the Worker at `http://localhost:8787`. Check it with:

```bash
curl http://localhost:8787/health
curl http://localhost:8787/c/overview/torvalds?theme=obsidian
```

`.dev.vars` is git-ignored. Use `wrangler secret put GITHUB_TOKEN` for a deployed Worker; never commit the token.

## Deploy

### 1. Cloudflare credentials

Create a Cloudflare API token from the **Edit Cloudflare Workers** template, then copy your account ID.

Add both as GitHub repository secrets so `.github/workflows/deploy.yml` can deploy on push to `main`:

| Secret                  | Where to find it                                    |
| ----------------------- | --------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare dashboard → My Profile → API Tokens      |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare dashboard → Workers & Pages → Account ID |

Without `CLOUDFLARE_API_TOKEN` the deploy step is skipped, which is why `main` can be green while no Worker exists.

If the very first deploy fails with an authorization error, the token cannot create a new Worker: either create an empty `sigil-render` Worker once in the dashboard, or grant the token Workers Admin for that first run.

### 2. Deploy

The first deploy must happen before the secret in step 3, because `wrangler secret put` targets an existing Worker.

Either push to `main` (with the secrets from step 1 in place) or deploy locally after `wrangler login`:

```bash
pnpm --filter @sigil/render deploy
```

The Worker name is `sigil-render`, so by default it lands at:

```
https://sigil-render.<your-subdomain>.workers.dev
```

### 3. GitHub token

`wrangler deploy` does not set secrets. With the Worker now deployed, run once from `apps/render`:

```bash
pnpm exec wrangler secret put GITHUB_TOKEN
```

Use a read-only token: a classic PAT with **no scopes**, or a fine-grained token with **public-repository read** access. The Worker only performs GraphQL reads, so no write scopes are needed. Do not grant private-repository access to any token used by the public render service. The owned and top repository queries explicitly request public repositories; contribution counts reflect GitHub's rolling-year collection and viewer visibility. It may be a comma-separated pool; the Worker round-robins across it. The secret is live immediately (the command creates a new version).

Check it with `curl https://sigil-render.<your-subdomain>.workers.dev/health`, then try a card. Also verify the error contract returns an SVG, not JSON or a 404:

```bash
curl -i https://sigil-render.<your-subdomain>.workers.dev/c/nope/torvalds
# HTTP 200, Content-Type: image/svg+xml, X-Sigil-Error: UNKNOWN_KIND
curl -i "https://sigil-render.<your-subdomain>.workers.dev/c/overview/torvalds?radius=99"
# HTTP 200, X-Sigil-Error: BAD_PARAMS
```

### 4. Point the studio at it

`apps/studio` reads `VITE_RENDER_API_URL` at build time. Set it in the Vercel project (Settings → Environment Variables) to the Worker URL above, then redeploy the studio. Without it the studio still shows real data by fetching GitHub directly from the browser (unauthenticated: about 6 core requests and 4 searches per lookup, started only when the user presses Load — typing never calls GitHub — cached for 10 minutes and subject to the 60/hour and 10/minute anonymous limits; see `apps/studio/src/services/github-rest.ts`), but the export panel warns that the copied embed URLs are not live, since SVG rendering happens on the Worker.

### Custom domain

`wrangler.toml` has no `routes` entry, so the Worker uses the `workers.dev` URL. To serve it from a domain you own, add:

```toml
routes = [{ pattern = "cards.example.com", custom_domain = true }]
```

then set `VITE_RENDER_API_URL` to that origin. Note that `sigil.dev` is currently parked on Afternic nameservers and is not controlled by this project; do not point embeds at it unless you own the domain.

A custom domain also unlocks the shared Cache API layer described below. `workers.dev` still works, with a smaller cache.

## Cache behavior

| What                    | Where                              | TTL                                    |
| ----------------------- | ---------------------------------- | -------------------------------------- |
| Normalized snapshot     | Cloudflare Cache API               | 4 hours fresh, 7 days retained         |
| Normalized snapshot     | In-isolate memory, max 500 entries | 7 days                                 |
| Snapshot HTTP response  | Browser / shared HTTP caches       | 30 min (`max-age=1800`, `stale-while-revalidate=86400`) |
| Rendered SVG            | Cloudflare Cache API               | 5 min (`s-maxage=300`, `stale-while-revalidate=86400`) |
| Stale snapshot response | Not cached                         | `no-store`                             |
| Error card              | Not cached                         | `no-store`                             |

The 30 minute and 4 hour numbers describe different layers, not a contradiction: the Worker treats a snapshot as fresh for 4 hours before revalidating against GitHub, while the snapshot JSON response itself carries a 30 minute HTTP `max-age` so browsers and shared caches re-check sooner than the Worker's own freshness window.

Snapshots go to both layers on every write, and reads fall back to memory when the Cache API misses or is unavailable. Refreshes are deduped per login within an isolate, and the stale copy is served immediately while the refresh runs in `waitUntil`.

### `workers.dev` versus a custom domain

Cloudflare's [Cache API docs](https://developers.cloudflare.com/workers/runtime-apis/cache/) state that cache operations only work for Workers deployed to a custom domain (or Pages). On the default `*.workers.dev` URL, `cache.match()` always misses and `cache.put()` has no effect.

The Worker therefore keeps working on `workers.dev`, just with the smaller cache:

| Deployment      | Snapshot reuse                                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `*.workers.dev` | Per-isolate memory only: a warm isolate reuses a snapshot for up to 7 days; a new isolate fetches GitHub once, then dedupes the burst |
| Custom domain   | Per-colo Cache API plus memory: survives isolate restarts and serves stale copies across requests in that colo                        |

For production traffic, attach a domain you own. Even without one, the in-isolate layer plus per-login dedupe keeps GitHub traffic far below one request per card view. `apps/render/src/pipeline/edge-cache.ts` treats the Cache API as optional, so no configuration is needed to run on `workers.dev`.

A cold colo (or a cold isolate on `workers.dev`) pays one GitHub round trip.
