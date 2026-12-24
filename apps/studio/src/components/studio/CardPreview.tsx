import React, { useMemo } from "react";
import { CARD_PARAM_SCHEMAS, CARD_RENDERERS, SvgBuilder } from "@sigil/core";
import type { CardPreviewProps } from "../../types.js";

export const CardPreview: React.FC<CardPreviewProps> = ({ card, snapshot, theme }) => {
  const svgOutput = useMemo(() => {
    const renderer = CARD_RENDERERS[card.card];
    if (!renderer) {
      return `<svg width="400" height="100" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#16151a"/><text x="20" y="50" fill="#f87171" font-family="monospace" font-size="12">Unknown card: ${card.card}</text></svg>`;
    }

    try {
      // Parse through the same schema as the render route, so numeric coercion
      // and defaults (heatmap weeks, achievement cols, show toggles) land the
      // card in a fully defaulted state instead of rendering `undefined`.
      const parsed = CARD_PARAM_SCHEMAS[card.card].safeParse({
        user: snapshot.login,
        theme: theme.id,
        animate: "1",
        hide_border: "0",
        ...card.params,
      });
      if (!parsed.success) {
        // Never render with unparsed params: that would diverge from the
        // Worker and could silently substitute a default selection.
        const issue = parsed.error.issues[0];
        const error = new SvgBuilder({ width: 400, height: 84, theme, animate: false }).open();
        error.text({
          x: 20,
          y: 32,
          content: "Invalid card parameters",
          fontSize: 13,
          fontWeight: 600,
        });
        error.text({
          x: 20,
          y: 55,
          content: (issue
            ? `${issue.path.join(".")}: ${issue.message}`
            : "Check the card settings."
          ).slice(0, 64),
          fontSize: 11,
          fill: theme.colors.textMuted,
        });
        return error.build();
      }
      return renderer({
        snapshot,
        theme,
        params: parsed.data,
        now: new Date(),
      });
    } catch (err) {
      console.error(`Error rendering card ${card.card}:`, err);
      return `<svg width="400" height="100" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#16151a"/><text x="20" y="50" fill="#f87171" font-family="monospace" font-size="12">Rendering error</text></svg>`;
    }
  }, [card.card, card.params, snapshot, theme]);

  return (
    <div
      className="card-preview-wrapper flex w-full items-center justify-center overflow-x-auto p-2"
      dangerouslySetInnerHTML={{ __html: svgOutput }}
    />
  );
};
