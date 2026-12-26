import type { CardRenderer, ContributionYear } from "../types.js";
import type { SkylineParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { escapeXml } from "../svg/escape.js";
import { yearCoverage, periodCoverage, periodLabel } from "../stats/year-coverage.js";

const COLS = 53; // 52 complete weeks plus the final partial week
const BAR_W = 7;
const BAR_GAP = 2;
const MAX_H = 80;

function getYearData(years: ContributionYear[], year: number): ContributionYear | undefined {
  return years.find((y) => y.year === year);
}

export const renderSkyline: CardRenderer<SkylineParams> = ({ snapshot, theme, params, now }) => {
  const animate = params.animate === "1";
  const r = params.radius ?? theme.radius;
  const year = params.year ?? now.getUTCFullYear();

  const yearData = getYearData(snapshot.years, year);
  const days = yearData ? yearCoverage(yearData, now) : [];
  const coverage = periodCoverage(days);

  // Sum elapsed calendar days within each seven-day bucket, including the final partial week.
  const weeks = Array.from({ length: COLS }, (_, week) =>
    periodCoverage(days.slice(week * 7, week * 7 + 7)),
  );
  const maxVal = Math.max(...weeks.map((period) => period.complete ? period.total : 0), 1);
  const gridW = COLS * (BAR_W + BAR_GAP) - BAR_GAP;
  const width = gridW + 48;
  const height = MAX_H + 72;

  const b = new SvgBuilder({
    width,
    height,
    theme,
    animate,
    radius: r,
    border: params.hide_border !== "1",
  }).open();
  b.text({
    x: 24,
    y: 28,
    content: `${year} Skyline`,
    fontSize: 13,
    fontWeight: 600,
    fill: theme.colors.text,
  });
  if (!yearData) {
    b.text({ x: 24, y: 58, content: "Year unavailable in this contribution snapshot.", fontSize: 12, fill: theme.colors.textMuted });
    b.text({ x: 24, y: 78, content: "Select a year from the cached history (up to three years).", fontSize: 11, fill: theme.colors.textMuted });
    return b.build();
  }
  b.text({
    x: width - 24,
    y: 28,
    content: !coverage.observed ? "Calendar unavailable" : coverage.complete ? `${coverage.total} contributions` : `${coverage.total} known · ${coverage.observed}/${coverage.elapsed} days`,
    fontSize: 10,
    fill: theme.colors.textMuted,
    anchor: "end",
  });

  const baseY = height - 24;

  if (!coverage.complete && coverage.observed) b.text({
    x: 24, y: 42, content: "Outlined = incomplete", fontSize: 9, fill: theme.colors.textMuted,
  });
  weeks.forEach((period, i) => {
    const x = 24 + i * (BAR_W + BAR_GAP);
    if (!period.elapsed) return;
    if (!period.complete) {
      b.raw(`<rect x="${x}" y="${baseY - 6}" width="${BAR_W}" height="6" rx="1" fill="none" stroke="${escapeXml(theme.colors.textMuted)}" data-count="unavailable"><title>Week ${i + 1}: ${periodLabel(period)}</title></rect>`);
      return;
    }
    const val = period.total;
    const barH = Math.max(2, Math.round((val / maxVal) * MAX_H));
    const y = baseY - barH;
    const intensity = val === 0 ? 0 : Math.min(3, Math.floor((val / maxVal) * 4));
    const fill = val === 0 ? theme.colors.bgAlt : (theme.heat[intensity] ?? theme.colors.accent);
    b.raw(
      `<rect x="${x}" y="${y}" width="${BAR_W}" height="${barH}" rx="1" fill="${escapeXml(fill)}" data-count="${val}"/>`,
    );
  });

  return b.build();
};
