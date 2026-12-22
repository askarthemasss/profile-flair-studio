import React from "react";
import { Link } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell.js";
import { CardPreview } from "../components/studio/CardPreview.js";
import { SectionTitle } from "../components/ui/SectionTitle.js";
import { getDemoSnapshot } from "../services/snapshot-service.js";
import { BUILTIN_THEMES } from "@sigil/core";
import { ArrowRight, BookOpen, FileCode2, Palette, Shield } from "lucide-react";

const features = [
  {
    number: "01",
    title: "SVG, not screenshots",
    description:
      "Every card is drawn as vector output. No headless browser, no canvas, no image pipeline.",
    icon: FileCode2,
  },
  {
    number: "02",
    title: "Themes with a point of view",
    description:
      "Six built-in palettes, five-step heat ramps, and accent or background overrides. Your flair should sound like you.",
    icon: Palette,
  },
  {
    number: "03",
    title: "Runs in your workflow",
    description:
      "The GitHub Action writes static SVG copies inside your repository, so your profile keeps working without a hosted API.",
    icon: Shield,
  },
];

const trustChips = ["SVG output", "Open source", "No signup", "No tracking"];

const stats = [
  { value: "9", label: "Card types" },
  { value: "6", label: "Built-in themes" },
  { value: "0", label: "Accounts needed" },
];

export const LandingPage: React.FC = () => {
  const demoSnapshot = getDemoSnapshot("torvalds");
  const obsidianTheme = BUILTIN_THEMES.obsidian!;

  return (
    <AppShell>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line bg-cream py-16 sm:py-20 lg:py-28">
        <div
          className="margin-thread left-[clamp(16px,5vw,80px)] hidden lg:block"
          aria-hidden="true"
        />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
            <div className="flex flex-col gap-6 lg:col-span-7">
              <div className="hero-anim hero-anim--1 inline-flex w-fit items-center gap-2.5 rounded-full border border-line bg-[var(--card-bg)] px-3.5 py-2">
                <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
                <span className="notebook-kicker">SVG flair for GitHub profiles</span>
              </div>

              <h1 className="hero-anim hero-anim--2 text-balance font-display text-5xl font-light leading-[1.05] tracking-[0.03em] text-charcoal sm:text-6xl lg:text-7xl">
                GitHub flair, <em className="italic text-terracotta-ink">drawn in ink</em>.
              </h1>

              <p className="hero-anim hero-anim--3 notebook-lede max-w-xl">
                Thirteen cards for your profile — activity skylines, streak trackers, language
                ledgers, and achievement matrices. Rendered as SVG, with no screenshots or
                rasterization.
              </p>

              <div className="hero-anim hero-anim--4 flex flex-wrap items-center gap-3">
                <Link to="/studio" className="notebook-btn notebook-btn--primary">
                  <span>Open the Studio</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link to="/themes" className="notebook-btn notebook-btn--secondary">
                  <Palette className="h-4 w-4" aria-hidden="true" />
                  <span>Browse Themes</span>
                </Link>
              </div>

              <dl className="hero-anim hero-anim--5 mt-4 grid max-w-xl grid-cols-3 gap-4 border-t border-line pt-6">
                {stats.map((stat) => (
                  <div key={stat.label} className="flex flex-col-reverse">
                    <dt className="mt-1 font-sans text-xs uppercase tracking-[0.1em] text-warm-grey">
                      {stat.label}
                    </dt>
                    <dd className="font-display text-3xl font-light tracking-[0.04em] text-charcoal">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative lg:col-span-5">
              <div className="hero-orbit hidden lg:block" aria-hidden="true" />
              <div className="notebook-card hero-anim hero-anim--3 relative p-3 sm:p-4">
                <div className="flex items-center justify-between gap-3 border-b border-line px-2 pb-3">
                  <span className="notebook-kicker">Sample notebook</span>
                  <span className="truncate font-mono text-xs text-warm-grey">
                    @torvalds · Obsidian
                  </span>
                </div>

                <div className="mt-3 flex flex-col gap-3">
                  <div className="overflow-hidden rounded-md border border-line bg-[var(--card-item-bg)]">
                    <CardPreview
                      card={{ uid: "hero-overview", card: "overview", params: { show_rank: "1" } }}
                      snapshot={demoSnapshot}
                      theme={obsidianTheme}
                    />
                  </div>
                  <div className="overflow-hidden rounded-md border border-line bg-[var(--card-item-bg)]">
                    <CardPreview
                      card={{ uid: "hero-streak", card: "streak", params: {} }}
                      snapshot={demoSnapshot}
                      theme={obsidianTheme}
                    />
                  </div>
                </div>

                <p className="mt-3 px-2 font-display text-sm italic text-warm-grey">
                  Two cards from the sample pack. Load your own handle in the studio.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Field notes */}
      <section className="border-b border-line bg-sage py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            kicker="Field notes"
            description="The cards are the content. The interface is paper, ink, and a single gold rule."
            className="max-w-2xl"
          >
            A quiet frame for the work
          </SectionTitle>

          <div className="mt-12 grid grid-cols-1 items-start gap-5 md:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.number} className="notebook-card p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="notebook-icon text-terracotta">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-display text-sm italic text-terracotta-ink">
                      {feature.number}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-xl font-normal tracking-[0.03em] text-charcoal">
                    {feature.title}
                  </h3>
                  <p className="notebook-body mt-2">{feature.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Closing note */}
      <section className="relative overflow-hidden bg-parchment py-20 sm:py-24">
        <div
          className="margin-thread right-[clamp(16px,5vw,80px)] hidden lg:block"
          aria-hidden="true"
        />
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <div className="notebook-rule mx-auto mb-6" aria-hidden="true" />
          <SectionTitle
            kicker="A blank page"
            align="center"
            description="No signup. Open the studio, arrange your cards, and copy a snippet."
          >
            Ready to design your flair pack?
          </SectionTitle>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/studio" className="notebook-btn notebook-btn--primary">
              <span>Launch the Studio</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/docs" className="notebook-btn notebook-btn--secondary">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Read the Docs</span>
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {trustChips.map((chip) => (
              <span key={chip} className="notebook-chip">
                {chip}
              </span>
            ))}
          </div>
        </div>
      </section>
    </AppShell>
  );
};
