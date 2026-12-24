import type { GithubSnapshot } from "../types.js";

export interface LanguageShare {
  name: string;
  color: string | null;
  bytes: number;
  pct: number;
}

interface LanguageMix {
  shares: LanguageShare[];
  notice?: string;
}

export function computeLanguageMix(
  snapshot: GithubSnapshot,
  maxLangs = 8,
  hideNames: string[] = [],
  sizeWeight = 0.5,
  countWeight = 0.5,
): LanguageMix {
  const hidden = new Set(hideNames.map((name) => name.toLowerCase()));
  const languages = snapshot.languages.filter((lang) => !hidden.has(lang.name.toLowerCase()));
  const bytes = languages.reduce((sum, lang) => sum + lang.bytes, 0);
  // Do not invent counts for snapshots cached before this field was introduced.
  const counts = languages.every((lang) => lang.repoCount !== undefined)
    ? languages.reduce((sum, lang) => sum + (lang.repoCount ?? 0), 0)
    : 0;
  const size = bytes > 0 ? sizeWeight : 0;
  const count = counts > 0 ? countWeight : 0;
  if (size + count <= 0) {
    return { shares: [], notice: languages.length ? "Requested language data unavailable" : "No language data" };
  }

  const notice =
    size === 0 && count > 0 && snapshot.languageCountBasis === "primary"
      ? "Primary-language repository counts"
      : sizeWeight > 0 && size === 0
        ? "Bytes unavailable; using repository counts"
        : countWeight > 0 && count === 0
          ? "Repository counts unavailable; using bytes"
          : undefined;

  // Normalize bytes and counts separately before mixing their relative weights.
  // Rank by the mixed score before selecting the requested number of languages.
  const top = languages.map((lang) => ({
    lang,
    score: (size ? (lang.bytes / bytes) * size : 0) +
      (count ? ((lang.repoCount ?? 0) / counts) * count : 0),
  })).filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.lang.name.localeCompare(b.lang.name))
    .slice(0, maxLangs);
  const total = top.reduce((sum, { score }) => sum + score, 0);
  const shares = top.map(({ lang, score }) => {
    const exact = (score / total) * 1000;
    return { lang, tenths: Math.floor(exact), remainder: exact % 1 };
  });
  // Largest-remainder rounding makes displayed percentages add up to 100%.
  const remaining = 1000 - shares.reduce((sum, entry) => sum + entry.tenths, 0);
  [...shares].sort((a, b) => b.remainder - a.remainder).slice(0, remaining)
    .forEach((entry) => entry.tenths++);
  return {
    shares: shares.map(({ lang, tenths }) => ({
      name: lang.name, color: lang.color, bytes: lang.bytes, pct: tenths / 10,
    })),
    notice,
  };
}

/** Ranked language shares after hide, weights, and count filters. */
export function computeLanguageShares(
  snapshot: GithubSnapshot,
  maxLangs = 8,
  hideNames: string[] = [],
  sizeWeight = 0.5,
  countWeight = 0.5,
): LanguageShare[] {
  return computeLanguageMix(snapshot, maxLangs, hideNames, sizeWeight, countWeight).shares;
}
