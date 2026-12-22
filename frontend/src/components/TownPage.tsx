import React, { useState } from "react";
import { put, post, del } from "../api/client";
import type { Adventurer } from "./CharacterDisplay";
import { ConfirmActionModal } from "./ConfirmActionModal";
import { HealerModal } from "./HealerModal";
import { BlacksmithModal } from "./BlacksmithModal";
import type { ArmorSlotKey, EquippedSlot } from "./BlacksmithModal";
import { SupplyShopModal } from "./SupplyShopModal";
import { MarketShopModal } from "./MarketShopModal";
import { TrainingModal } from "./TrainingModal";
import { SellItemsModal } from "./SellItemsModal";
import { journalEvent } from "./journalEvent";
import "./TownPage.css";

interface TownPageProps {
  adventurer: Adventurer;
  onAdventurerUpdate: () => Promise<void>;
}

const SLOT_META: { key: ArmorSlotKey; label: string; apiSlot: string }[] = [
  { key: "armor_head",      label: "Head",      apiSlot: "Head" },
  { key: "armor_back",      label: "Back",      apiSlot: "Back" },
  { key: "armor_torso",     label: "Torso",     apiSlot: "Torso" },
  { key: "armor_arms",      label: "Arms",      apiSlot: "Arms" },
  { key: "armor_hands",     label: "Hands",     apiSlot: "Hands" },
  { key: "armor_main_hand", label: "Main Hand", apiSlot: "Main Hand" },
  { key: "armor_off_hand",  label: "Off Hand",  apiSlot: "Off Hand" },
  { key: "armor_waist",     label: "Waist",     apiSlot: "Waist" },
  { key: "armor_legs",      label: "Legs",      apiSlot: "Legs" },
  { key: "armor_feet",      label: "Feet",      apiSlot: "Feet" },
];

const DAMAGE_TRACK_KEY: Record<ArmorSlotKey, keyof Adventurer> = {
  armor_head:      "armor_head_damage_tracks",
  armor_back:      "armor_back_damage_tracks",
  armor_torso:     "armor_torso_damage_tracks",
  armor_arms:      "armor_arms_damage_tracks",
  armor_hands:     "armor_hands_damage_tracks",
  armor_main_hand: "armor_main_hand_damage_tracks",
  armor_off_hand:  "armor_off_hand_damage_tracks",
  armor_waist:     "armor_waist_damage_tracks",
  armor_legs:      "armor_legs_damage_tracks",
  armor_feet:      "armor_feet_damage_tracks",
};

export const TownPage: React.FC<TownPageProps> = ({
  adventurer,
  onAdventurerUpdate,
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [showRefreshModal, setShowRefreshModal] = useState(false);
  const [healing, setHealing] = useState(false);
  const [showHealModal, setShowHealModal] = useState(false);
  const [showBlacksmithModal, setShowBlacksmithModal] = useState(false);
  const [showSupplyModal, setShowSupplyModal] = useState(false);
  const [showMarketModal, setShowMarketModal] = useState(false);
  const [showTrainingModal, setShowTrainingModal] = useState(false);
  const [showSellModal, setShowSellModal] = useState(false);

  // ── Healer ──────────────────────────────────────────────────────────
  const lostHP = Math.min(
    adventurer.characteristics.health_points,
    Math.max(
      0,
      adventurer.characteristics.health_points -
        adventurer.characteristics.health_points_adjusted,
    ),
  );
  const canHeal =
    adventurer.poison_count > 0 || adventurer.disease_count > 0 || lostHP > 0;

  const handleConfirmHeal = async (
    poisonToRemove: number,
    diseaseToRemove: number,
    hpToRestore: number,
    totalCost: number,
  ) => {
    setShowHealModal(false);
    if (healing) return;
    setHealing(true);
    try {
      await put(`/adventurers/${adventurer.id}`, {
        poison_count: adventurer.poison_count - poisonToRemove,
        disease_count: adventurer.disease_count - diseaseToRemove,
        gold: adventurer.gold - totalCost,
        characteristics: {
          health_points_adjusted:
            adventurer.characteristics.health_points_adjusted + hpToRestore,
        },
      });
      journalEvent(adventurer.id, "heal");
      await onAdventurerUpdate();
    } catch (err) {
      console.error("Failed to heal:", err);
    } finally {
      setHealing(false);
    }
  };

  // ── Refresh ─────────────────────────────────────────────────────────
  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await put(`/adventurers/${adventurer.id}`, {
        keys_count: 0,
        levers_count: 0,
      });
      await post(`/adventurers/${adventurer.id}/time-track/reset`);
      journalEvent(adventurer.id, "refresh");
      await onAdventurerUpdate();
    } catch (err) {
      console.error("Failed to refresh tracks:", err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleConfirmRefresh = async () => {
    setShowRefreshModal(false);
    await handleRefresh();
  };

  // ── Blacksmith ───────────────────────────────────────────────────────
  const equippedSlots: EquippedSlot[] = SLOT_META.flatMap((meta) => {
    const item = adventurer[meta.key as keyof Adventurer] as
      | Adventurer["armor_head"]
      | undefined;
    if (!item) return [];
    const damageTracks =
      (adventurer[DAMAGE_TRACK_KEY[meta.key]] as number | undefined) ?? 0;
    return [{ key: meta.key, label: meta.label, item, damageTracks }];
  });

  const hasEquipment = equippedSlots.length > 0;

  const handleRepair = async (
    repairs: { slotKey: ArmorSlotKey; pipsToRemove: number }[],
    _totalCost: number,
  ) => {
    for (const { slotKey, pipsToRemove } of repairs) {
      const meta = SLOT_META.find((m) => m.key === slotKey)!;
      await post(`/adventurers/${adventurer.id}/equipment/${encodeURIComponent(meta.apiSlot)}/repair`, {
        pips_to_remove: pipsToRemove,
      });
    }
    await onAdventurerUpdate();
    setShowBlacksmithModal(false);
  };

  const handleSell = async (slotKey: ArmorSlotKey) => {
    const meta = SLOT_META.find((m) => m.key === slotKey)!;
    await del(`/adventurers/${adventurer.id}/equipment/${encodeURIComponent(meta.apiSlot)}`);
    await onAdventurerUpdate();
  };

  // ── Training ─────────────────────────────────────────────────────────
  const handleTraining = async (
    skillEntries: { skill: string; pips: number }[],
    charEntries: { characteristic: string; pips: number }[],
    hpPips: number,
    _totalCost: number,
  ) => {
    await post(`/adventurers/${adventurer.id}/train`, {
      skill_entries: skillEntries,
      char_entries: charEntries,
      hp_pips: hpPips,
    });
    await onAdventurerUpdate();
    setShowTrainingModal(false);
  };

  // ── Search the Market ────────────────────────────────────────────────
  const backpackSlotsUsed = adventurer.equipment_backpack?.length ?? 0;

  const handleBuyMarketItems = async (
    purchases: { table: string; item_id: number; gold_cost: number }[],
    _totalCost: number,
  ) => {
    await post(`/adventurers/${adventurer.id}/buy-market-items`, { purchases });
    journalEvent(adventurer.id, "buy");
    await onAdventurerUpdate();
    setShowMarketModal(false);
  };

  // ── Supply Trader ────────────────────────────────────────────────────
  const beltSlotsUsed = adventurer.belt_items?.length ?? 0;

  const handleBuyNeeded = async (
    purchases: { needed_id: number; quantity: number }[],
    _totalCost: number,
  ) => {
    await post(`/adventurers/${adventurer.id}/buy-needed`, { purchases });
    journalEvent(adventurer.id, "buy");
    await onAdventurerUpdate();
    setShowSupplyModal(false);
  };

  return (
    <div className="town-page">
      <div className="town-header">
        <h2>Town</h2>
        <p className="town-subtitle">
          Welcome back, {adventurer.first_name}. What would you like to do?
        </p>
      </div>

      <div className="town-grid">
        <div className="town-card">
          <div className="town-card-icon">🔄</div>
          <h3>Refresh Tracks</h3>
          <p>Reset Keys and Levers tracks. Reset Time Track.</p>
          <button
            className="refresh-button"
            onClick={() => setShowRefreshModal(true)}
            disabled={refreshing}
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="town-card">
          <div className="town-card-icon">🏥</div>
          <h3>Healer</h3>
          <p>
            Remove Poison pips (40gp each), Disease pips (65gp each), and
            restore lost HP (20gp each).
          </p>
          <button
            className="refresh-button"
            onClick={() => setShowHealModal(true)}
            disabled={!canHeal || healing}
          >
            {healing ? "Healing..." : "Heal"}
          </button>
        </div>

        <div className="town-card">
          <div className="town-card-icon">⚔️</div>
          <h3>Blacksmith</h3>
          <p>Repair damaged equipment or sell items you no longer need.</p>
          <button
            className="refresh-button"
            onClick={() => setShowBlacksmithModal(true)}
            disabled={!hasEquipment}
          >
            Visit
          </button>
        </div>

        <div className="town-card">
          <div className="town-card-icon">💰</div>
          <h3>Sell Items</h3>
          <p>Sell items from your Item Backpack to collect their gold value.</p>
          <button
            className="refresh-button"
            onClick={() => setShowSellModal(true)}
          >
            Sell
          </button>
        </div>

        <div className="town-card">
          <div className="town-card-icon">⚖️</div>
          <h3>Supply Trader</h3>
          <p>
            Buy essential supplies from Table N — picks, food, oil, potions, and
            more. Max {20 + (adventurer.reputation ?? 0)} items (20 + REP).
          </p>
          <button
            className="refresh-button"
            onClick={() => setShowSupplyModal(true)}
          >
            Shop
          </button>
        </div>

        <div className="town-card">
          <div className="town-card-icon">🪙</div>
          <h3>Search the Market</h3>
          <p>
            Roll on Tables A, TA, TB, TC and W — up to{" "}
            {adventurer.reputation ?? 0} time{(adventurer.reputation ?? 0) !== 1 ? "s" : ""} (your REP) — and buy any
            items you find.
          </p>
          <button
            className="refresh-button"
            onClick={() => setShowMarketModal(true)}
            disabled={(adventurer.reputation ?? 0) === 0}
          >
            Browse
          </button>
        </div>

        <div className="town-card">
          <div className="town-card-icon">📚</div>
          <h3>Training Hall</h3>
          <p>
            Shade up to <strong>{adventurer.reputation ?? 0}</strong> experience pips (your REP)
            across Skills (200gp), Characteristics (2,000gp), or HP (20,000gp).
          </p>
          <button
            className="refresh-button"
            onClick={() => setShowTrainingModal(true)}
            disabled={(adventurer.reputation ?? 0) === 0}
          >
            Train
          </button>
        </div>

        <div className="town-card">
          <div className="town-card-icon">🍺</div>
          <h3>Tavern</h3>
          <p>Rest, gather rumors, and recruit companions.</p>
          <span className="town-card-badge coming-soon">Coming Soon</span>
        </div>
      </div>

      {showRefreshModal && (
        <ConfirmActionModal
          title="Refresh Tracks"
          description="This will reset all Keys and Levers acquired from any previous dungeon back to 0, and reset the Time Track to the starting position. Are you sure you want to continue?"
          onConfirm={handleConfirmRefresh}
          onCancel={() => setShowRefreshModal(false)}
          confirmLabel={refreshing ? "Refreshing..." : "Refresh"}
          confirmDisabled={refreshing}
        />
      )}

      {showHealModal && (
        <HealerModal
          poisonPips={adventurer.poison_count}
          diseasePips={adventurer.disease_count}
          lostHP={lostHP}
          currentGold={adventurer.gold}
          onConfirm={handleConfirmHeal}
          onCancel={() => setShowHealModal(false)}
        />
      )}

      {showBlacksmithModal && (
        <BlacksmithModal
          equippedSlots={equippedSlots}
          currentGold={adventurer.gold}
          onRepair={handleRepair}
          onSell={handleSell}
          onCancel={() => setShowBlacksmithModal(false)}
        />
      )}

      {showSellModal && (
        <SellItemsModal
          adventurerId={String(adventurer.id)}
          currentGold={adventurer.gold}
          onSold={onAdventurerUpdate}
          onCancel={() => setShowSellModal(false)}
        />
      )}

      {showTrainingModal && (
        <TrainingModal
          adventurer={adventurer}
          onConfirm={handleTraining}
          onCancel={() => setShowTrainingModal(false)}
        />
      )}

      {showMarketModal && (
        <MarketShopModal
          reputation={adventurer.reputation ?? 0}
          currentGold={adventurer.gold}
          beltSlotsUsed={beltSlotsUsed}
          backpackSlotsUsed={backpackSlotsUsed}
          onConfirm={handleBuyMarketItems}
          onCancel={() => setShowMarketModal(false)}
        />
      )}

      {showSupplyModal && (
        <SupplyShopModal
          adventurerId={String(adventurer.id)}
          currentGold={adventurer.gold}
          reputation={adventurer.reputation ?? 0}
          beltSlotsUsed={beltSlotsUsed}
          onConfirm={handleBuyNeeded}
          onCancel={() => setShowSupplyModal(false)}
        />
      )}
    </div>
  );
};
