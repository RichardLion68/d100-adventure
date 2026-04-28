/**
 * GamePlayPage Component
 *
 * Purpose: Main gameplay interface for an active adventurer session.
 * Provides real-time access to character stats, equipment management,
 * dice rolling, item discovery, encounters, and action logging.
 *
 * Key Features:
 * - Complete character dashboard with all adventurer stats
 * - Drag & drop equipment system for equipping armor/weapons
 * - Dice rolling integration with roll-based item/encounter lookup
 * - Persistent localStorage state that survives page navigation
 * - Action log system tracks all player activities
 * - Collapsible sidebar panels for inventory, skills, backpacks
 * - Dynamic encounter, armor, and weapon generation from d100 rolls
 */
import React, { useState, useCallback, useEffect } from "react";
import { PartyPanel } from "./gameplay/PartyPanel";
import { QuickEquipment } from "./gameplay/QuickEquipment";
import { QuickBeltSlots } from "./gameplay/QuickBeltSlots";
import { QuickSkills } from "./gameplay/QuickSkills";
import { QuickInventory } from "./gameplay/QuickInventory";
import { QuickEquipmentBackpack } from "./gameplay/QuickEquipmentBackpack";
import { QuickItemBackpack } from "./gameplay/QuickItemBackpack";
import { CollapsiblePanel } from "./CollapsiblePanel";
import { DiceRollerPanel } from "./gameplay/DiceRollerPanel";
import StarRating from "./StarRating";
import { get } from "../api/client";
import type { Armor } from "./EquipmentSection";
import type { DieType } from "./gameplay/DiceRollerPanel";

/** Weapon item data structure for roll generation */
interface Weapon {
  id: number;
  name: string;
  description: string;
  one_handed: boolean;
  combat_type?: string;
  damage_modifier: number;
  gold_cost: number;
  fix_cost: number;
  damage_tracks?: number;
}

export interface DragItem extends Armor {
  itemType: "armor" | "weapon";
  _backpackSlot?: number;
}

interface KillOption {
  table: string;
  modifier: number;
}

interface EncounterResult {
  id: number;
  d100_min: number;
  d100_max: number;
  monster_name: string;
  attack_value: string;
  defense_value: number;
  damage_value: number;
  health_points: string;
  kill_options: KillOption[];
  abilities: string;
}

interface ActionLogEntry {
  id: string;
  timestamp: Date;
  message: string;
  type: "equip" | "roll" | "error" | "info";
}

interface Adventurer {
  id: string;
  first_name: string;
  last_name?: string;
  descriptor?: string;
  race: string;
  hero_path: string;
  reputation: number;
  fate: number;
  life: number;
  lawless_points: number;
  guild: boolean;
  dual_wield: boolean;
  gold: number;
  characteristics: {
    strength: number;
    dexterity: number;
    intelligence: number;
    primary_characteristic: "strength" | "dexterity" | "intelligence";
    health_points: number;
    health_points_adjusted: number;
  };
  strength: number;
  dexterity: number;
  intelligence: number;
  armor_head?: { name: string; as_type?: string; as_value?: number };
  armor_back?: { name: string; as_type?: string; as_value?: number };
  armor_torso?: { name: string; as_type?: string; as_value?: number };
  armor_arms?: { name: string; as_type?: string; as_value?: number };
  armor_hands?: { name: string; as_type?: string; as_value?: number };
  armor_main_hand?: { name: string; as_type?: string; as_value?: number };
  armor_off_hand?: { name: string; as_type?: string; as_value?: number };
  armor_waist?: { name: string; as_type?: string; as_value?: number };
  armor_legs?: { name: string; as_type?: string; as_value?: number };
  armor_feet?: { name: string; as_type?: string; as_value?: number };
  armor_head_damage_tracks?: number;
  armor_back_damage_tracks?: number;
  armor_torso_damage_tracks?: number;
  armor_arms_damage_tracks?: number;
  armor_hands_damage_tracks?: number;
  armor_main_hand_damage_tracks?: number;
  armor_off_hand_damage_tracks?: number;
  armor_waist_damage_tracks?: number;
  armor_legs_damage_tracks?: number;
  armor_feet_damage_tracks?: number;
  belt_items: Array<{
    id: string;
    slot: number;
    item_name: string;
    d10_range: string;
  }>;
  skills: Array<{ skill: string; rank: number }>;
  equipment_backpack?: Array<{
    id: string;
    slot: number;
    name: string;
    item_category: string;
    damage_modifier: number;
    as_value: number;
    damage_tracks: number;
  }>;
  item_backpack?: Array<{
    id: string;
    slot: number;
    item_template_id: number;
    item_name: string;
    quantity: number;
    gold_value: number;
  }>;
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
  poison_count: number;
  disease_count: number;
}

interface GamePlayPageProps {
  adventurer: Adventurer;
  onAdventurerUpdate: () => void;
}

export const GamePlayPage: React.FC<GamePlayPageProps> = ({
  adventurer,
  onAdventurerUpdate,
}) => {
  const [lastD100Roll, setLastD100Roll] = useState<number | null>(null);

  const storagePrefix = `gameplay-${adventurer.id}`;

  // Persisted rolled items - survive page navigation
  const [rolledArmor, setRolledArmor] = useState<Armor | null>(() => {
    try {
      const stored = localStorage.getItem(`${storagePrefix}-rolledArmor`);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [armorError, setArmorError] = useState<string | null>(null);
  const [isFetchingArmor, setIsFetchingArmor] = useState(false);

  const [rolledWeapon, setRolledWeapon] = useState<Armor | null>(() => {
    try {
      const stored = localStorage.getItem(`${storagePrefix}-rolledWeapon`);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [weaponError, setWeaponError] = useState<string | null>(null);
  const [isFetchingWeapon, setIsFetchingWeapon] = useState(false);

  const [rolledEncounter, setRolledEncounter] =
    useState<EncounterResult | null>(() => {
      try {
        const stored = localStorage.getItem(`${storagePrefix}-rolledEncounter`);
        return stored ? JSON.parse(stored) : null;
      } catch {
        return null;
      }
    });
  const [encounterError, setEncounterError] = useState<string | null>(null);
  const [isFetchingEncounter, setIsFetchingEncounter] = useState(false);

  const [draggedItem, setDraggedItem] = useState<DragItem | null>(null);
  const storageKey = `actionLog-${adventurer.id}`;

  const [actionLog, setActionLog] = useState<ActionLogEntry[]>(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored) as ActionLogEntry[];
        return parsed.map((entry) => ({
          ...entry,
          timestamp: new Date(entry.timestamp),
        }));
      }
    } catch {
      // ignore parse errors
    }
    return [];
  });

  // Persist action log
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(actionLog));
    } catch {
      // ignore storage errors
    }
  }, [actionLog, storageKey]);

  // Persist rolled armor
  useEffect(() => {
    try {
      if (rolledArmor) {
        localStorage.setItem(
          `${storagePrefix}-rolledArmor`,
          JSON.stringify(rolledArmor),
        );
      } else {
        localStorage.removeItem(`${storagePrefix}-rolledArmor`);
      }
    } catch {
      // ignore storage errors
    }
  }, [rolledArmor, storagePrefix]);

  // Persist rolled weapon
  useEffect(() => {
    try {
      if (rolledWeapon) {
        localStorage.setItem(
          `${storagePrefix}-rolledWeapon`,
          JSON.stringify(rolledWeapon),
        );
      } else {
        localStorage.removeItem(`${storagePrefix}-rolledWeapon`);
      }
    } catch {
      // ignore storage errors
    }
  }, [rolledWeapon, storagePrefix]);

  // Persist rolled encounter
  useEffect(() => {
    try {
      if (rolledEncounter) {
        localStorage.setItem(
          `${storagePrefix}-rolledEncounter`,
          JSON.stringify(rolledEncounter),
        );
      } else {
        localStorage.removeItem(`${storagePrefix}-rolledEncounter`);
      }
    } catch {
      // ignore storage errors
    }
  }, [rolledEncounter, storagePrefix]);

  const addActionLogEntry = useCallback(
    (message: string, type: ActionLogEntry["type"] = "info") => {
      const entry: ActionLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        timestamp: new Date(),
        message,
        type,
      };
      setActionLog((prev) => [entry, ...prev].slice(0, 50));
    },
    [],
  );

  const handleClearLogs = useCallback(() => {
    setActionLog([]);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const handleRollComplete = useCallback(
    (result: number, dieType: DieType) => {
      if (dieType === "d100") {
        setLastD100Roll(result);
        setRolledArmor(null);
        setArmorError(null);
        setRolledWeapon(null);
        setWeaponError(null);
        setRolledEncounter(null);
        setEncounterError(null);
        addActionLogEntry(`Rolled d100: ${result}`, "roll");
      }
    },
    [addActionLogEntry],
  );

  const handleGetEncounter = useCallback(async () => {
    if (lastD100Roll === null) return;
    setIsFetchingEncounter(true);
    setEncounterError(null);
    setRolledEncounter(null);
    try {
      const encounter = await get<EncounterResult>(
        `/encounters/roll/${lastD100Roll}`,
      );
      setRolledEncounter(encounter);
      addActionLogEntry(
        `Encounter: ${encounter.monster_name} (roll ${lastD100Roll})`,
        "info",
      );
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg =
        apiErr.detail ?? apiErr.message ?? "Failed to fetch encounter";
      setEncounterError(msg);
      addActionLogEntry(msg, "error");
    } finally {
      setIsFetchingEncounter(false);
    }
  }, [lastD100Roll, addActionLogEntry]);

  const handleGetArmor = useCallback(async () => {
    if (lastD100Roll === null) return;
    setIsFetchingArmor(true);
    setArmorError(null);
    try {
      const armor = await get<Armor>(`/armor/roll/${lastD100Roll}`);

      // Calculate initial damage tracks: roll 1-6, halve, round up
      const randomRoll = Math.floor(Math.random() * 6) + 1;
      const damageTracks = Math.ceil(randomRoll / 2);

      const armorWithDamage = {
        ...armor,
        damage_tracks: damageTracks,
      };

      setRolledArmor(armorWithDamage);
      addActionLogEntry(
        `Found ${armor.name} (${armor.slot}) with ${damageTracks} damage tracks — drag to equip`,
        "info",
      );
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg = apiErr.detail ?? apiErr.message ?? "Failed to fetch armor";
      setArmorError(msg);
      setRolledArmor(null);
      addActionLogEntry(msg, "error");
    } finally {
      setIsFetchingArmor(false);
    }
  }, [lastD100Roll, addActionLogEntry]);

  const handleGetWeapon = useCallback(async () => {
    if (lastD100Roll === null) return;
    setIsFetchingWeapon(true);
    setWeaponError(null);
    try {
      const weapon = await get<Weapon>(`/weapons/roll/${lastD100Roll}`);

      // Calculate initial damage tracks: roll 1-6, halve, round up
      const randomRoll = Math.floor(Math.random() * 6) + 1;
      const damageTracks = Math.ceil(randomRoll / 2);

      const weaponWithDamage: Armor = {
        ...weapon,
        as_type: "weapon",
        slot: "Main Hand" as const,
        hands: weapon.one_handed ? "one" : "two",
        damage_tracks: damageTracks,
        as_value: 0,
      };

      setRolledWeapon(weaponWithDamage);
      addActionLogEntry(
        `Found ${weapon.name} (${weapon.one_handed ? "1H" : "2H"}) with ${damageTracks} damage tracks — drag to equip`,
        "info",
      );
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg = apiErr.detail ?? apiErr.message ?? "Failed to fetch weapon";
      setWeaponError(msg);
      setRolledWeapon(null);
      addActionLogEntry(msg, "error");
    } finally {
      setIsFetchingWeapon(false);
    }
  }, [lastD100Roll, addActionLogEntry]);

  const handleEquip = useCallback(
    (itemName: string, slotLabel: string, itemType?: string) => {
      const typeLabel = itemType === "weapon" ? "weapon" : "armor";
      addActionLogEntry(
        `Moved ${typeLabel}: '${itemName}' to the slot: '${slotLabel}'.`,
        "equip",
      );
      setRolledArmor(null);
      setRolledWeapon(null);
      onAdventurerUpdate();
    },
    [addActionLogEntry, onAdventurerUpdate],
  );

  const handleDragStart = useCallback((e: React.DragEvent, armor: Armor) => {
    const item: DragItem = {
      ...armor,
      itemType: armor.as_type === "weapon" ? "weapon" : "armor",
    };
    setDraggedItem(item);
    e.dataTransfer.setData("application/json", JSON.stringify(item));
    e.dataTransfer.effectAllowed = "move";
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedItem(null);
  }, []);

  const hasRecentRoll = lastD100Roll !== null;

  return (
    <div className="gameplay-page">
      <div className="gameplay-sidebar">
        <PartyPanel adventurer={adventurer} />

        <CollapsiblePanel title="Equipment">
          <QuickEquipment
            adventurer={adventurer}
            draggedItem={draggedItem}
            onEquip={handleEquip}
          />
        </CollapsiblePanel>

        <CollapsiblePanel title="Belt Slots">
          <QuickBeltSlots beltItems={adventurer.belt_items} />
        </CollapsiblePanel>

        <CollapsiblePanel title="Skills">
          <QuickSkills skills={adventurer.skills} />
        </CollapsiblePanel>

        <CollapsiblePanel title="Inventory">
          <QuickInventory adventurer={adventurer} />
        </CollapsiblePanel>

        <CollapsiblePanel title="Equipment Backpack">
          <QuickEquipmentBackpack
            adventurerId={adventurer.id}
            items={adventurer.equipment_backpack ?? []}
            onRefresh={onAdventurerUpdate}
            onEquip={handleEquip}
          />
        </CollapsiblePanel>

        <CollapsiblePanel title="Item Backpack">
          <QuickItemBackpack slots={adventurer.item_backpack ?? []} />
        </CollapsiblePanel>
      </div>

      <div className="gameplay-middle">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "0.5rem",
          }}
        >
          <h2 style={{ margin: 0 }}>Action Log</h2>
          <button
            className="game-button"
            onClick={handleClearLogs}
            disabled={actionLog.length === 0}
            title="Clear all action logs"
          >
            Clear Logs
          </button>
        </div>
        <div
          className="action-log-container"
          style={{
            maxHeight: "240px",
            overflowY: "auto",
            border: "1px solid var(--border-light)",
            borderRadius: "8px",
            padding: "0.75rem",
            background: "var(--surface)",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          {actionLog.length === 0 ? (
            <p
              style={{
                margin: 0,
                color: "var(--text-secondary)",
                fontSize: "0.9rem",
                fontStyle: "italic",
              }}
            >
              Results of actions will appear here.
            </p>
          ) : (
            actionLog.map((entry) => {
              const typeColors: Record<string, string> = {
                equip: "var(--dex-color)",
                roll: "var(--accent)",
                error: "var(--health)",
                info: "var(--text-secondary)",
              };
              return (
                <div
                  key={entry.id}
                  style={{
                    fontSize: "0.85rem",
                    padding: "0.4rem 0.6rem",
                    borderRadius: "6px",
                    background: "var(--surface-raised)",
                    borderLeft: `3px solid ${typeColors[entry.type] ?? "var(--border)"}`,
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                  }}
                >
                  <span style={{ color: "var(--text-h)", fontWeight: 600 }}>
                    {entry.message}
                  </span>
                  <span
                    style={{
                      fontSize: "0.7rem",
                      color: "var(--text-secondary)",
                      fontFamily: "var(--mono)",
                    }}
                  >
                    {entry.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Action buttons row */}
        <div
          style={{
            marginTop: "1.5rem",
            display: "flex",
            gap: "0.75rem",
            justifyContent: "center",
          }}
        >
          <button
            className="game-button primary"
            onClick={handleGetArmor}
            disabled={!hasRecentRoll || isFetchingArmor}
            title={
              hasRecentRoll
                ? `Get armor for d100 roll ${lastD100Roll}`
                : "Roll d100 first to enable"
            }
          >
            {isFetchingArmor ? "Fetching..." : "Get Armor"}
          </button>

          <button
            className="game-button primary"
            onClick={handleGetEncounter}
            disabled={!hasRecentRoll || isFetchingEncounter}
            title={
              hasRecentRoll
                ? `Look up encounter for d100 roll ${lastD100Roll}`
                : "Roll d100 first to enable"
            }
          >
            {isFetchingEncounter ? "Fetching..." : "Encounter"}
          </button>

          <button
            className="game-button primary"
            onClick={handleGetWeapon}
            disabled={!hasRecentRoll || isFetchingWeapon}
            title={
              hasRecentRoll
                ? `Get weapon for d100 roll ${lastD100Roll}`
                : "Roll d100 first to enable"
            }
          >
            {isFetchingWeapon ? "Fetching..." : "Get Weapon"}
          </button>
        </div>

        {/* Armor result card */}
        {armorError && (
          <div className="dice-error" style={{ marginTop: "0.75rem" }}>
            {armorError}
          </div>
        )}

        {rolledArmor && (
          <div
            className="armor-result-card"
            draggable
            onDragStart={(e) => handleDragStart(e, rolledArmor)}
            onDragEnd={handleDragEnd}
            style={{
              marginTop: "1rem",
              padding: "1rem",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              backgroundColor: "rgba(0,0,0,0.02)",
              textAlign: "left",
              cursor: "grab",
              transition: "box-shadow 0.2s ease, transform 0.2s ease",
            }}
            onMouseDown={(e) => {
              e.currentTarget.style.transform = "scale(0.98)";
              e.currentTarget.style.boxShadow = "var(--shadow-lg)";
            }}
            onMouseUp={(e) => {
              e.currentTarget.style.transform = "";
              e.currentTarget.style.boxShadow = "";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "";
              e.currentTarget.style.boxShadow = "";
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                marginBottom: "0.5rem",
              }}
            >
              <span
                style={{
                  fontSize: "0.7rem",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  background: "var(--accent-bg)",
                  color: "var(--accent)",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                Drag to equip
              </span>
            </div>
            <h3 style={{ margin: "0 0 0.5rem 0", color: "var(--accent)" }}>
              {rolledArmor.name}
            </h3>
            <p
              style={{
                margin: "0 0 0.75rem 0",
                fontSize: "0.9rem",
                color: "var(--text-secondary)",
              }}
            >
              {rolledArmor.description}
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.5rem",
                fontSize: "0.85rem",
              }}
            >
              <div>
                <strong>Slot:</strong> {rolledArmor.slot}
              </div>
              <div>
                <strong>Type:</strong> {rolledArmor.as_type}
              </div>
              <div>
                <strong>Value:</strong> {rolledArmor.as_value}
              </div>
              <div>
                <strong>Gold Cost:</strong> {rolledArmor.gold_cost}
              </div>
              <div>
                <strong>Fix Cost:</strong> {rolledArmor.fix_cost}
              </div>
            </div>

            {/* Damage Tracks Display */}
            {rolledArmor.damage_tracks !== undefined && (
              <div style={{ marginTop: "0.75rem" }}>
                <div
                  style={{
                    fontSize: "0.7rem",
                    color: "var(--text-secondary)",
                    marginBottom: "0.25rem",
                  }}
                >
                  DAMAGE TRACKS ({rolledArmor.damage_tracks}/3)
                </div>
                <StarRating
                  totalStars={6}
                  initialShaded={rolledArmor.damage_tracks}
                  compact
                  color="var(--health)"
                />
              </div>
            )}
          </div>
        )}

        {/* Weapon result card */}
        {weaponError && (
          <div className="dice-error" style={{ marginTop: "0.75rem" }}>
            {weaponError}
          </div>
        )}

        {rolledWeapon && (
          <div
            className="armor-result-card"
            draggable
            onDragStart={(e) => handleDragStart(e, rolledWeapon)}
            onDragEnd={handleDragEnd}
            style={{
              marginTop: "1rem",
              padding: "1rem",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              backgroundColor: "rgba(196, 30, 58, 0.03)",
              textAlign: "left",
              cursor: "grab",
              transition: "box-shadow 0.2s ease, transform 0.2s ease",
            }}
            onMouseDown={(e) => {
              e.currentTarget.style.transform = "scale(0.98)";
              e.currentTarget.style.boxShadow = "var(--shadow-lg)";
            }}
            onMouseUp={(e) => {
              e.currentTarget.style.transform = "";
              e.currentTarget.style.boxShadow = "";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "";
              e.currentTarget.style.boxShadow = "";
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                marginBottom: "0.5rem",
              }}
            >
              <span
                style={{
                  fontSize: "0.7rem",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  background: "var(--health-bg)",
                  color: "var(--health)",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                Drag to equip
              </span>
            </div>
            <h3 style={{ margin: "0 0 0.5rem 0", color: "var(--health)" }}>
              ⚔️ {rolledWeapon.name}
            </h3>
            <p
              style={{
                margin: "0 0 0.75rem 0",
                fontSize: "0.9rem",
                color: "var(--text-secondary)",
              }}
            >
              {rolledWeapon.description}
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.5rem",
                fontSize: "0.85rem",
              }}
            >
              <div>
                <strong>Slot:</strong> {rolledWeapon.slot}
              </div>
              <div>
                <strong>Type:</strong>{" "}
                {(rolledWeapon as Armor & Partial<Weapon>).combat_type ||
                  rolledWeapon.as_type}
              </div>
              <div>
                <strong>Hands:</strong>{" "}
                {rolledWeapon.hands === "two" ? "Two Handed" : "One Handed"}
              </div>
              <div>
                <strong>Damage:</strong> +{rolledWeapon.damage_modifier}
              </div>
              <div>
                <strong>Gold Cost:</strong> {rolledWeapon.gold_cost}
              </div>
              <div>
                <strong>Fix Cost:</strong> {rolledWeapon.fix_cost}
              </div>
            </div>

            {/* Damage Tracks Display */}
            {rolledWeapon.damage_tracks !== undefined && (
              <div style={{ marginTop: "0.75rem" }}>
                <div
                  style={{
                    fontSize: "0.7rem",
                    color: "var(--text-secondary)",
                    marginBottom: "0.25rem",
                  }}
                >
                  DAMAGE TRACKS ({rolledWeapon.damage_tracks}/3)
                </div>
                <StarRating
                  totalStars={6}
                  initialShaded={rolledWeapon.damage_tracks}
                  compact
                  color="var(--health)"
                />
              </div>
            )}
          </div>
        )}

        {/* Encounter result card */}
        {encounterError && (
          <div className="dice-error" style={{ marginTop: "0.75rem" }}>
            {encounterError}
          </div>
        )}

        {rolledEncounter && (
          <div
            style={{
              marginTop: "1rem",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              overflow: "hidden",
              fontSize: "0.85rem",
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: "0.75rem 1rem",
                background: "var(--health)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h3 style={{ margin: 0, color: "white", fontSize: "1rem" }}>
                ⚔️ {rolledEncounter.monster_name}
              </h3>
              <span
                style={{
                  fontSize: "0.7rem",
                  color: "rgba(255,255,255,0.85)",
                  fontFamily: "var(--mono)",
                  fontWeight: 600,
                }}
              >
                Roll {rolledEncounter.d100_min}–{rolledEncounter.d100_max}
              </span>
            </div>

            {/* Stats grid */}
            <div
              style={{
                padding: "0.75rem 1rem",
                background: "var(--surface)",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.4rem 1rem",
              }}
            >
              <div>
                <span
                  style={{ color: "var(--text-secondary)", fontWeight: 600 }}
                >
                  ATK
                </span>{" "}
                <span
                  style={{
                    color: "var(--str-color)",
                    fontWeight: 700,
                    fontFamily: "var(--mono)",
                  }}
                >
                  {rolledEncounter.attack_value}
                </span>
              </div>
              <div>
                <span
                  style={{ color: "var(--text-secondary)", fontWeight: 600 }}
                >
                  DEF
                </span>{" "}
                <span
                  style={{
                    color: "var(--dex-color)",
                    fontWeight: 700,
                    fontFamily: "var(--mono)",
                  }}
                >
                  {rolledEncounter.defense_value}
                </span>
              </div>
              <div>
                <span
                  style={{ color: "var(--text-secondary)", fontWeight: 600 }}
                >
                  DMG
                </span>{" "}
                <span
                  style={{
                    color: "var(--str-color)",
                    fontWeight: 700,
                    fontFamily: "var(--mono)",
                  }}
                >
                  {rolledEncounter.damage_value}
                </span>
              </div>
              <div>
                <span
                  style={{ color: "var(--text-secondary)", fontWeight: 600 }}
                >
                  HP
                </span>{" "}
                <span
                  style={{
                    color: "var(--health)",
                    fontWeight: 700,
                    fontFamily: "var(--mono)",
                  }}
                >
                  {rolledEncounter.health_points}
                </span>
              </div>
            </div>

            {/* Kill options */}
            {rolledEncounter.kill_options.length > 0 && (
              <div
                style={{
                  padding: "0.5rem 1rem",
                  background: "var(--surface-raised)",
                  borderTop: "1px solid var(--border-light)",
                }}
              >
                <span
                  style={{
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                    fontSize: "0.75rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  Kill Tables:{" "}
                </span>
                <span
                  style={{
                    fontFamily: "var(--mono)",
                    fontWeight: 700,
                    color: "var(--text-h)",
                  }}
                >
                  {rolledEncounter.kill_options
                    .map((k) =>
                      k.modifier !== 0
                        ? `${k.table}${k.modifier > 0 ? "+" : ""}${k.modifier}`
                        : k.table,
                    )
                    .join(" / ")}
                </span>
              </div>
            )}

            {/* Abilities */}
            {rolledEncounter.abilities &&
              rolledEncounter.abilities !== "None" && (
                <div
                  style={{
                    padding: "0.5rem 1rem",
                    background: "var(--surface)",
                    borderTop: "1px solid var(--border-light)",
                  }}
                >
                  <span
                    style={{
                      color: "var(--text-secondary)",
                      fontWeight: 600,
                      fontSize: "0.75rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    Abilities:{" "}
                  </span>
                  <span style={{ color: "var(--text-h)" }}>
                    {rolledEncounter.abilities}
                  </span>
                </div>
              )}
          </div>
        )}
      </div>

      <div className="gameplay-dice">
        <DiceRollerPanel
          adventurerId={adventurer.id}
          fate={adventurer.fate}
          onFateUpdated={onAdventurerUpdate}
          onRollComplete={handleRollComplete}
        />
      </div>
    </div>
  );
};
