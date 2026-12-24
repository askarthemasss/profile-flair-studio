import type { CardRenderer, ContributionYear } from "../types.js";
import type { SkylineParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { escapeXml } from "../svg/escape.js";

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
  const days = yearData?.days ?? [];

  // Sum every day into weekly buckets, including the last partial week
  const weeks: number[] = [];
  for (let w = 0; w < COLS; w++) {
    let sum = 0;
    for (let d = 0; d < 7; d++) sum += days[w * 7 + d] ?? 0;
    weeks.push(sum);
  }

  const maxVal = Math.max(...weeks, 1);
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
    content: `${weeks.reduce((sum, count) => sum + count, 0)} contributions`,
    fontSize: 10,
    fill: theme.colors.textMuted,
    anchor: "end",
  });

  const baseY = height - 24;

  weeks.forEach((val, i) => {
    const barH = Math.max(2, Math.round((val / maxVal) * MAX_H));
    const x = 24 + i * (BAR_W + BAR_GAP);
    const y = baseY - barH;
    const intensity = val === 0 ? 0 : Math.min(3, Math.floor((val / maxVal) * 4));
    const fill = val === 0 ? theme.colors.bgAlt : (theme.heat[intensity] ?? theme.colors.accent);
    b.raw(
      `<rect x="${x}" y="${y}" width="${BAR_W}" height="${barH}" rx="1" fill="${escapeXml(fill)}" data-count="${val}"/>`,
    );
  });

  return b.build();
};
