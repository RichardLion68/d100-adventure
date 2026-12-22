import React, { useCallback, useEffect, useState } from "react";
import { get, post } from "../api/client";
import type { ItemBackpackSlot } from "./ItemBackpack";

interface Props {
  adventurerId: string;
  currentGold: number;
  /** Called after any sale so the parent can refresh the adventurer. */
  onSold: () => void | Promise<void>;
  onCancel: () => void;
}

interface Pending {
  slot: number;
  quantity: number;
}

export const SellItemsModal: React.FC<Props> = ({
  adventurerId,
  currentGold,
  onSold,
  onCancel,
}) => {
  const [items, setItems] = useState<ItemBackpackSlot[] | null>(null);
  const [gold, setGold] = useState(currentGold);
  const [pending, setPending] = useState<Pending | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await get<ItemBackpackSlot[]>(
      `/adventurers/${adventurerId}/item-backpack`,
    );
    setItems(data);
  }, [adventurerId]);

  useEffect(() => {
    load().catch(() => setError("Could not load the Item Backpack."));
  }, [load]);

  const confirmSale = async () => {
    if (!pending || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await post<{
        item_name: string;
        quantity: number;
        gold_earned: number;
        gold: number;
      }>(`/adventurers/${adventurerId}/item-backpack/${pending.slot}/sell`, {
        quantity: pending.quantity,
      });
      setGold(res.gold);
      setMessage(
        `Sold ${res.quantity > 1 ? `${res.quantity}× ` : ""}${res.item_name} for ${res.gold_earned}gp.`,
      );
      setPending(null);
      await load();
      await onSold();
    } catch (e) {
      const err = e as { message?: string };
      setError(err.message ?? "Could not sell that item.");
    } finally {
      setSubmitting(false);
    }
  };

  const sorted = (items ?? []).slice().sort((a, b) => a.slot - b.slot);

  return (
    <div className="blacksmith-overlay" onClick={onCancel}>
      <div className="blacksmith-modal" onClick={(e) => e.stopPropagation()}>
        <button className="blacksmith-close" onClick={onCancel}>
          ×
        </button>
        <h3 className="blacksmith-title">💰 Sell Items</h3>

        <div className="blacksmith-gold-bar">
          <span className="blacksmith-gold-label">Your Gold</span>
          <span className="blacksmith-gold-value">{gold}gp</span>
        </div>

        <p className="blacksmith-subtitle">
          Sell items from your Item Backpack for their full gold value.
        </p>

        {message && <p className="blacksmith-subtitle">✅ {message}</p>}
        {error && <p className="blacksmith-subtitle">⚠️ {error}</p>}

        {items === null ? (
          <p className="blacksmith-empty">Loading…</p>
        ) : sorted.length === 0 ? (
          <p className="blacksmith-empty">Your Item Backpack is empty.</p>
        ) : (
          <div className="blacksmith-items">
            {sorted.map((it) => {
              const unit = it.gold_value || 0;
              const isConfirming = pending?.slot === it.slot;
              return (
                <div
                  key={it.id}
                  className={`blacksmith-sell-item ${isConfirming ? "confirming" : ""}`}
                >
                  <div className="blacksmith-item-info">
                    <span className="blacksmith-item-name">
                      {it.item_name}
                      {it.quantity > 1 ? ` ×${it.quantity}` : ""}
                    </span>
                    <span className="blacksmith-item-slot">
                      {unit > 0 ? `${unit}gp each` : "No sale value"}
                    </span>
                  </div>
                  <div className="blacksmith-sell-right">
                    {isConfirming && pending ? (
                      <div className="blacksmith-sell-confirm">
                        <span className="blacksmith-sell-confirm-label">
                          Sell {pending.quantity} for {unit * pending.quantity}
                          gp?
                        </span>
                        <button
                          className="blacksmith-sell-yes"
                          onClick={confirmSale}
                          disabled={submitting}
                        >
                          Yes
                        </button>
                        <button
                          className="blacksmith-sell-no"
                          onClick={() => setPending(null)}
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="blacksmith-sell-value">
                          +{unit}gp
                        </span>
                        <button
                          className="blacksmith-sell-btn"
                          disabled={unit <= 0}
                          onClick={() =>
                            setPending({ slot: it.slot, quantity: 1 })
                          }
                        >
                          Sell
                        </button>
                        {it.quantity > 1 && (
                          <button
                            className="blacksmith-sell-btn"
                            disabled={unit <= 0}
                            onClick={() =>
                              setPending({
                                slot: it.slot,
                                quantity: it.quantity,
                              })
                            }
                          >
                            Sell All ({unit * it.quantity}gp)
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="blacksmith-actions">
          <button className="confirm-action-cancel" onClick={onCancel}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
