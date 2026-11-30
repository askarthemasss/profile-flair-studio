import React from "react";
import { contrastRatio } from "@sigil/core";
import type { ThemeCardProps } from "../../types.js";
import { Check, ArrowRight } from "lucide-react";

export const ThemeCard: React.FC<ThemeCardProps> = ({ theme, onApply }) => {
  const textRatio = contrastRatio(theme.colors.text, theme.colors.bg);
  const accentRatio = contrastRatio(theme.colors.accent, theme.colors.bg);

  return (
    <div className="notebook-card flex flex-col gap-4 p-5">
      <div>
        {/* Visual swatch preview: product content, so its colors stay independent. */}
        <div
          className="relative mb-3.5 flex h-24 w-full flex-col justify-between rounded-md border p-3"
          style={{
            backgroundColor: theme.colors.bg,
            borderColor: theme.colors.border,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm font-semibold" style={{ color: theme.colors.text }}>
              {theme.name}
            </span>
            <span
              className="rounded px-2 py-0.5 font-mono text-xs uppercase"
              style={{
                backgroundColor: theme.colors.bgAlt,
                color: theme.colors.accent,
              }}
            >
              {theme.mode}
            </span>
          </div>

          <div className="flex items-center gap-1.5" aria-hidden="true">
            {theme.heat.map((c: string, i: number) => (
              <span
                key={i}
                className="h-3.5 w-3.5 rounded-sm border border-black/20"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-lg font-normal tracking-[0.02em] text-charcoal">
            {theme.name}
          </h3>
          <span className="shrink-0 font-mono text-xs text-warm-grey">by @{theme.author}</span>
        </div>

        <dl
          className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-warm-grey"
          title="WCAG contrast against this theme's card background"
        >
          <div className="flex gap-1">
            <dt>Text</dt>
            <dd>{textRatio.toFixed(1)}:1</dd>
          </div>
          <div className="flex gap-1">
            <dt>Accent</dt>
            <dd>{accentRatio.toFixed(1)}:1</dd>
          </div>
        </dl>
      </div>

      <div className="border-t border-line pt-3">
        <button
          type="button"
          onClick={() => onApply(theme.id)}
          aria-label={`Use the ${theme.name} theme`}
          className="notebook-btn notebook-btn--secondary w-full"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Use Theme</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
