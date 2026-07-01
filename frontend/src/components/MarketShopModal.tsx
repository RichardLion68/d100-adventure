import React, { useState } from "react";
import { get } from "../api/client";
import "./MarketShopModal.css";

// ── Table config ──────────────────────────────────────────────────────────────

interface TableConfig {
  key: string;
  label: string;
  sublabel: string;
  rollEndpoint: string;
  type: "armor" | "weapon" | "treasure";
}

const MARKET_TABLES: TableConfig[] = [
  { key: "A",  label: "Table A",  sublabel: "Armour",     rollEndpoint: "/armor/roll",     type: "armor"   },
  { key: "TA", label: "Table TA", sublabel: "Treasure A", rollEndpoint: "/treasure-a/roll", type: "treasure" },
  { key: "TB", label: "Table TB", sublabel: "Treasure B", rollEndpoint: "/treasure-b/roll", type: "treasure" },
  { key: "TC", label: "Table TC", sublabel: "Treasure C", rollEndpoint: "/treasure-c/roll", type: "treasure" },
  { key: "W",  label: "Table W",  sublabel: "Weapons",    rollEndpoint: "/weapons/roll",    type: "weapon"  },
];

// ── API response shapes ───────────────────────────────────────────────────────

interface ArmorResult {
  id: number;
  name: string;
  description: string;
  slot: string;
  as_value: number;
  gold_cost: number;
  fix_cost: number;
}

interface WeaponResult {
  id: number;
  name: string;
  description: string;
  damage_modifier: number;
  one_handed: boolean;
  gold_cost: number;
  fix_cost: number;
}

interface TreasureResult {
  id: number;
  treasure_name: string;
  treasure_description: string;
  gp_value: number;
  modifier?: number;
  apply_to?: string;
  duration?: string;
  item_type?: string;
}

// ── Rolled result (normalised) ────────────────────────────────────────────────

interface RolledResult {
  uid: string; // unique within this session (table+index)
  tableKey: string;
  tableType: "armor" | "weapon" | "treasure";
  roll: number;
  itemId: number;
  name: string;
  description: string;
  goldCost: number;
  detail: string; // "Head armour, +2 AS" / "+1 Dmg (two-handed)" / "Apply to: strength"
  isMonetary: boolean;    // Silver Pieces etc – free, no inventory slot
  needsBeltSlot: boolean; // consumable treasure
  needsBackpackSlot: boolean; // armor / weapon
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface MarketShopModalProps {
  reputation: number;
  currentGold: number;
  beltSlotsUsed: number;
  backpackSlotsUsed: number;
  onConfirm: (
    purchases: { table: string; item_id: number; gold_cost: number }[],
    totalCost: number,
  ) => Promise<void>;
  onCancel: () => void;
}

const MAX_BELT_SLOTS = 5;
const MAX_BACKPACK_SLOTS = 10;

// ── Helpers ───────────────────────────────────────────────────────────────────

function rollD100() {
  return Math.floor(Math.random() * 100) + 1;
}

function buildArmorDetail(item: ArmorResult): string {
  return `${item.slot} · +${item.as_value} AS · Fix: ${item.fix_cost}gp`;
}

function buildWeaponDetail(item: WeaponResult): string {
  const handed = item.one_handed ? "One-handed" : "Two-handed";
  return `${handed} · +${item.damage_modifier} Dmg · Fix: ${item.fix_cost}gp`;
}

function buildTreasureDetail(item: TreasureResult): string {
  if (item.apply_to && item.modifier) {
    return `+${item.modifier} ${item.apply_to}${item.duration ? ` (${item.duration})` : ""}`;
  }
  if (item.item_type === "objective") return "Quest objective item";
  return `${item.gp_value}gp value`;
}

function isConsumableTreasure(item: TreasureResult): boolean {
  return !!(item.apply_to || (item.modifier && item.modifier !== 0));
}

// ── Component ─────────────────────────────────────────────────────────────────

export const MarketShopModal: React.FC<MarketShopModalProps> = ({
  reputation,
  currentGold,
  beltSlotsUsed,
  backpackSlotsUsed,
  onConfirm,
  onCancel,
}) => {
  const [phase, setPhase] = useState<"allocate" | "rolling" | "results">("allocate");
  const [allocations, setAllocations] = useState<Record<string, number>>({});
  const [results, setResults] = useState<RolledResult[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalAllocated = Object.values(allocations).reduce((s, v) => s + v, 0);
  const remainingRolls = reputation - totalAllocated;

  const setAlloc = (key: string, val: number) =>
    setAllocations((prev) => ({ ...prev, [key]: Math.max(0, val) }));

  // ── Roll all ────────────────────────────────────────────────────────────────

  const handleRoll = async () => {
    setPhase("rolling");
    setError(null);
    const rolled: RolledResult[] = [];

    try {
      const fetches: Promise<void>[] = [];

      for (const table of MARKET_TABLES) {
        const count = allocations[table.key] ?? 0;
        for (let i = 0; i < count; i++) {
          const roll = rollD100();
          const uid = `${table.key}-${i}-${roll}`;

          fetches.push(
            get<ArmorResult | WeaponResult | TreasureResult>(
              `${table.rollEndpoint}/${roll}`,
            ).then((data) => {
              if (table.type === "armor") {
                const item = data as ArmorResult;
                rolled.push({
                  uid,
                  tableKey: table.key,
                  tableType: "armor",
                  roll,
                  itemId: item.id,
                  name: item.name,
                  description: item.description,
                  goldCost: item.gold_cost,
                  detail: buildArmorDetail(item),
                  isMonetary: false,
                  needsBeltSlot: false,
                  needsBackpackSlot: true,
                });
              } else if (table.type === "weapon") {
                const item = data as WeaponResult;
                rolled.push({
                  uid,
                  tableKey: table.key,
                  tableType: "weapon",
                  roll,
                  itemId: item.id,
                  name: item.name,
                  description: item.description,
                  goldCost: item.gold_cost,
                  detail: buildWeaponDetail(item),
                  isMonetary: false,
                  needsBeltSlot: false,
                  needsBackpackSlot: true,
                });
              } else {
                const item = data as TreasureResult;
                const monetary = !isConsumableTreasure(item);
                rolled.push({
                  uid,
                  tableKey: table.key,
                  tableType: "treasure",
                  roll,
                  itemId: item.id,
                  name: item.treasure_name,
                  description: item.treasure_description,
                  goldCost: monetary ? 0 : item.gp_value,
                  detail: buildTreasureDetail(item),
                  isMonetary: monetary,
                  needsBeltSlot: !monetary,
                  needsBackpackSlot: false,
                });
              }
            }),
          );
        }
      }

      await Promise.all(fetches);
      setResults(rolled);
      setSelected(new Set());
      setPhase("results");
    } catch {
      setError("Failed to fetch some items. Please try again.");
      setPhase("allocate");
    }
  };

  // ── Selection helpers ───────────────────────────────────────────────────────

  const toggleSelected = (uid: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(uid) ? next.delete(uid) : next.add(uid);
      return next;
    });

  const selectedResults = results.filter((r) => selected.has(r.uid));
  const totalCost = selectedResults.reduce((s, r) => s + r.goldCost, 0);

  const beltSlotsNeeded = selectedResults.filter((r) => r.needsBeltSlot).length;
  const backpackSlotsNeeded = selectedResults.filter((r) => r.needsBackpackSlot).length;
  const beltSlotsAvailable = MAX_BELT_SLOTS - beltSlotsUsed;
  const backpackSlotsAvailable = MAX_BACKPACK_SLOTS - backpackSlotsUsed;

  const cantAfford = totalCost > currentGold;
  const noBeltSpace = beltSlotsNeeded > beltSlotsAvailable;
  const noBackpackSpace = backpackSlotsNeeded > backpackSlotsAvailable;
  const nothingSelected = selectedResults.length === 0;
  const confirmDisabled = nothingSelected || cantAfford || noBeltSpace || noBackpackSpace || submitting;

  // ── Confirm purchase ────────────────────────────────────────────────────────

  const handleConfirm = async () => {
    if (confirmDisabled) return;
    setSubmitting(true);
    setError(null);
    try {
      const purchases = selectedResults.map((r) => ({
        table: r.tableKey,
        item_id: r.itemId,
        gold_cost: r.goldCost,
      }));
      await onConfirm(purchases, totalCost);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Purchase failed. Please try again.");
      setSubmitting(false);
    }
  };

  // ── Grouped results for display ─────────────────────────────────────────────

  const groupedResults = MARKET_TABLES.map((t) => ({
    table: t,
    items: results.filter((r) => r.tableKey === t.key),
  })).filter((g) => g.items.length > 0);

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="market-overlay" onClick={onCancel}>
      <div className="market-modal" onClick={(e) => e.stopPropagation()}>
        <button className="market-close" onClick={onCancel}>×</button>

        {/* ── Allocate phase ── */}
        {(phase === "allocate" || phase === "rolling") && (
          <>
            <h3 className="market-title">Search the Market</h3>
            <p className="market-subtitle">
              You have <strong>{reputation}</strong> roll{reputation !== 1 ? "s" : ""} to
              distribute across the tables below. Roll and buy any items you find.
            </p>

            <div className="market-roll-counter">
              <span className={`market-roll-value ${remainingRolls < 0 ? "over" : ""}`}>
                {totalAllocated}
              </span>
              <span className="market-roll-sep"> / </span>
              <span className="market-roll-max">{reputation} rolls</span>
            </div>

            <div className="market-tables">
              {MARKET_TABLES.map((t) => {
                const qty = allocations[t.key] ?? 0;
                return (
                  <div key={t.key} className={`market-table-row ${qty > 0 ? "active" : ""}`}>
                    <div className="market-table-info">
                      <span className="market-table-badge">{t.label}</span>
                      <span className="market-table-sublabel">{t.sublabel}</span>
                    </div>
                    <div className="market-qty-row">
                      <button
                        className="market-qty-btn"
                        onClick={() => setAlloc(t.key, qty - 1)}
                        disabled={qty === 0 || phase === "rolling"}
                      >−</button>
                      <span className="market-qty">{qty}</span>
                      <button
                        className="market-qty-btn"
                        onClick={() => setAlloc(t.key, qty + 1)}
                        disabled={remainingRolls <= 0 || phase === "rolling"}
                      >+</button>
                    </div>
                  </div>
                );
              })}
            </div>

            {error && <p className="market-error">{error}</p>}

            <div className="market-actions">
              <button className="confirm-action-cancel" onClick={onCancel}>
                Cancel
              </button>
              <button
                className="confirm-action-confirm"
                onClick={handleRoll}
                disabled={totalAllocated === 0 || phase === "rolling"}
              >
                {phase === "rolling" ? "Rolling…" : "Roll the Dice"}
              </button>
            </div>
          </>
        )}

        {/* ── Results phase ── */}
        {phase === "results" && (
          <>
            <h3 className="market-title">Market Findings</h3>
            <div className="market-stats-bar">
              <div className="market-stat">
                <span className="market-stat-label">Gold</span>
                <span className="market-stat-value">{currentGold}gp</span>
              </div>
              <div className="market-stat">
                <span className="market-stat-label">Backpack</span>
                <span className={`market-stat-value ${noBackpackSpace ? "over" : ""}`}>
                  {backpackSlotsNeeded}/{backpackSlotsAvailable} slots
                </span>
              </div>
              <div className="market-stat">
                <span className="market-stat-label">Belt</span>
                <span className={`market-stat-value ${noBeltSpace ? "over" : ""}`}>
                  {beltSlotsNeeded}/{beltSlotsAvailable} slots
                </span>
              </div>
            </div>

            <div className="market-results">
              {groupedResults.map(({ table, items }) => (
                <div key={table.key} className="market-group">
                  <div className="market-group-header">
                    <span className="market-table-badge">{table.label}</span>
                    <span className="market-table-sublabel">{table.sublabel}</span>
                  </div>
                  {items.map((result) => {
                    const isSel = selected.has(result.uid);
                    return (
                      <div
                        key={result.uid}
                        className={`market-result-item ${isSel ? "selected" : ""} ${result.isMonetary ? "monetary" : ""}`}
                        onClick={() => toggleSelected(result.uid)}
                      >
                        <div className="market-result-check">
                          <span className={`market-check-box ${isSel ? "checked" : ""}`}>
                            {isSel ? "✓" : ""}
                          </span>
                        </div>
                        <div className="market-result-info">
                          <div className="market-result-header">
                            <span className="market-result-name">{result.name}</span>
                            <span className="market-result-roll">d100: {result.roll}</span>
                          </div>
                          <span className="market-result-detail">{result.detail}</span>
                          {result.isMonetary && (
                            <span className="market-result-tag monetary-tag">
                              Found — +{result.goldCost > 0 ? result.goldCost : "valuable item"}
                            </span>
                          )}
                          {result.needsBeltSlot && (
                            <span className="market-result-tag belt-tag">Belt slot</span>
                          )}
                          {result.needsBackpackSlot && (
                            <span className="market-result-tag backpack-tag">Backpack slot</span>
                          )}
                        </div>
                        <div className="market-result-cost">
                          {result.isMonetary ? (
                            <span className="market-cost-free">Free</span>
                          ) : (
                            <span className="market-cost-value">{result.goldCost}gp</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className={`market-total ${cantAfford ? "over" : ""}`}>
              <span>Total</span>
              <span className="market-total-value">{totalCost}gp</span>
            </div>

            {cantAfford && (
              <p className="market-error">Not enough gold for the selected items.</p>
            )}
            {noBeltSpace && !cantAfford && (
              <p className="market-error">
                Not enough belt slots ({beltSlotsNeeded} needed, {beltSlotsAvailable} free).
              </p>
            )}
            {noBackpackSpace && !cantAfford && !noBeltSpace && (
              <p className="market-error">
                Not enough backpack slots ({backpackSlotsNeeded} needed,{" "}
                {backpackSlotsAvailable} free).
              </p>
            )}
            {error && <p className="market-error">{error}</p>}

            <div className="market-actions">
              <button
                className="confirm-action-cancel"
                onClick={() => { setPhase("allocate"); setError(null); }}
              >
                Re-roll
              </button>
              <button
                className="confirm-action-confirm"
                onClick={handleConfirm}
                disabled={confirmDisabled}
              >
                {submitting ? "Purchasing…" : `Purchase${selectedResults.length > 0 ? ` (${selectedResults.length})` : ""}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
