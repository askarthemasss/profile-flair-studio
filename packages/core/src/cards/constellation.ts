import type { CardRenderer } from "../types.js";
import type { ConstellationParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { escapeXml } from "../svg/escape.js";

/** Deterministic 0..1 hash so star placement is stable per repo name. */
function hash01(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function repoLabel(nameWithOwner: string): string {
  const parts = nameWithOwner.split("/");
  return parts[parts.length - 1] ?? nameWithOwner;
}

export const renderConstellation: CardRenderer<ConstellationParams> = ({
  snapshot,
  theme,
  params,
}) => {
  const width = 495;
  const height = 260;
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
    y: 34,
    content: "Constellation",
    fontSize: 15,
    fontWeight: 600,
    fill: theme.colors.text,
  });
  b.text({
    x: width - 24,
    y: 34,
    content: `${snapshot.login} · top repositories`,
    fontSize: 11,
    fill: theme.colors.textMuted,
    anchor: "end",
  });

  const repos = snapshot.topRepos
    .slice()
    .sort((a, z) => z.stars - a.stars)
    .slice(0, params.repos_count ?? 8);

  if (repos.length === 0) {
    b.text({
      x: width / 2,
      y: height / 2,
      content: snapshot.topReposAvailable === true && snapshot.totals.ownedRepos === 0 ? "No public repositories yet" : "Repository data unavailable",
      fontSize: 12,
      fill: theme.colors.textMuted,
      anchor: "middle",
    });
    return b.build();
  }

  const maxStars = Math.max(...repos.map((r) => r.stars), 1);
  const area = { x: 44, y: 58, w: width - 88, h: height - 108 };
  const points = repos.map((repo, i) => {
    // Golden-angle spiral keeps stars spread out; hash adds stable jitter.
    const angle = i * 2.399963 + hash01(repo.nameWithOwner) * 0.6;
    const dist = repos.length === 1 ? 0 : 0.18 + 0.78 * Math.sqrt(i / repos.length);
    const x = area.x + area.w / 2 + Math.cos(angle) * dist * (area.w / 2);
    const y = area.y + area.h / 2 + Math.sin(angle) * dist * (area.h / 2);
    const radius = 3 + 9 * Math.sqrt(repo.stars / maxStars);
    return { repo, x, y, radius };
  });

  // Faint connecting lines in star order.
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const c = points[i]!;
    b.raw(
      `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${c.y.toFixed(1)}" stroke="${escapeXml(theme.colors.border)}" stroke-width="1" opacity="0.7"/>`,
    );
  }

  for (const p of points) {
    const color = escapeXml(p.repo.language?.color ?? theme.colors.accent);
    b.raw(
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(p.radius * 2.1).toFixed(1)}" fill="${color}" opacity="0.14"/>`,
    );
    b.raw(
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.radius.toFixed(1)}" fill="${color}"><title>${escapeXml(p.repo.nameWithOwner)} · ${p.repo.stars.toLocaleString()} stars</title></circle>`,
    );
    if (params.show_labels === "1") {
      const label = repoLabel(p.repo.nameWithOwner);
      const clipped = label.length > 18 ? `${label.slice(0, 17)}…` : label;
      b.text({
        x: Math.min(Math.max(p.x, 44), width - 44),
        y: Math.min(p.y + p.radius + 13, height - 28),
        content: clipped,
        fontSize: 10,
        fill: theme.colors.text,
        anchor: "middle",
      });
    }
  }

  const totalStars = repos.reduce((sum, r) => sum + r.stars, 0);
  b.text({
    x: 24,
    y: height - 16,
    content: `${repos.length} repositories · ${totalStars.toLocaleString()} stars · sized by stars`,
    fontSize: 10,
    fill: theme.colors.textMuted,
  });

  return b.build();
};
