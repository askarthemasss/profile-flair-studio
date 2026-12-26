import type { CardRenderer } from "../types.js";
import type { ActivityParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { metricDisplay } from "../stats/metric-coverage.js";
import { recentCalendar } from "../stats/recent-calendar.js";
import { escapeXml } from "../svg/escape.js";

export const renderActivity: CardRenderer<ActivityParams> = ({ snapshot, theme, params, now }) => {
  const animate = params.animate === "1";
  const r = params.radius ?? theme.radius;
  const numWeeks = params.weeks ?? 12;
  const showDots = params.show_dots === "1";

  const recentDays = recentCalendar(snapshot.years, numWeeks, now);
  const known = recentDays.filter((day) => day.count !== null);
  const weeklyTotals: (number | null)[] = [];
  for (let i = 0; i < recentDays.length; i += 7) {
    const week = recentDays.slice(i, i + 7);
    weeklyTotals.push(week.some((day) => day.count === null) ? null : week.reduce((sum, day) => sum + (day.count ?? 0), 0));
  }
  const maxVal = Math.max(...weeklyTotals.map((value) => value ?? 0), 1);
  const totalRecent = known.reduce((sum, day) => sum + (day.count ?? 0), 0);

  const width = 495;
  const height = 195;
  const b = new SvgBuilder({
    width,
    height,
    theme,
    animate,
    radius: r,
    border: params.hide_border !== "1",
  }).open();

  // Header
  b.text({
    x: 24,
    y: 36,
    content: "Activity Trends",
    fontSize: 15,
    fontWeight: 600,
    fill: theme.colors.text,
  });
  b.text({
    x: width - 24,
    y: 36,
    content: known.length === 0 ? "Recent data unavailable" : known.length < recentDays.length ? `${totalRecent.toLocaleString()} known · ${known.length}/${recentDays.length} days` : `${totalRecent.toLocaleString()} contribs (last ${numWeeks}w)`,
    fontSize: 11,
    fill: theme.colors.textMuted,
    anchor: "end",
  });

  // Chart area
  const chartX = 28;
  const chartY = 56;
  const chartW = width - 56;
  const chartH = 68;
  const baseY = chartY + chartH;

  const step = chartW / Math.max(1, weeklyTotals.length - 1);
  const points = weeklyTotals.map((value, i) => value === null ? null : { x: chartX + i * step, y: baseY - value / maxVal * chartH });
  const segments: { x: number; y: number }[][] = [];
  for (const point of points) {
    if (!point) { segments.push([]); continue; }
    if (!segments.length) segments.push([]);
    segments[segments.length - 1]!.push(point);
  }
  for (const segment of segments) {
    if (!segment.length) continue;
    const path = segment.map((point, i) => `${i ? "L" : "M"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
    if (segment.length > 1) {
      const area = `${path} L ${segment[segment.length - 1]!.x.toFixed(1)} ${baseY} L ${segment[0]!.x.toFixed(1)} ${baseY} Z`;
      b.raw(`<path d="${area}" fill="${escapeXml(theme.colors.accent)}" opacity="0.15"/>`);
      b.raw(`<path d="${path}" fill="none" stroke="${escapeXml(theme.colors.accent)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
    if (showDots || segment.length === 1) for (const point of segment) b.raw(`<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="3" fill="${escapeXml(theme.colors.accent)}"/>`);
  }

  // Summary footer grid
  const metrics: [string, string | number][] = [
    metricDisplay(snapshot, "commits", "Commits"),
    ["PRs Opened", snapshot.totals.prsOpened.toLocaleString()],
    metricDisplay(snapshot, "reviews", "Reviews"),
    ["Issues", snapshot.totals.issues.toLocaleString()],
  ];

  const colWidth = (width - 48) / metrics.length;
  metrics.forEach(([label, val], idx) => {
    const x = 24 + idx * colWidth;
    const y = 152;
    b.text({
      x,
      y,
      content: String(val),
      fontSize: 14,
      fontWeight: 600,
      fill: theme.colors.text,
    });
    b.text({
      x,
      y: y + 16,
      content: label,
      fontSize: 10,
      fill: theme.colors.textMuted,
    });
  });

  return b.build();
};
