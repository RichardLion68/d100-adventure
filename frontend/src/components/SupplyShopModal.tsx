import React, { useEffect, useState } from "react";
import { get } from "../api/client";
import "./SupplyShopModal.css";

interface DetailsEffect {
  picks?: number;
  food?: number;
  oil?: number;
  modifier?: string;
  amount?: number;
  duration?: string;
  poison_tracks?: number;
  health_points?: number;
  disease_tracks?: number;
  cast_scroll?: string;
  next_table?: number;
}

interface NeededItem {
  id: number;
  item_name: string;
  details: string;
  d100_min: number;
  d100_max: number;
  gold_value: number;
  details_effects: DetailsEffect[];
}

interface SupplyShopModalProps {
  adventurerId: string;
  currentGold: number;
  reputation: number;
  beltSlotsUsed: number;
  onConfirm: (purchases: { needed_id: number; quantity: number }[], totalCost: number) => Promise<void>;
  onCancel: () => void;
}

const MAX_BELT_SLOTS = 5;

function isSimpleSupply(effects: DetailsEffect[]): boolean {
  return effects.some((e) => e.picks !== undefined || e.food !== undefined || e.oil !== undefined);
}

function effectLabel(effects: DetailsEffect[]): string {
  const labels: string[] = [];
  for (const e of effects) {
    if (e.picks !== undefined) labels.push(`+${e.picks} Pick${e.picks !== 1 ? "s" : ""}`);
    if (e.food !== undefined) labels.push(`+${e.food} Food`);
    if (e.oil !== undefined) labels.push(`+${e.oil} Oil`);
    if (e.modifier) labels.push(`+${e.amount} ${e.modifier}${e.duration ? ` (${e.duration})` : ""}`);
    if (e.poison_tracks !== undefined) labels.push(`−${e.poison_tracks} Poison pip${e.poison_tracks !== 1 ? "s" : ""}`);
    if (e.health_points !== undefined) labels.push(`+${e.health_points} HP`);
    if (e.disease_tracks !== undefined) labels.push(`−${e.disease_tracks} Disease pip${e.disease_tracks !== 1 ? "s" : ""}`);
    if (e.cast_scroll) labels.push(`Cast: ${e.cast_scroll}`);
    if (e.next_table !== undefined) labels.push(`+${e.next_table} next table`);
  }
  return labels.join(", ");
}

export const SupplyShopModal: React.FC<SupplyShopModalProps> = ({
  adventurerId: _adventurerId,
  currentGold,
  reputation,
  beltSlotsUsed,
  onConfirm,
  onCancel,
}) => {
  const [items, setItems] = useState<NeededItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);

  const maxItems = 20 + reputation;
  const beltSlotsAvailable = MAX_BELT_SLOTS - beltSlotsUsed;

  useEffect(() => {
    get<NeededItem[]>("/needed/needed")
      .then((data) => {
        setItems(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const getQty = (id: number) => quantities[id] ?? 0;
  const setQty = (id: number, val: number) =>
    setQuantities((prev) => ({ ...prev, [id]: Math.max(0, val) }));

  const totalItems = Object.values(quantities).reduce((s, v) => s + v, 0);
  const totalCost = items.reduce(
    (s, item) => s + item.gold_value * getQty(item.id),
    0,
  );

  // count belt slots that will be consumed
  const beltSlotsNeeded = items.reduce((s, item) => {
    if (!isSimpleSupply(item.details_effects)) {
      s += getQty(item.id);
    }
    return s;
  }, 0);

  const overItemLimit = totalItems > maxItems;
  const cantAfford = totalCost > currentGold;
  const noBeltSpace = beltSlotsNeeded > beltSlotsAvailable;
  const nothingSelected = totalItems === 0;
  const confirmDisabled =
    nothingSelected || overItemLimit || cantAfford || noBeltSpace || submitting;

  const handleConfirm = async () => {
    if (confirmDisabled) return;
    setSubmitting(true);
    try {
      const purchases = items
        .filter((item) => getQty(item.id) > 0)
        .map((item) => ({ needed_id: item.id, quantity: getQty(item.id) }));
      await onConfirm(purchases, totalCost);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="supply-overlay" onClick={onCancel}>
      <div className="supply-modal" onClick={(e) => e.stopPropagation()}>
        <button className="supply-close" onClick={onCancel}>×</button>
        <h3 className="supply-title">🛒 Supply Trader — Table N</h3>
        <p className="supply-subtitle">
          Purchase essential items for your next adventure. You may buy up to{" "}
          <strong>{maxItems}</strong> items total (20 + REP {reputation}).
        </p>

        <div className="supply-stats-bar">
          <div className="supply-stat">
            <span className="supply-stat-label">Gold</span>
            <span className="supply-stat-value">{currentGold}gp</span>
          </div>
          <div className="supply-stat">
            <span className="supply-stat-label">Items</span>
            <span className={`supply-stat-value ${overItemLimit ? "over" : ""}`}>
              {totalItems} / {maxItems}
            </span>
          </div>
          <div className="supply-stat">
            <span className="supply-stat-label">Belt Slots</span>
            <span className={`supply-stat-value ${noBeltSpace ? "over" : ""}`}>
              {beltSlotsNeeded} needed · {beltSlotsAvailable} free
            </span>
          </div>
        </div>

        {loading ? (
          <p className="supply-loading">Loading items…</p>
        ) : (
          <div className="supply-items">
            {items.map((item) => {
              const qty = getQty(item.id);
              const isBeltItem = !isSimpleSupply(item.details_effects);
              return (
                <div key={item.id} className={`supply-item ${qty > 0 ? "selected" : ""}`}>
                  <div className="supply-item-info">
                    <div className="supply-item-header">
                      <span className="supply-item-name">{item.item_name}</span>
                      {isBeltItem && (
                        <span className="supply-belt-tag">Belt</span>
                      )}
                    </div>
                    <span className="supply-item-detail">{item.details}</span>
                    <span className="supply-item-effect">{effectLabel(item.details_effects)}</span>
                  </div>
                  <div className="supply-item-right">
                    <span className="supply-item-price">{item.gold_value}gp</span>
                    <div className="supply-qty-row">
                      <button
                        className="supply-qty-btn"
                        onClick={() => setQty(item.id, qty - 1)}
                        disabled={qty === 0}
                      >
                        −
                      </button>
                      <span className="supply-qty">{qty}</span>
                      <button
                        className="supply-qty-btn"
                        onClick={() => setQty(item.id, qty + 1)}
                        disabled={totalItems >= maxItems}
                      >
                        +
                      </button>
                    </div>
                    {qty > 0 && (
                      <span className="supply-item-subtotal">
                        {qty * item.gold_value}gp
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className={`supply-total ${cantAfford ? "over" : ""}`}>
          <span>Total</span>
          <span className="supply-total-value">{totalCost}gp</span>
        </div>

        {overItemLimit && (
          <p className="supply-error">
            Item limit reached ({maxItems} max). Remove some to continue.
          </p>
        )}
        {cantAfford && !overItemLimit && (
          <p className="supply-error">Not enough gold for this selection.</p>
        )}
        {noBeltSpace && !overItemLimit && !cantAfford && (
          <p className="supply-error">
            Not enough belt slots for potions/scrolls ({beltSlotsNeeded} needed,{" "}
            {beltSlotsAvailable} available).
          </p>
        )}

        <div className="supply-actions">
          <button className="confirm-action-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="confirm-action-confirm"
            onClick={handleConfirm}
            disabled={confirmDisabled}
          >
            {submitting ? "Purchasing…" : "Purchase"}
          </button>
        </div>
      </div>
    </div>
  );
};
