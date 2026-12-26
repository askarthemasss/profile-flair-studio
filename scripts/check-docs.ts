import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { CARD_IDS } from "../packages/core/src/types.js";

const root = resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(resolve(root, file), "utf8");
const errors: string[] = [];
const readme = read("README.md");
const action = read("packages/action/README.md");
const cards = readme.split("## Cards")[1]?.split("## Tech stack")[0] ?? "";
const rows = [...cards.matchAll(/^\|\s*`([a-z-]+)`\s*\|/gm)].map((match) => match[1]!);
const actionList = action.split("\n").find((line) => line.startsWith("`cards` accepts")) ?? "";
const actionIds = [...actionList.matchAll(/`([a-z-]+)`/g)].map((match) => match[1]!).filter((id) => id !== "cards");
const sameCards = (ids: string[]) => ids.length === CARD_IDS.length && new Set(ids).size === CARD_IDS.length && CARD_IDS.every((id) => ids.includes(id));
if (!sameCards(rows)) errors.push("README card table must list every card exactly once");
if (!sameCards(actionIds)) errors.push("Action README input list must contain every card exactly once");
if (!action.includes("uses: askarthemasss/sigil/packages/action@")) errors.push("Action README must use canonical repository path");

const docs = ["README.md", "CONTRIBUTING.md", "packages/action/README.md", "apps/render/README.md"];
const references = [...docs, ".github/ISSUE_TEMPLATE/config.yml", "apps/render/src/index.ts", "apps/studio/src/components/layout/AppShell.tsx", "apps/studio/src/components/layout/Header.tsx", "apps/studio/src/pages/docs.tsx", "apps/studio/src/pages/themes.tsx"];
for (const file of references) {
  // README documents this exact legacy Vercel hostname as a pending redirect.
  // Keep rejecting the old repository name and all other stale references.
  const text = file === "README.md" ? read(file).replaceAll("`profile-flair-studio.vercel.app`", "") : read(file);
  if (text.includes("profile-flair-studio")) errors.push(`Stale canonical repository reference: ${file}`);
}
for (const file of docs) {
  for (const match of read(file).replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*$/gm, "").matchAll(/\[[^\]\n]*\]\(([^)\s]+)\)/g)) {
    const link = match[1]!;
    if (/^(?:[a-z]+:|#)/i.test(link)) continue;
    const target = link.split("#")[0]!;
    if (!existsSync(resolve(root, dirname(file), target))) errors.push(`Missing local link in ${file}: ${link}`);
  }
}
const scripts = JSON.parse(read("package.json")).scripts as Record<string, string>;
for (const script of ["test", "typecheck", "lint", "build", "validate:themes", "check:svg", "check:docs"]) {
  if (!scripts[script] || !readme.includes(`pnpm ${script}`)) errors.push(`Missing documented script: ${script}`);
}
if (errors.length) throw new Error(errors.join("\n"));
console.log(`Documentation checks passed for ${CARD_IDS.length} registered cards, canonical links and scripts.`);
