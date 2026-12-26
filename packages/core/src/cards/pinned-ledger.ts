import type { CardRenderer } from "../types.js";
import type { PinnedLedgerParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { escapeXml } from "../svg/escape.js";

function repoLabel(nameWithOwner: string): string {
  const parts = nameWithOwner.split("/");
  return parts[parts.length - 1] ?? nameWithOwner;
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function relativeDate(iso: string, now: Date): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "—";
  const days = Math.max(0, Math.floor((now.getTime() - then) / 86_400_000));
  if (days === 0) return "today";
  if (days === 1) return "1d ago";
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export const renderPinnedLedger: CardRenderer<PinnedLedgerParams> = ({
  snapshot,
  theme,
  params,
  now,
}) => {
  const width = 495;
  const repos = snapshot.topRepos
    .slice()
    .sort((a, z) => z.stars - a.stars)
    .slice(0, params.repos_count ?? 5);
  const rowH = 30;
  const height = 64 + Math.max(repos.length, 1) * rowH + 14;
  const b = new SvgBuilder({
    width,
    height,
    theme,
    animate: params.animate === "1",
    radius: params.radius ?? theme.radius,
    border: params.hide_border !== "1",
  }).open();

  b.text({
    x: 24,
    y: 32,
    content: "Pinned Ledger",
    fontSize: 15,
    fontWeight: 600,
    fill: theme.colors.text,
  });
  b.text({
    x: width - 24,
    y: 32,
    content: snapshot.login,
    fontSize: 11,
    fill: theme.colors.textMuted,
    anchor: "end",
  });

  const cols = { repo: 24, language: 238, stars: 348, forks: 402, updated: 471 };
  const headers: [number, string, "start" | "end"][] = [
    [cols.repo, "Repository", "start"],
    [cols.language, "Language", "start"],
    [cols.stars, "Stars", "end"],
    [cols.forks, "Forks", "end"],
    [cols.updated, "Updated", "end"],
  ];
  for (const [x, label, anchor] of headers) {
    b.text({ x, y: 54, content: label, fontSize: 9, fill: theme.colors.textMuted, anchor });
  }
  b.raw(
    `<line x1="24" y1="60" x2="${width - 24}" y2="60" stroke="${escapeXml(theme.colors.border)}" stroke-width="1"/>`,
  );

  if (repos.length === 0) {
    b.text({
      x: width / 2,
      y: 92,
      content: snapshot.topReposAvailable === true && snapshot.totals.ownedRepos === 0 ? "No public repositories yet" : "Repository data unavailable",
      fontSize: 12,
      fill: theme.colors.textMuted,
      anchor: "middle",
    });
    return b.build();
  }

  repos.forEach((repo, i) => {
    const y = 84 + i * rowH;
    if (i % 2 === 0) {
      b.rect({ x: 16, y: y - 16, width: width - 32, height: rowH - 4, fill: theme.colors.bgAlt, rx: 6, opacity: 0.55 });
    }
    const dot = escapeXml(repo.language?.color ?? theme.colors.accent);
    b.raw(`<circle cx="30" cy="${y - 4}" r="4" fill="${dot}"/>`);
    b.text({
      x: 42,
      y,
      content: clip(repoLabel(repo.nameWithOwner), 26),
      fontSize: 12,
      fontWeight: 600,
      fill: theme.colors.text,
    });
    b.text({
      x: cols.language,
      y,
      content: clip(repo.language?.name ?? "—", 14),
      fontSize: 11,
      fill: theme.colors.textMuted,
    });
    b.text({
      x: cols.stars,
      y,
      content: repo.stars.toLocaleString(),
      fontSize: 11,
      fill: theme.colors.text,
      anchor: "end",
    });
    b.text({
      x: cols.forks,
      y,
      content: repo.forks.toLocaleString(),
      fontSize: 11,
      fill: theme.colors.text,
      anchor: "end",
    });
    b.text({
      x: cols.updated,
      y,
      content: relativeDate(repo.pushedAt, now),
      fontSize: 11,
      fill: theme.colors.textMuted,
      anchor: "end",
    });
  });

  return b.build();
};
