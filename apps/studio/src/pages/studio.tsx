import React, { useMemo } from "react";
import { AppShell } from "../components/layout/AppShell.js";
import { ControlPanel } from "../components/studio/ControlPanel.js";
import { PackList } from "../components/studio/PackList.js";
import { CardPreview } from "../components/studio/CardPreview.js";
import { ExportPanel } from "../components/studio/ExportPanel.js";
import { SectionTitle } from "../components/ui/SectionTitle.js";
import { useStudioStore } from "../store/studio-store.js";
import { useSnapshot } from "../hooks/useSnapshot.js";
import { resolveTheme } from "@sigil/core";
import { getDemoSnapshot } from "../services/snapshot-service.js";
import { SnapshotError } from "../services/github-rest.js";
import { Loader2, TriangleAlert, Users } from "lucide-react";

export const StudioPage: React.FC = () => {
  const { user, theme, overrides, cards } = useStudioStore();
  const {
    data: snapshot,
    isLoading,
    isFetching,
    isError,
    error,
    handle: snapshotHandle,
  } = useSnapshot(user);

  const demoSnapshot = useMemo(() => getDemoSnapshot(user || "torvalds"), [user]);
  const activeSnapshot = snapshot ?? demoSnapshot;
  const resolvedTheme = useMemo(() => resolveTheme(theme, overrides), [theme, overrides]);
  const isLookingUp = isLoading || isFetching;
  const notFound = error instanceof SnapshotError && error.kind === "not_found";
  const fallbackNote = snapshot
    ? "Showing the last loaded data."
    : "Showing sample data meanwhile.";
  const snapshotError =
    isError && error instanceof SnapshotError
      ? notFound
        ? `No GitHub user named “${snapshotHandle}”. Adjust the handle or check the spelling.`
        : `${error.message}. ${fallbackNote}`
      : null;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-5 border-b border-line pb-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionTitle
            as="h1"
            kicker="Workbench"
            description="Configure the pack, set a theme, and copy an embed snippet."
          >
            Flair Pack Studio
          </SectionTitle>

          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center gap-2 lg:justify-end"
          >
            {isLookingUp ? (
              <span className="notebook-chip notebook-chip--status border-line bg-[var(--card-item-bg)] text-terracotta-ink">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Fetching @{user.trim() || "…"}</span>
              </span>
            ) : null}
            {!isLookingUp && snapshot && !snapshotError ? (
              <span className="notebook-chip notebook-chip--status border-verdigris/40 bg-verdigris/10 text-verdigris">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Live data for @{snapshot.login}</span>
              </span>
            ) : null}
            {!isLookingUp && snapshot && snapshotError ? (
              <span className="notebook-chip notebook-chip--status border-gold/40 bg-gold/10 text-terracotta-ink">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Last loaded data for @{snapshot.login}</span>
              </span>
            ) : null}
            {!isLookingUp && !snapshot && !snapshotError ? (
              <span className="notebook-chip notebook-chip--status text-warm-grey">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sample data · press Load for live stats</span>
              </span>
            ) : null}
          </div>
        </div>

        {snapshotError ? (
          <div
            role="alert"
            className="notebook-card mb-6 flex items-start gap-3 border-crimson/40 bg-crimson/5 px-4 py-3"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-soft-black">{snapshotError}</p>
          </div>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="notebook-card divide-y divide-line overflow-hidden lg:col-span-4">
            <ControlPanel />
            <PackList />
            <ExportPanel />
          </div>

          <div className="notebook-card p-5 sm:p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`status-dot ${snapshot ? "text-verdigris" : "text-gold"}`}
                  aria-hidden="true"
                />
                <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-charcoal">
                  Pack preview ({cards.length} cards)
                </h2>
                {!snapshot ? (
                  <span className="notebook-chip notebook-chip--status px-2 py-0.5 text-warm-grey">
                    Sample
                  </span>
                ) : null}
              </div>
              <span className="truncate font-mono text-xs text-warm-grey">
                {user ? `@${user}` : "demo"} · {resolvedTheme.name}
              </span>
            </div>

            {cards.length === 0 ? (
              <div className="mt-4 flex min-h-[300px] flex-col items-center justify-center rounded-md border border-dashed border-line p-8 text-center">
                <p className="font-display text-xl font-light tracking-[0.03em] text-charcoal">
                  No cards in this pack
                </p>
                <p className="notebook-body mt-1 max-w-sm">
                  Add a card in the pack settings to preview it here.
                </p>
              </div>
            ) : (
              <div className="preview-canvas mt-4">
                {cards.map((card) => (
                  <div key={card.uid} className="w-full max-w-[520px]">
                    <CardPreview card={card} snapshot={activeSnapshot} theme={resolvedTheme} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
