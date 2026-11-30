import React from "react";
import { CARD_IDS, type CardId } from "@sigil/core";
import { toast } from "sonner";
import { useStudioStore } from "../../store/studio-store.js";
import type { PackCard } from "../../types.js";
import { Trash2, ArrowUp, ArrowDown } from "lucide-react";

export const PackList: React.FC = () => {
  const { cards, selectedUid, setSelectedUid, addCard, removeCard, moveCard, restoreCard } =
    useStudioStore();

  const handleAdd = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value as CardId;
    if (val) {
      addCard(val);
      e.target.value = "";
    }
  };

  const handleRemove = (card: PackCard, index: number) => {
    removeCard(card.uid);
    toast("Card removed", {
      description: `${card.card} is out of the pack.`,
      action: {
        label: "Undo",
        onClick: () => restoreCard(card, index),
      },
    });
  };

  return (
    <section aria-labelledby="pack-heading" className="flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2
            id="pack-heading"
            className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-charcoal"
          >
            Active cards ({cards.length})
          </h2>
          <p className="mt-0.5 font-display text-sm italic text-warm-grey">
            Arrange and configure your flair stack.
          </p>
        </div>

        <select
          defaultValue=""
          onChange={handleAdd}
          aria-label="Add a card to the pack"
          className="notebook-field h-11 w-auto shrink-0 text-sm"
        >
          <option value="" disabled>
            + Add card…
          </option>
          {CARD_IDS.map((id: CardId) => (
            <option key={id} value={id}>
              {id.charAt(0).toUpperCase() + id.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-1 flex flex-col gap-2">
        {cards.length === 0 ? (
          <div className="rounded-md border border-dashed border-line p-6 text-center">
            <p className="font-display text-base italic text-warm-grey">
              No cards in this pack yet.
            </p>
            <p className="mt-1 text-sm text-warm-grey">Select a card above to begin.</p>
          </div>
        ) : (
          cards.map((card, idx) => {
            const isSelected = card.uid === selectedUid;
            return (
              <div key={card.uid} data-selected={isSelected} className="pack-item">
                <button
                  type="button"
                  onClick={() => setSelectedUid(card.uid)}
                  aria-pressed={isSelected}
                  className="pack-item__select"
                >
                  <span className="truncate font-mono text-sm font-medium">
                    {idx + 1}. {card.card.toUpperCase()}
                  </span>
                </button>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveCard(idx, idx - 1)}
                    className="notebook-btn notebook-btn--ghost notebook-btn--icon"
                    title="Move up"
                    aria-label={`Move ${card.card} up`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === cards.length - 1}
                    onClick={() => moveCard(idx, idx + 1)}
                    className="notebook-btn notebook-btn--ghost notebook-btn--icon"
                    title="Move down"
                    aria-label={`Move ${card.card} down`}
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(card, idx)}
                    className="notebook-btn notebook-btn--ghost notebook-btn--icon hover:text-crimson"
                    title="Remove card"
                    aria-label={`Remove ${card.card}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
