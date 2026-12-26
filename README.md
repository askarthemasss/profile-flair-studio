# Sigil

**Your developer sigil. Thirteen living cards for your GitHub profile, one line to install.**

Sigil is an open-source (MIT) studio and edge API that turns a GitHub username into thirteen animated SVG cards: stats and rank, contribution streak, language mix, contribution heatmap, isometric skyline, activity graph, achievements, repository card, profile banner, constellation, almanac, pinned ledger, and rhythm dial. Design a pack in the studio, pick a theme, and copy the Markdown into your profile README.

Thirteenprofilecards,embeddableanywhere.

[![CI](https://github.com/askarthemasss/sigil/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/askarthemasss/sigil/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

> **Current status:** the primary studio is live on Cloudflare Pages at [sigil-cvt.pages.dev](https://sigil-cvt.pages.dev). The previous Vercel host remains a legacy URL; its temporary redirect is configured but not yet deployed or verified. The render Worker is implemented and typechecked, but it is not deployed in the hosted setup yet. Without `VITE_RENDER_API_URL`, the hosted studio fetches public GitHub data directly in the browser and falls back to sample data until you press **Load**. See [Current status](#current-status) for the exact working state.

## Why Sigil

- **Thirteen cards, one design language.** Every card shares the same spacing, typography, and palette rules, so a pack looks intentional instead of assembled from five different tools.
- **Themes are first-class.** Six built-in themes ship with WCAG AA-validated text and accent contrast, and every card supports custom color overrides. Community theme JSON is accepted through `themes/community/`.
- **Stateless by design.** The render Worker has no database and stores no user tokens. GitHub responses are normalized in memory and cached at the edge with stale-while-revalidate.
- **A real fallback.** The studio can fetch public GitHub data without a server, and the GitHub Action can commit static SVGs to your own repository so your profile survives an outage.
- **No signup, no OAuth, no tracking.** Public data only. Your current pack stays in your browser's `localStorage`.

## Preview

![Sigil landing page](docs/assets/landing-light.jpg)

![Sigil studio with a live card preview](docs/assets/studio-light.jpg)

_The landing page and the studio. The studio starts with sample data until you press **Load**._

## Cards

| Card           | What it shows                                                                   |
| -------------- | ------------------------------------------------------------------------------- |
| `overview`     | Profile summary, rank tier, and headline totals                                 |
| `streak`       | Current and longest contribution streaks, total contributions, busiest day      |
| `languages`    | Language mix by bytes and repository count, with bar, donut, or compact layouts |
| `heatmap`      | Contribution calendar with configurable weeks and month labels                  |
| `skyline`      | Isometric contribution skyline for a chosen year                                |
| `activity`     | Recent contribution activity graph                                              |
| `achievements` | Tiered milestones across consistency, volume, collaboration, and impact         |
| `repo`         | Repository card with description, stars, forks, and language                    |
| `rhythm-dial` | Weekday contribution radar with peak day and weekend share |
| `banner`       | Wide profile banner with avatar and optional tagline                            |
| `pinned-ledger` | Top repositories as a ledger: language, stars, forks, updated |
| `almanac` | Year in review: monthly bars, busiest month/day, streak, top language |
| `constellation` | Top repositories as stars sized by stars, coloured by language |

Language parameters: `layout=bar|donut|compact`, `size_weight` and `count_weight` (relative weights between 0 and 1; at least one must be positive). Shares mix byte proportions and repository-count proportions, then rank and normalize the displayed languages. The GraphQL Worker and Action count repositories containing each language among the first 100 owned public non-fork repositories and their top 10 language entries. The anonymous Studio fallback only knows each repository’s primary language, not its byte totals; the card labels this count-only view and explicitly reports when requested data is unavailable. Older cached snapshots may have byte totals only.

Repository cards use the snapshot's top 30 owned, public non-fork repositories by stars. An explicitly named repository outside that sample is unavailable, not substituted with another repository. A failed repository lookup is labelled unavailable, distinct from a confirmed empty profile. Almanac and Skyline accept a calendar year; the live snapshot retains up to three recent years and explicitly marks unavailable years rather than showing another year's activity. Almanac metrics derive only from the selected calendar, not current repository stars or language data. Heatmap and Activity use UTC windows ending today; missing calendar days are unavailable, not zero. Almanac and Skyline outline incomplete elapsed months/weeks rather than drawing zero bars; future days are excluded. Rhythm Dial marks incomplete weekdays with a question mark and omits whole-calendar rankings and weekend share until the observed weekday coverage is complete. Failed PR and issue counters are also marked unavailable instead of reporting measured zero.

Contribution streaks use UTC date-only calendars within the available recent window. Missing days break consecutive runs; an active run ending yesterday remains current until the next day is missed. Rank uses normalized weighted observed counts, with all nine tiers attainable (zero activity starts at Initiate).

Commit and review counts are **observed, not guaranteed lifetime totals**. The GraphQL Worker and Action use their rolling-year contribution collection; the anonymous Studio fallback counts commits attributed to the user across up to 15 sampled owned public non-fork repositories and reviews from the capped recent public-events feed. Cards disclose the scope and mark unavailable metrics instead of reporting a fabricated zero. Rank and achievements reflect the available, bounded metrics and can differ between data sources. Discussion answers (Galaxy Brain) are currently unavailable in real data sources, and are not counted as a measured locked achievement.

Built-in themes: `obsidian`, `monolith`, `verdigris`, `paper`, `tidepool`, and `sandstone`.

## Tech stack

| Area          | Stack                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Monorepo      | pnpm 9 workspaces, TypeScript 5 in strict mode                                                                                      |
| Studio        | React 19, Vite 8, Tailwind CSS 4, React Router 6, TanStack Query 5, Zustand 5, Sonner, Lucide                                       |
| Core          | Framework-free TypeScript, Zod schemas, tsup/esbuild output                                                                         |
| Render API    | Hono 4 on Cloudflare Workers, Wrangler 4, Cloudflare Cache API, GitHub GraphQL                                                      |
| GitHub Action | Node 20 action with a committed esbuild bundle                                                                                      |
| Testing       | Vitest 4 (core, Worker and Studio checks), ESLint 9, Prettier 3                                                                                      |
| CI/CD         | GitHub Actions for CI; Cloudflare Pages for the studio; conditional future Worker deployment |
| Persistence   | None. No database, no user accounts, no stored GitHub tokens                                                                        |

## Architecture

```mermaid
flowchart LR
  subgraph Client
    Studio["Studio SPA<br/>apps/studio"]
    README["GitHub profile README"]
  end

  subgraph Edge["Cloudflare Workers"]
    API["Render API<br/>apps/render"]
    Cache[("Edge cache<br/>4 h fresh / 7 d retained")]
  end

  subgraph Shared["Shared package"]
    Core["@sigil/core<br/>types · themes · stats · SVG"]
  end

  GitHub["GitHub GraphQL API"]
  Action["GitHub Action<br/>packages/action"]
  Repo[("Your repository<br/>static SVGs")]

  Studio -->|"/snapshot/:user"| API
  Studio -.->|"no Worker configured"| GitHub
  README -->|"/c/:kind/:user"| API
  API <--> Cache
  API -->|GraphQL| GitHub
  Core --- Studio
  Core --- API
  Core --- Action
  Action -->|writes| Repo
```

### How a card request flows

1. A README embeds `GET /c/:kind/:username?theme=obsidian`.
2. The Worker validates the card kind and query parameters with the matching Zod schema.
3. It looks for a normalized snapshot in the Cloudflare Cache API and the in-isolate memory layer.
4. On a miss, it fetches public data from GitHub GraphQL with a server-side token, normalizes it, and writes the snapshot to both cache layers.
5. The card renderer turns the snapshot into an SVG string with no headless browser, canvas, or rasterization.
6. Fresh snapshots are served for 4 hours. Stale snapshots are served immediately while a background refresh runs through `waitUntil`.

The studio uses the same core package for previews, so the card you see locally is produced by the same renderer that the Worker uses.

## Repository layout

```text
.
├── apps/
│   ├── studio/              React SPA: landing, studio, themes, docs
│   └── render/              Hono + Cloudflare Worker render API
├── packages/
│   ├── core/                Types, schemas, themes, stats, GitHub queries, thirteen SVG renderers
│   └── action/              GitHub Action that writes static SVG cards
├── themes/
│   └── community/           Community theme submissions
├── scripts/                 Theme validation and SVG size-budget checks
├── .github/workflows/       CI and conditional deployment workflows
├── vercel.json              Vercel configuration for the studio
└── package.json             Root scripts and workspace tooling
```

## Quick start

### Prerequisites

- **Node.js 20.19+** (CI uses Node 20; Node 22 LTS also works)
- **pnpm 9+** — run `corepack enable` once, or install pnpm from [pnpm.io](https://pnpm.io/installation)
- Git

### Run the studio

```bash
git clone https://github.com/askarthemasss/sigil.git
cd sigil
corepack enable
pnpm install
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173). The studio starts with sample data. Type a GitHub username and press **Load** to fetch live public data. No token is required for the browser fallback.

### Connect a local render Worker (optional)

The studio is fully usable without a Worker, but live card embed URLs and server-side caching require one. In one terminal:

```bash
cp apps/render/.dev.vars.example apps/render/.dev.vars
# Add a GitHub token to apps/render/.dev.vars
pnpm --filter @sigil/render dev
```

The Worker listens on `http://localhost:8787` by default. Then point the studio at it:

```bash
cp apps/studio/.env.example apps/studio/.env
# Set VITE_RENDER_API_URL=http://localhost:8787
pnpm dev
```

See [`apps/render/README.md`](apps/render/README.md) for deployment, token scopes, cache behavior, and custom-domain notes.

## Environment variables

| Where         | Variable              | Required | Purpose                                                                                                          |
| ------------- | --------------------- | -------- | ---------------------------------------------------------------------------------------------------------------- |
| Studio build  | `VITE_RENDER_API_URL` | No       | Origin of the render Worker. When unset, the studio uses its browser-side GitHub fallback. This value is public. |
| Render Worker | `GITHUB_TOKEN`        | Yes      | GitHub token used for GraphQL reads. Set it as a Worker secret.                                                  |
| Render Worker | `GITHUB_TOKEN_POOL`   | No       | Comma-separated token pool. Takes precedence over `GITHUB_TOKEN`.                                                |
| Render Worker | `ENVIRONMENT`         | No       | Label returned by `/health`. `wrangler.toml` sets `production`.                                                  |
| GitHub Action | `github-token` input  | Yes      | Token used by the Action to fetch stats with the user's own credentials.                                         |

Copy the examples, never commit the real files:

```bash
cp apps/studio/.env.example apps/studio/.env
cp apps/render/.dev.vars.example apps/render/.dev.vars
```

`.env`, `.env.*`, `.dev.vars`, and `.dev.vars.*` are git-ignored. Only `*.example` files belong in the repository. **Never put a secret in a `VITE_*` variable** — Vite inlines those values into the public browser bundle.

## Scripts

| Command                             | What it does                                                             |
| ----------------------------------- | ------------------------------------------------------------------------ |
| `pnpm dev`                          | Start the studio dev server on port 5173                                 |
| `pnpm build`                        | Build every workspace package                                            |
| `pnpm typecheck`                    | Typecheck all packages                                                   |
| `pnpm lint`                         | Run ESLint for the studio                                                |
| `pnpm test`                         | Run core, render and studio test suites                        |
| `pnpm format`                       | Format the repository with Prettier                                      |
| `pnpm validate:themes`              | Validate theme JSON and WCAG AA text/accent contrast                     |
| `pnpm check:docs`                   | Verify card catalogs, scripts, local README links and canonical repository references |
| `pnpm check:svg`                    | Render all thirteen cards, check for `NaN`, and enforce the 45 KB SVG budget |
| `pnpm browser:install`              | Install the Chromium build used by the browser review                    |
| `pnpm browser:review`               | Open the repository-local Playwright CLI for a browser review            |
| `pnpm --filter @sigil/render dev`   | Run the render Worker locally with Wrangler                              |
| `pnpm --filter @sigil/action build` | Rebuild the committed GitHub Action bundle                               |

### Quality gates

Every pull request runs the same checks as CI:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm check:docs
pnpm build
pnpm validate:themes
pnpm check:svg
```

CI also rebuilds `packages/action`, checks that its tracked bundle matches the build, and validates every theme. Keep the SVG size budget in mind when adding a card: the current limit is **45 KB per SVG** before compression.

## Deployment

### Studio (Cloudflare Pages)

Primary: [https://sigil-cvt.pages.dev](https://sigil-cvt.pages.dev). The free static Pages project `sigil` is Git-connected to this repository; it builds only the studio, not the render Worker. Production builds run on `main`; preview builds are disabled to conserve free build quota. No new secrets or backend resources are needed.

| Cloudflare Pages setting | Value |
| --- | --- |
| Root directory | Repository root |
| Build command | `pnpm install --frozen-lockfile && pnpm --filter @sigil/studio build` |
| Build output | `apps/studio/dist` |
| Build variables | `NODE_VERSION=20.20.2`, `PNPM_VERSION=9.15.9`, `SKIP_DEPENDENCY_INSTALL=1` |
| Render API | `VITE_RENDER_API_URL` unset; public in-browser fallback |

Initial production deployment [fb266d92](https://fb266d92.sigil-cvt.pages.dev) at commit [`6b3b551`](https://github.com/askarthemasss/sigil/commit/6b3b5511c92975847ff5deec0dbea6ce4f2f7cff) passed. `/`, `/studio`, `/themes`, `/docs` returned 200 with matching hashed JS and CSS on both the canonical and immutable hosts. This validates static delivery, not live GitHub calls or a deployed render API.

### Legacy Vercel URLs

[`vercel.json`](vercel.json) prepares temporary 307 redirects from exactly `sigil-profile.vercel.app` and `profile-flair-studio.vercel.app` to the Cloudflare host, preserving path and query; the existing rewrite remains for other hostnames. Activation and end-to-end redirect verification are pending a successful Vercel deployment after its free deployment quota resets. Do not purchase a plan or manually redeploy to bypass the quota.

### GitHub Actions

| Workflow / job | Trigger | Behavior |
| --- | --- | --- |
| [CI](.github/workflows/ci.yml) — `Typecheck · Lint · Test · Build` | Push `main`; PR to `main` or `rewrite/**` | Frozen pnpm install (Node 20), typecheck, lint, core/Worker/Studio tests, builds, docs, Action bundle drift, theme and SVG budgets. PR-only cancellation and 20-minute timeout; read-only contents; pinned actions. |
| [Deploy](.github/workflows/deploy.yml) — `Deploy Cloudflare Worker (apps/render)` | Push `main` | Builds core; actual Worker deployment requires configured `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Not active for this static-only hosting setup. |
| [Deploy](.github/workflows/deploy.yml) — `Deploy Studio to Vercel (apps/studio)` | Push `main` | Builds core and studio; actual deploy requires configured `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. Legacy job; no manual Vercel deployment requested. |

[Main CI for the initial Pages build](https://github.com/askarthemasss/sigil/actions/runs/51925696244) passed, and [Deploy](https://github.com/askarthemasss/sigil/actions/runs/51925696281) passed its build steps with both actual deployment steps skipped. Cloudflare Pages deploys the studio through its own Git integration, not that conditional workflow. Dependabot runs weekly from the root workspace, with up to two routine-version PRs, separate security updates when enabled, and no automatic merging.

### Render API (Cloudflare Workers)

The Worker is deployed with Wrangler. In short:

```bash
# From the repository root, after authenticating Wrangler
pnpm --filter @sigil/render deploy

# Set the GitHub token once the Worker exists
cd apps/render
pnpm exec wrangler secret put GITHUB_TOKEN
```

For the full walkthrough — Cloudflare API token scopes, first-deploy caveats, `workers.dev` versus a custom domain, and cache behavior — read [`apps/render/README.md`](apps/render/README.md).

### GitHub Action

The Action renders the same thirteen cards with the user's own token and commits static SVGs, so the profile keeps working without the hosted API. See [`packages/action/README.md`](packages/action/README.md) for the workflow snippet and inputs.

## Current status

This section is intentionally explicit so contributors know what is real, what is local-only, and what still needs work.

| Area             | State                                                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Studio UI        | Live on Cloudflare Pages, with the Drawn Notebook design system in light and dark modes                                                 |
| Studio routes    | `/`, `/studio`, `/themes`, `/docs`                                                                                            |
| Render Worker    | Implemented and typechecked; shares the tested core package; not deployed in the hosted setup                                 |
| Live card embeds | Require a deployed Worker and `VITE_RENDER_API_URL`; without them, export URLs point at a placeholder host                    |
| Browser fallback | Works with GitHub's anonymous REST limits (about 60 core requests/hour and 10 searches/minute per IP)                         |
| Community themes | Accepted as JSON files under [`themes/community/`](themes/community/) via pull request or the theme submission issue template |
| GitHub Action    | Implemented with a committed bundle; not published to the GitHub Marketplace                                                  |
| Database         | None. Snapshots live in Cloudflare's cache and the Worker's in-isolate memory                                                 |

### Known limitations

- No OAuth. Repository metadata queries explicitly request public repositories. Use public-read-only tokens for public cards; GitHub’s aggregate contribution data reflects the API viewer and profile visibility settings. Do not grant private-repository access to a public render service.
- No persistent community backend or user accounts.
- No PNG endpoint, year-in-review page, coding clock, i18n, or AI features.
- Some counters are scoped samples or unavailable, and the browser contribution calendar uses a third-party public service. The hosted studio's browser fallback is subject to GitHub's anonymous rate limits. A deployed Worker removes that limit from the browser path.
- `sigil.dev` is not controlled by this project. Do not point embeds at it; use your own Worker origin or the placeholder in local development.

## Contributing

Contributions are welcome — code, docs, themes, bug reports, and design feedback.

- Read [`CONTRIBUTING.md`](CONTRIBUTING.md) for setup, branch, commit, and review conventions.
- Read [`DESIGN.md`](DESIGN.md) before changing UI. It is the source of truth for the Drawn Notebook language.
- Follow the [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Report security issues privately using [`SECURITY.md`](SECURITY.md), not a public issue.
- Look for issues labeled **good first issue** or **help wanted**.
- Use [GitHub Discussions](https://github.com/askarthemasss/sigil/discussions) for questions and ideas.

### Project principles

1. **Reliable beats clever.** A stale snapshot is better than an error card.
2. **One design language.** New cards and themes should feel like they belong in the same notebook.
3. **Stateless by default.** Do not add a database, user accounts, or stored user tokens without a design discussion.
4. **Small payloads.** Every card must stay under the 45 KB SVG budget.
5. **Accessible by default.** Themes must pass WCAG AA contrast; interactions must work with a keyboard and reduced motion.

## License

[MIT](LICENSE) © 2026 askarthemasss
