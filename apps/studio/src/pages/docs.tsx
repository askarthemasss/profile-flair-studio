import React from "react";
import { AppShell } from "../components/layout/AppShell.js";
import { CodeBlock } from "../components/ui/CodeBlock.js";
import { SectionTitle } from "../components/ui/SectionTitle.js";
import { ENV } from "../lib/env.js";
import { renderOrigin } from "../lib/render-url.js";
import { Terminal, Layers, Code, Database, TriangleAlert } from "lucide-react";

const sections = [
  { id: "endpoints", label: "Endpoints" },
  { id: "parameters", label: "Parameters" },
  { id: "embedding", label: "Embedding" },
  { id: "json-api", label: "JSON API" },
];

export const DocsPage: React.FC = () => {
  const embedExample = `<img
  alt="GitHub overview for torvalds"
  src="${renderOrigin()}/c/overview/torvalds?theme=obsidian"
/>`;

  const curlExample = `curl -s ${renderOrigin()}/v1/snapshot/torvalds \\
  | jq '{schema, login, years: (.years | length)}'`;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 border-b border-line pb-6">
          <SectionTitle
            as="h1"
            kicker="Reference"
            description="Embed SVG cards, tune query parameters, and read the versioned JSON API."
          >
            Documentation
          </SectionTitle>
        </div>

        <nav aria-label="On this page" className="mb-10">
          <ul className="flex flex-wrap gap-2">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="notebook-chip min-h-11 font-sans text-sm not-italic transition-colors hover:border-line-strong hover:text-charcoal"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {!ENV.HAS_RENDER_API ? (
          <div
            role="status"
            className="notebook-card mb-10 flex items-start gap-3 border-gold/40 bg-gold/10 px-4 py-3"
          >
            <TriangleAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-ink"
              aria-hidden="true"
            />
            <p className="text-sm leading-relaxed text-soft-black">
              This build has no render Worker configured. The URLs below use the placeholder host{" "}
              <code className="notebook-inline-code break-all">{renderOrigin()}</code> and will not return
              images or JSON. Set <code className="notebook-inline-code">VITE_RENDER_API_URL</code>{" "}
              to your deployment before using them.
            </p>
          </div>
        ) : null}

        <div className="flex flex-col gap-14">
          {/* Section 1: Endpoints */}
          <section id="endpoints" className="flex flex-col gap-4">
            <SectionTitle as="h2" size="section">
              <span className="inline-flex items-center gap-2">
                <Terminal className="h-5 w-5 text-terracotta" aria-hidden="true" />
                <span>Card image endpoints</span>
              </span>
            </SectionTitle>
            <p className="notebook-body max-w-2xl">
              The render Worker serves cards as native SVG. Point{" "}
              <code className="notebook-inline-code">VITE_RENDER_API_URL</code> at your deployment,
              then embed the URLs in Markdown, HTML, or a static site.
            </p>

            <div className="notebook-card p-4">
              <code className="font-mono text-sm font-semibold text-terracotta-ink">
                GET /c/:kind/:username
              </code>
              <p className="notebook-body mt-2">
                Available kinds:{" "}
                <span className="font-mono text-sm text-charcoal">
                  overview, streak, languages, heatmap, skyline, activity, achievements, repo,
                  banner
                </span>
                .
              </p>
              <p className="notebook-body mt-2">
                Card URLs always return an SVG with HTTP 200, even for an unknown kind, invalid
                parameters, or a nonexistent user, so a bad embed shows an explanatory error card
                instead of a broken image. Check the{" "}
                <code className="notebook-inline-code">X-Sigil-Error</code> response header to tell
                failures apart programmatically.
              </p>
            </div>
          </section>

          {/* Section 2: Parameters */}
          <section id="parameters" className="flex flex-col gap-4">
            <SectionTitle as="h2" size="section">
              <span className="inline-flex items-center gap-2">
                <Layers className="h-5 w-5 text-terracotta" aria-hidden="true" />
                <span>Common query parameters</span>
              </span>
            </SectionTitle>

            <div className="notebook-table-wrap">
              <table className="notebook-table">
                <caption>Parameters accepted by every card endpoint.</caption>
                <thead>
                  <tr>
                    <th scope="col">Param</th>
                    <th scope="col">Type</th>
                    <th scope="col">Default</th>
                    <th scope="col">Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="font-mono text-terracotta-ink">theme</td>
                    <td>string</td>
                    <td>&quot;obsidian&quot;</td>
                    <td className="font-sans">
                      Theme identifier (obsidian, monolith, verdigris, paper, tidepool, sandstone)
                    </td>
                  </tr>
                  <tr>
                    <td className="font-mono text-terracotta-ink">animate</td>
                    <td>0 | 1</td>
                    <td>1</td>
                    <td className="font-sans">
                      Enable or disable CSS animations and hover transitions
                    </td>
                  </tr>
                  <tr>
                    <td className="font-mono text-terracotta-ink">hide_border</td>
                    <td>0 | 1</td>
                    <td>0</td>
                    <td className="font-sans">Hide the outer 1px card border</td>
                  </tr>
                  <tr>
                    <td className="font-mono text-terracotta-ink">radius</td>
                    <td>number (0..24)</td>
                    <td>Theme default</td>
                    <td className="font-sans">Custom corner border radius in pixels</td>
                  </tr>
                  <tr>
                    <td className="font-mono text-terracotta-ink">accent</td>
                    <td>hex (no #)</td>
                    <td>Theme default</td>
                    <td className="font-sans">Override primary accent color (e.g. ff6a2b)</td>
                  </tr>
                  <tr>
                    <td className="font-mono text-terracotta-ink">bg</td>
                    <td>hex (no #)</td>
                    <td>Theme default</td>
                    <td className="font-sans">Override card background color (e.g. 0b0a0c)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 3: Embed Example */}
          <section id="embedding" className="flex flex-col gap-4">
            <SectionTitle as="h2" size="section">
              <span className="inline-flex items-center gap-2">
                <Code className="h-5 w-5 text-terracotta" aria-hidden="true" />
                <span>Embedding a card</span>
              </span>
            </SectionTitle>
            <p className="notebook-body max-w-2xl">
              Drop a themed card into any Markdown or HTML file. Built-in themes:{" "}
              <code className="notebook-inline-code">obsidian</code>,{" "}
              <code className="notebook-inline-code">monolith</code>,{" "}
              <code className="notebook-inline-code">verdigris</code>,{" "}
              <code className="notebook-inline-code">paper</code>,{" "}
              <code className="notebook-inline-code">tidepool</code>, and{" "}
              <code className="notebook-inline-code">sandstone</code>.
            </p>

            <CodeBlock code={embedExample} label="embed example" />

            <p className="notebook-body max-w-2xl">
              If you would rather not depend on a Worker, the{" "}
              <a
                href="https://github.com/askarthemasss/profile-flair-studio/tree/main/packages/action"
                target="_blank"
                rel="noreferrer"
                className="text-terracotta-ink underline decoration-gold/60 underline-offset-4 hover:decoration-gold"
              >
                GitHub Action
              </a>{" "}
              writes static SVG copies into your repository.
            </p>
          </section>

          {/* Section 4: JSON API */}
          <section id="json-api" className="flex flex-col gap-4">
            <SectionTitle as="h2" size="section">
              <span className="inline-flex items-center gap-2">
                <Database className="h-5 w-5 text-terracotta" aria-hidden="true" />
                <span>JSON API</span>
              </span>
            </SectionTitle>
            <p className="notebook-body max-w-2xl">
              Every route is served under <code className="notebook-inline-code">/v1</code>. The
              unversioned paths are kept as aliases, so existing embeds keep working. Every response
              carries <code className="notebook-inline-code">X-Sigil-Api-Version: 1</code>; additive
              fields do not bump the version, breaking changes do.
            </p>

            <div className="notebook-table-wrap">
              <table className="notebook-table">
                <caption>Versioned JSON endpoints and their cache lifetimes.</caption>
                <thead>
                  <tr>
                    <th scope="col">Endpoint</th>
                    <th scope="col">Returns</th>
                    <th scope="col">Cache</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="whitespace-nowrap font-mono text-terracotta-ink">
                      GET /v1/snapshot/:username
                    </td>
                    <td>Full normalized snapshot</td>
                    <td>30 min HTTP, 4 h fresh</td>
                  </tr>
                  <tr>
                    <td className="whitespace-nowrap font-mono text-terracotta-ink">
                      GET /v1/themes
                    </td>
                    <td>Builtin theme objects</td>
                    <td>1 hour</td>
                  </tr>
                  <tr>
                    <td className="whitespace-nowrap font-mono text-terracotta-ink">
                      GET /v1/c/:kind/:username
                    </td>
                    <td>SVG card</td>
                    <td>5 min</td>
                  </tr>
                  <tr>
                    <td className="whitespace-nowrap font-mono text-terracotta-ink">
                      GET /v1/health
                    </td>
                    <td>Status and API version</td>
                    <td>No cache</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <CodeBlock code={curlExample} label="curl example" />

            <p className="notebook-body max-w-2xl">
              Snapshot caching has two layers: the Worker treats a snapshot as fresh for 4 hours
              before revalidating against GitHub, while the JSON response carries a 30 minute HTTP{" "}
              <code className="notebook-inline-code">max-age</code> so browsers re-check sooner.
              Rendered cards carry a 5 minute shared-cache lifetime.
            </p>
            <p className="notebook-body max-w-2xl">
              The snapshot body is versioned by its{" "}
              <code className="notebook-inline-code">schema</code> field. If a field is renamed or
              removed, <code className="notebook-inline-code">schema</code> increments and a new{" "}
              <code className="notebook-inline-code">/v2</code> prefix is added.
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
};
