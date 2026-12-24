import type { CardRenderer } from "../types.js";
import type { LanguagesParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { computeLanguageMix } from "../stats/languages.js";
import { escapeXml } from "../svg/escape.js";

export const renderLanguages: CardRenderer<LanguagesParams> = ({ snapshot, theme, params }) => {
  const { shares, notice } = computeLanguageMix(
    snapshot, params.langs_count, params.hide, params.size_weight, params.count_weight,
  );
  const width = 300;
  const top = notice ? 62 : 44;
  const rowH = params.layout === "compact" ? 18 : 22;
  const rowsY = top + (params.layout === "donut" ? 120 : params.layout === "bar" ? 26 : 12);
  const height = shares.length ? rowsY + shares.length * rowH + 8 : top + 18;
  const b = new SvgBuilder({
    width, height, theme,
    animate: params.animate === "1",
    radius: params.radius ?? theme.radius,
    border: params.hide_border !== "1",
  }).open();
  b.text({
    x: 24, y: 30, content: "Top Languages",
    fontSize: 13, fontWeight: 600, fill: theme.colors.text,
  });
  if (notice) b.text({ x: 24, y: 46, content: notice, fontSize: 10, fill: theme.colors.textMuted });
  if (shares.length === 0) return b.build();

  if (params.layout === "bar") {
    const barW = 252;
    b.rect({ x: 24, y: top, width: barW, height: 8, fill: theme.colors.bgAlt, rx: 4 });
    let offset = 0;
    shares.forEach((lang) => {
      const start = Math.round((offset / 100) * barW);
      offset += lang.pct;
      const end = Math.round((offset / 100) * barW);
      b.raw(`<rect x="${24 + start}" y="${top}" width="${end - start}" height="8" fill="${escapeXml(lang.color ?? theme.colors.accent)}"/>`);
    });
  } else if (params.layout === "donut") {
    const cx = width / 2, cy = top + 48, radius = 40;
    b.raw(`<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${escapeXml(theme.colors.bgAlt)}" stroke-width="14"/>`);
    let offset = 0;
    shares.forEach((lang) => {
      // pathLength=100 gives a true percent-based stroke without arc singularities.
      b.raw(`<circle cx="${cx}" cy="${cy}" r="${radius}" pathLength="100" fill="none" stroke="${escapeXml(lang.color ?? theme.colors.accent)}" stroke-width="14" stroke-dasharray="${lang.pct} ${100 - lang.pct}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"/>`);
      offset += lang.pct;
    });
  }

  shares.forEach((lang, i) => {
    const y = rowsY + i * rowH;
    b.raw(`<circle cx="30" cy="${y - 4}" r="${params.layout === "compact" ? 3 : 5}" fill="${escapeXml(lang.color ?? theme.colors.accent)}"/>`);
    b.text({ x: 42, y, content: lang.name, fontSize: 11, fill: theme.colors.text });
    b.text({ x: 276, y, content: `${lang.pct}%`, fontSize: 10, fill: theme.colors.textMuted, anchor: "end" });
  });
  return b.build();
};
