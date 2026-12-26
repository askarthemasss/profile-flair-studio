import type { CardRenderer } from "../types.js";
import type { AlmanacParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { escapeXml } from "../svg/escape.js";
import { yearCoverage, periodCoverage, periodLabel } from "../stats/year-coverage.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export const renderAlmanac: CardRenderer<AlmanacParams> = ({ snapshot, theme, params, now }) => {
  const width = 495;
  const height = 240;
  const b = new SvgBuilder({
    width,
    height,
    theme,
    animate: params.animate === "1",
    radius: params.radius ?? theme.radius,
    border: params.hide_border !== "1",
  }).open();

  const years = snapshot.years.slice().sort((a, z) => a.year - z.year);
  const wanted = params.year ?? now.getUTCFullYear();
  const entry = years.find((y) => y.year === wanted) ?? (params.year === undefined ? years[years.length - 1] : undefined);
  const year = entry?.year ?? wanted;
  const days = entry ? yearCoverage(entry, now) : [];
  const coverage = periodCoverage(days);
  const complete = coverage.complete;

  b.text({
    x: 24,
    y: 34,
    content: `Almanac · ${year}`,
    fontSize: 15,
    fontWeight: 600,
    fill: theme.colors.text,
  });
  b.text({
    x: width - 24,
    y: 34,
    content: snapshot.login,
    fontSize: 11,
    fill: theme.colors.textMuted,
    anchor: "end",
  });

  if (!entry) {
    b.text({ x: 24, y: 65, content: "Year unavailable in this contribution snapshot.", fontSize: 12, fill: theme.colors.textMuted });
    b.text({ x: 24, y: 86, content: "Select a year from the cached history (up to three years).", fontSize: 11, fill: theme.colors.textMuted });
    return b.build();
  }

  // Monthly totals from day-of-year data.
  const monthLengths = [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let cursor = 0;
  const monthly = monthLengths.map((len) => {
    const period = periodCoverage(days.slice(cursor, cursor + len));
    cursor += len;
    return period;
  });
  const maxMonth = Math.max(...monthly.map((period) => period.complete ? period.total : 0), 1);
  const busiestMonth = complete && coverage.total > 0
    ? monthly.findIndex((period) => period.total === maxMonth)
    : -1;

  let busiestDayIdx = -1;
  let busiestDayCount = 0;
  days.forEach((count, idx) => {
    if (count !== null && count > busiestDayCount) {
      busiestDayCount = count;
      busiestDayIdx = idx;
    }
  });
  let busiestDayLabel = "—";
  if (busiestDayIdx >= 0) {
    let remaining = busiestDayIdx;
    for (let month = 0; month < 12; month++) {
      if (remaining < monthLengths[month]!) {
        busiestDayLabel = `${MONTHS[month]} ${remaining + 1}`;
        break;
      }
      remaining -= monthLengths[month]!;
    }
  }

  // Longest streak within the chosen year.
  let longest = 0;
  let run = 0;
  for (const count of days) {
    run = count !== null && count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  const activeDays = days.filter((c) => c !== null && c > 0).length;
  // Monthly bars.
  const chartX = 24;
  const chartW = width - 48;
  const baseY = 132;
  const barW = chartW / 12;
  if (!complete) b.text({
    x: 24, y: 52, content: coverage.observed ? "Outlined = incomplete" : "Calendar unavailable",
    fontSize: 10, fill: theme.colors.textMuted,
  });
  monthly.forEach((period, month) => {
    const x = chartX + month * barW + 3;
    if (period.complete) {
      const h = Math.max(2, (period.total / maxMonth) * 64);
      b.raw(
        `<rect x="${x.toFixed(1)}" y="${(baseY - h).toFixed(1)}" width="${(barW - 6).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${escapeXml(month === busiestMonth ? theme.colors.accent : theme.colors.accent2)}" opacity="${month === busiestMonth ? "1" : "0.55"}" data-count="${period.total}"><title>${MONTHS[month]}: ${periodLabel(period)}</title></rect>`,
      );
    } else if (period.elapsed) {
      b.raw(`<rect x="${x.toFixed(1)}" y="${baseY - 6}" width="${(barW - 6).toFixed(1)}" height="6" rx="2" fill="none" stroke="${escapeXml(theme.colors.textMuted)}" data-count="unavailable"><title>${MONTHS[month]}: ${periodLabel(period)}</title></rect>`);
    }
    b.text({
      x: x + (barW - 6) / 2,
      y: baseY + 16,
      content: MONTHS[month]!.slice(0, 1),
      fontSize: 9,
      fill: theme.colors.textMuted,
      anchor: "middle",
    });
  });

  const metrics: [string, string][] = [
    [complete ? "Contributions" : "Known contribs", coverage.observed ? coverage.total.toLocaleString() : "—"],
    [complete ? "Active days" : "Known active days", coverage.observed ? activeDays.toLocaleString() : "—"],
    ["Busiest month", busiestMonth >= 0 ? MONTHS[busiestMonth]! : "—"],
    ["Busiest day", complete && busiestDayCount > 0 ? `${busiestDayLabel} · ${busiestDayCount}` : "—"],
    [complete ? "Longest streak" : "Known streak", coverage.observed ? `${longest}d` : "—"],

  ];
  // These metrics are strictly calendar-derived; current repository metadata cannot establish historical totals.
  const colW = (width - 48) / 4;
  metrics.forEach(([label, value], i) => {
    const x = 24 + (i % 4) * colW;
    const y = i < 4 ? 182 : 218;
    b.text({ x, y, content: value, fontSize: 13, fontWeight: 600, fill: theme.colors.text });
    b.text({ x, y: y + 14, content: label, fontSize: 9, fill: theme.colors.textMuted });
  });

  return b.build();
};
