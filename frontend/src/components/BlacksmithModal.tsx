import React, { useState } from "react";
import "./BlacksmithModal.css";
import type { Armor } from "./EquipmentSection";

export type ArmorSlotKey =
  | "armor_head"
  | "armor_back"
  | "armor_torso"
  | "armor_arms"
  | "armor_hands"
  | "armor_main_hand"
  | "armor_off_hand"
  | "armor_waist"
  | "armor_legs"
  | "armor_feet";

export interface EquippedSlot {
  key: ArmorSlotKey;
  label: string;
  item: Armor;
  damageTracks: number;
}

interface BlacksmithModalProps {
  equippedSlots: EquippedSlot[];
  currentGold: number;
  onRepair: (repairs: { slotKey: ArmorSlotKey; pipsToRemove: number }[], totalCost: number) => Promise<void>;
  onSell: (slotKey: ArmorSlotKey) => Promise<void>;
  onCancel: () => void;
}

type TabType = "repair" | "sell";

function sellValue(item: Armor, damageTracks: number): number {
  return Math.max(0, item.gold_cost - damageTracks * item.fix_cost);
}

export const BlacksmithModal: React.FC<BlacksmithModalProps> = ({
  equippedSlots,
  currentGold,
  onRepair,
  onSell,
  onCancel,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>("repair");
  const [repairSelections, setRepairSelections] = useState<Record<ArmorSlotKey, number>>({} as Record<ArmorSlotKey, number>);
  const [sellConfirmSlot, setSellConfirmSlot] = useState<ArmorSlotKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const damagedSlots = equippedSlots.filter((s) => s.damageTracks > 0);

  const clamp = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, v));

  const setPips = (key: ArmorSlotKey, value: number) => {
    setRepairSelections((prev) => ({ ...prev, [key]: value }));
  };

  const getPips = (key: ArmorSlotKey) => repairSelections[key] ?? 0;

  const repairCost = damagedSlots.reduce((sum, slot) => {
    const pips = getPips(slot.key);
    return sum + pips * slot.item.fix_cost;
  }, 0);

  const repairList = damagedSlots.filter((s) => getPips(s.key) > 0);
  const nothingSelected = repairList.length === 0;
  const canAffordRepair = repairCost <= currentGold;
  const repairDisabled = nothingSelected || !canAffordRepair || submitting;

  const handleRepairConfirm = async () => {
    if (repairDisabled) return;
    setSubmitting(true);
    try {
      const repairs = repairList.map((s) => ({
        slotKey: s.key,
        pipsToRemove: getPips(s.key),
      }));
      await onRepair(repairs, repairCost);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSellConfirm = async () => {
    if (!sellConfirmSlot || submitting) return;
    setSubmitting(true);
    try {
      await onSell(sellConfirmSlot);
      setSellConfirmSlot(null);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmSlotData = sellConfirmSlot
    ? equippedSlots.find((s) => s.key === sellConfirmSlot)
    : null;

  return (
    <div className="blacksmith-overlay" onClick={onCancel}>
      <div className="blacksmith-modal" onClick={(e) => e.stopPropagation()}>
        <button className="blacksmith-close" onClick={onCancel}>×</button>
        <h3 className="blacksmith-title">⚔️ Blacksmith</h3>

        <div className="blacksmith-tabs">
          <button
            className={`blacksmith-tab ${activeTab === "repair" ? "active" : ""}`}
            onClick={() => setActiveTab("repair")}
          >
            🔨 Repair Items
          </button>
          <button
            className={`blacksmith-tab ${activeTab === "sell" ? "active" : ""}`}
            onClick={() => setActiveTab("sell")}
          >
            💰 Sell Equipment
          </button>
        </div>

        <div className="blacksmith-gold-bar">
          <span className="blacksmith-gold-label">Your Gold</span>
          <span className="blacksmith-gold-value">{currentGold}gp</span>
        </div>

        {/* ─── REPAIR TAB ─── */}
        {activeTab === "repair" && (
          <>
            {damagedSlots.length === 0 ? (
              <p className="blacksmith-empty">
                All your equipment is in perfect condition.
              </p>
            ) : (
              <>
                <p className="blacksmith-subtitle">
                  Remove shaded pips from damaged equipment. Each pip costs the
                  item's fix value in gold.
                </p>
                <div className="blacksmith-items">
                  {damagedSlots.map((slot) => {
                    const pips = getPips(slot.key);
                    const cost = pips * slot.item.fix_cost;
                    return (
                      <div key={slot.key} className="blacksmith-item">
                        <div className="blacksmith-item-info">
                          <span className="blacksmith-item-name">{slot.item.name}</span>
                          <span className="blacksmith-item-slot">{slot.label}</span>
                          <div className="blacksmith-damage-pips">
                            {Array.from({ length: 6 }).map((_, i) => (
                              <span
                                key={i}
                                className={`blacksmith-pip ${i < slot.damageTracks ? "shaded" : ""} ${i < slot.damageTracks - pips ? "repairing" : ""}`}
                              />
                            ))}
                            <span className="blacksmith-pip-label">
                              {slot.damageTracks} pip{slot.damageTracks !== 1 ? "s" : ""} damaged · {slot.item.fix_cost}gp each
                            </span>
                          </div>
                        </div>
                        <div className="blacksmith-item-controls">
                          <button
                            className="blacksmith-qty-btn"
                            onClick={() => setPips(slot.key, clamp(pips - 1, 0, slot.damageTracks))}
                            disabled={pips === 0}
                          >
                            −
                          </button>
                          <span className="blacksmith-qty">{pips} / {slot.damageTracks}</span>
                          <button
                            className="blacksmith-qty-btn"
                            onClick={() => setPips(slot.key, clamp(pips + 1, 0, slot.damageTracks))}
                            disabled={pips === slot.damageTracks}
                          >
                            +
                          </button>
                        </div>
                        <span className={`blacksmith-item-cost ${cost > 0 ? "active" : ""}`}>
                          {cost > 0 ? `${cost}gp` : "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className={`blacksmith-total ${!canAffordRepair ? "over" : ""}`}>
                  <span>Total Repair Cost</span>
                  <span className="blacksmith-total-value">{repairCost}gp</span>
                </div>

                {!canAffordRepair && (
                  <p className="blacksmith-error">
                    Not enough gold. Reduce repairs or come back with more coin.
                  </p>
                )}
              </>
            )}

            <div className="blacksmith-actions">
              <button className="confirm-action-cancel" onClick={onCancel}>
                Cancel
              </button>
              {damagedSlots.length > 0 && (
                <button
                  className="confirm-action-confirm"
                  onClick={handleRepairConfirm}
                  disabled={repairDisabled}
                >
                  {submitting ? "Repairing…" : "Repair"}
                </button>
              )}
            </div>
          </>
        )}

        {/* ─── SELL TAB ─── */}
        {activeTab === "sell" && (
          <>
            {equippedSlots.length === 0 ? (
              <p className="blacksmith-empty">You have no equipped items to sell.</p>
            ) : (
              <>
                <p className="blacksmith-subtitle">
                  Sell equipped items for gold. Damaged items sell for less (base
                  cost minus damage deductions).
                </p>
                <div className="blacksmith-items">
                  {equippedSlots.map((slot) => {
                    const value = sellValue(slot.item, slot.damageTracks);
                    const isConfirming = sellConfirmSlot === slot.key;
                    return (
                      <div key={slot.key} className={`blacksmith-sell-item ${isConfirming ? "confirming" : ""}`}>
                        <div className="blacksmith-item-info">
                          <span className="blacksmith-item-name">{slot.item.name}</span>
                          <span className="blacksmith-item-slot">{slot.label}</span>
                          {slot.damageTracks > 0 && (
                            <span className="blacksmith-sell-damage">
                              {slot.damageTracks} pip{slot.damageTracks !== 1 ? "s" : ""} damaged (−{slot.damageTracks * slot.item.fix_cost}gp)
                            </span>
                          )}
                        </div>
                        <div className="blacksmith-sell-right">
                          <span className="blacksmith-sell-value">+{value}gp</span>
                          {isConfirming ? (
                            <div className="blacksmith-sell-confirm">
                              <span className="blacksmith-sell-confirm-label">Sell?</span>
                              <button
                                className="blacksmith-sell-yes"
                                onClick={handleSellConfirm}
                                disabled={submitting}
                              >
                                Yes
                              </button>
                              <button
                                className="blacksmith-sell-no"
                                onClick={() => setSellConfirmSlot(null)}
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              className="blacksmith-sell-btn"
                              onClick={() => setSellConfirmSlot(slot.key)}
                            >
                              Sell
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <div className="blacksmith-actions">
              <button className="confirm-action-cancel" onClick={onCancel}>
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
