import type { CardRenderer } from "../types.js";
import type { RhythmDialParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { escapeXml } from "../svg/escape.js";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export const renderRhythmDial: CardRenderer<RhythmDialParams> = ({ snapshot, theme, params }) => {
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
    content: "Rhythm Dial",
    fontSize: 15,
    fontWeight: 600,
    fill: theme.colors.text,
  });
  b.text({
    x: width - 24,
    y: 34,
    content: "contributions by weekday",
    fontSize: 11,
    fill: theme.colors.textMuted,
    anchor: "end",
  });

  // Weekday totals derived from day-of-year arrays. Hour-of-day is not in
  // the snapshot, so this card is honestly weekday-only.
  const totals = new Array<number>(7).fill(0);
  const active = new Array<number>(7).fill(0);
  for (const entry of snapshot.years) {
    const jan1 = new Date(Date.UTC(entry.year, 0, 1)).getUTCDay();
    const limit = Math.min(entry.days.length, isLeap(entry.year) ? 366 : 365);
    for (let i = 0; i < limit; i++) {
      const weekday = (jan1 + i) % 7;
      const count = entry.days[i] ?? 0;
      totals[weekday]! += count;
      if (count > 0) active[weekday]! += 1;
    }
  }

  const max = Math.max(...totals, 1);
  const peak = totals.indexOf(Math.max(...totals));
  const cx = 150;
  const cy = 150;
  const maxR = 78;

  // Guide rings.
  for (const frac of [0.33, 0.66, 1]) {
    b.raw(
      `<circle cx="${cx}" cy="${cy}" r="${(maxR * frac).toFixed(1)}" fill="none" stroke="${escapeXml(theme.colors.border)}" stroke-width="1" opacity="0.6"/>`,
    );
  }

  const point = (weekday: number, frac: number) => {
    const angle = (weekday / 7) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxR * frac,
      y: cy + Math.sin(angle) * maxR * frac,
      angle,
    };
  };

  const polygon = WEEKDAYS.map((_, weekday) => {
    const p = point(weekday, Math.max(0.04, totals[weekday]! / max));
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(" ");
  b.raw(
    `<polygon points="${polygon}" fill="${escapeXml(theme.colors.accent)}" fill-opacity="0.22" stroke="${escapeXml(theme.colors.accent)}" stroke-width="2" stroke-linejoin="round"/>`,
  );

  WEEKDAYS.forEach((label, weekday) => {
    const p = point(weekday, Math.max(0.04, totals[weekday]! / max));
    const labelPoint = point(weekday, 1.18);
    b.raw(
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${weekday === peak ? 5 : 3.5}" fill="${escapeXml(weekday === peak ? theme.colors.accent2 : theme.colors.accent)}"><title>${label}: ${totals[weekday]!.toLocaleString()} contributions</title></circle>`,
    );
    b.text({
      x: labelPoint.x,
      y: labelPoint.y + 4,
      content: label,
      fontSize: 10,
      fontWeight: weekday === peak ? 700 : 400,
      fill: weekday === peak ? theme.colors.text : theme.colors.textMuted,
      anchor: "middle",
    });
  });

  const total = totals.reduce((sum, v) => sum + v, 0);
  const weekend = totals[0]! + totals[6]!;
  const weekendPct = total > 0 ? Math.round((weekend / total) * 100) : 0;
  const rows: [string, string][] = [
    ["Peak day", total > 0 ? WEEKDAYS[peak]! : "—"],
    ["Peak total", totals[peak]!.toLocaleString()],
    ["Weekend share", `${weekendPct}%`],
    ["Active peak days", active[peak]!.toLocaleString()],
  ];
  rows.forEach(([label, value], i) => {
    const y = 92 + i * 38;
    b.text({ x: 292, y, content: value, fontSize: 16, fontWeight: 600, fill: theme.colors.text });
    b.text({ x: 292, y: y + 15, content: label, fontSize: 10, fill: theme.colors.textMuted });
  });

  if (params.show_values === "1") {
    b.text({
      x: 24,
      y: height - 14,
      content: WEEKDAYS.map((d, i) => `${d} ${totals[i]!.toLocaleString()}`).join(" · "),
      fontSize: 9,
      fill: theme.colors.textMuted,
    });
  }

  return b.build();
};
