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
import { get, post } from "../api/client";
import type { Armor } from "./EquipmentSection";
import type { DieType } from "./gameplay/DiceRollerPanel";
import type { DragItem } from "../types/drag-item";
import { CombatPanel } from "./gameplay/CombatPanel";
import { CombatEndModal } from "./gameplay/CombatEndModal";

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

interface KillOption {
  table: string;
  modifier: number;
}

interface Item {
  id: number;
  name: string;
  description: string;
  d100_min: number;
  d100_max: number;
  gold_value: number;
  modifier_number: number;
  modified_area: string;
  damage_tracks: number;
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

interface Quest {
  id: number;
  quest_name: string;
  quest_description: string;
  d100_min: number;
  d100_max: number;
  encounter_modifier: number;
  quest_details: Array<{
    quest_type: string;
    item_type?: string[];
    quantity?: number;
    success_gold: number;
    success_rep?: number;
    failure_gold?: string;
    failure_dex?: number;
    failure_str?: number;
    failure_int?: number;
    area_type?: string[];
    table?: string;
    min_roll?: number;
    failure_rep?: number;
    failure_skill?: number;
    treasure_table?: string[];
    encounter_marker?: string;
    item_rarity?: string;
    monster_roll_min?: number;
    monster_roll_max?: number;
    special_rules?: string[];
    objective_number?: number;
    objective_type?: string;
    roll_number?: number;
  }>;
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
    mighty_blow_enabled?: boolean;
    perfect_aim_enabled?: boolean;
    spell_caster_enabled?: boolean;
    strength_experience_tracks?: number;
    dexterity_experience_tracks?: number;
    intelligence_experience_tracks?: number;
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
  skills: Array<{ skill: string; rank: number; experience_tracks?: number }>;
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
  encounterModifier?: number;
  /** When set, the GamePlayPage will auto-start combat with this encounter (from dungeon) */
  pendingCombatFromDungeon?: {
    encounter: EncounterResult;
    roll: number;
  } | null;
  /** Called after the pending dungeon combat has been fully processed */
  onClearPendingCombatFromDungeon?: () => void;
}

export const GamePlayPage: React.FC<GamePlayPageProps> = ({
  adventurer,
  onAdventurerUpdate,
  encounterModifier = 0,
  pendingCombatFromDungeon,
  onClearPendingCombatFromDungeon,
}) => {
  const storagePrefix = `gameplay-${adventurer.id}`;

  const [lastD100Roll, setLastD100Roll] = useState<number | null>(() => {
    try {
      const stored = localStorage.getItem(`${storagePrefix}-lastD100Roll`);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  // Track effective result (raw roll + modifier) for lookups
  const [effectiveD100Roll, setEffectiveD100Roll] = useState<number | null>(
    () => lastD100Roll,
  );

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

  const [rolledItem, setRolledItem] = useState<Item | null>(() => {
    try {
      const stored = localStorage.getItem(`${storagePrefix}-rolledItem`);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [itemError, setItemError] = useState<string | null>(null);
  const [isFetchingItem, setIsFetchingItem] = useState(false);

  const [rolledQuest, setRolledQuest] = useState<Quest | null>(() => {
    try {
      const stored = localStorage.getItem(`${storagePrefix}-rolledQuest`);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [questError, setQuestError] = useState<string | null>(null);
  const [isFetchingQuest, setIsFetchingQuest] = useState(false);
  const [confirmQuestRemove, setConfirmQuestRemove] = useState(false);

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

  const [lastD10Roll, setLastD10Roll] = useState<number | null>(null);
  const [lastD6Roll, setLastD6Roll] = useState<number | null>(null);
  const [isCombatActive, setIsCombatActive] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(`${storagePrefix}-isCombatActive`);
      return stored ? JSON.parse(stored) : false;
    } catch {
      return false;
    }
  });
  const [activeCombatEncounter, setActiveCombatEncounter] =
    useState<EncounterResult | null>(() => {
      try {
        const stored = localStorage.getItem(
          `${storagePrefix}-activeCombatEncounter`,
        );
        return stored ? JSON.parse(stored) : null;
      } catch {
        return null;
      }
    });

  const [combatEndData, setCombatEndData] = useState<{
    outcome: "victory" | "defeat" | "escaped" | "monster_escaped";
    monsterName: string;
    killOptions: KillOption[];
  } | null>(null);
  // Persist combat state
  useEffect(() => {
    try {
      localStorage.setItem(
        `${storagePrefix}-isCombatActive`,
        JSON.stringify(isCombatActive),
      );
    } catch {
      // ignore storage errors
    }
  }, [isCombatActive, storagePrefix]);

  useEffect(() => {
    try {
      if (activeCombatEncounter) {
        localStorage.setItem(
          `${storagePrefix}-activeCombatEncounter`,
          JSON.stringify(activeCombatEncounter),
        );
      } else {
        localStorage.removeItem(`${storagePrefix}-activeCombatEncounter`);
      }
    } catch {
      // ignore storage errors
    }
  }, [activeCombatEncounter, storagePrefix]);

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

  // Persist rolled item
  useEffect(() => {
    try {
      if (rolledItem) {
        localStorage.setItem(
          `${storagePrefix}-rolledItem`,
          JSON.stringify(rolledItem),
        );
      } else {
        localStorage.removeItem(`${storagePrefix}-rolledItem`);
      }
    } catch {
      // ignore storage errors
    }
  }, [rolledItem, storagePrefix]);

  // Persist rolled quest
  useEffect(() => {
    try {
      if (rolledQuest) {
        localStorage.setItem(
          `${storagePrefix}-rolledQuest`,
          JSON.stringify(rolledQuest),
        );
      } else {
        localStorage.removeItem(`${storagePrefix}-rolledQuest`);
      }
    } catch {
      // ignore storage errors
    }
  }, [rolledQuest, storagePrefix]);

  // Persist lastD100Roll
  useEffect(() => {
    try {
      if (lastD100Roll !== null) {
        localStorage.setItem(
          `${storagePrefix}-lastD100Roll`,
          JSON.stringify(lastD100Roll),
        );
      } else {
        localStorage.removeItem(`${storagePrefix}-lastD100Roll`);
      }
    } catch {
      // ignore storage errors
    }
  }, [lastD100Roll, storagePrefix]);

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
    (result: number, dieType: DieType, isFateReRoll?: boolean) => {
      const suffix = isFateReRoll ? " (Fate re-roll)" : "";
      if (dieType === "d100") {
        setLastD100Roll(result);
        // Don't clear encounter/items during active combat
        if (!isCombatActive) {
          setRolledArmor(null);
          setArmorError(null);
          setRolledWeapon(null);
          setWeaponError(null);
          setRolledEncounter(null);
          setEncounterError(null);
          setRolledItem(null);
          setItemError(null);
        }
        addActionLogEntry(`Rolled d100: ${result}${suffix}`, "roll");
      } else if (dieType === "d10") {
        setLastD10Roll(result);
        addActionLogEntry(`Rolled d10: ${result}${suffix}`, "roll");
      } else if (dieType === "d6") {
        setLastD6Roll(result);
        addActionLogEntry(`Rolled d6: ${result}${suffix}`, "roll");
      }
    },
    [addActionLogEntry, isCombatActive],
  );

  const handleGetEncounter = useCallback(async () => {
    const rollToUse = effectiveD100Roll ?? lastD100Roll;
    if (rollToUse === null) return;
    setIsFetchingEncounter(true);
    setEncounterError(null);
    setRolledEncounter(null);

    // Apply active quest encounter modifier from GameHub (authoritative quest log)
    const adjustedRoll =
      encounterModifier !== 0
        ? Math.max(1, Math.min(100, rollToUse + encounterModifier))
        : rollToUse;

    try {
      const encounter = await get<EncounterResult>(
        `/encounters/roll/${adjustedRoll}`,
      );
      setRolledEncounter(encounter);
      const modifierMsg =
        encounterModifier !== 0
          ? ` (roll ${rollToUse}${encounterModifier > 0 ? "+" : ""}${encounterModifier} = ${adjustedRoll})`
          : ` (roll ${rollToUse})`;
      addActionLogEntry(
        `Encounter: ${encounter.monster_name}${modifierMsg}`,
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
  }, [effectiveD100Roll, lastD100Roll, encounterModifier, addActionLogEntry]);

  const handleGetArmor = useCallback(async () => {
    const rollToUse = effectiveD100Roll ?? lastD100Roll;
    if (rollToUse === null) return;
    setIsFetchingArmor(true);
    setArmorError(null);
    try {
      const armor = await get<Armor>(`/armor/roll/${rollToUse}`);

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
  }, [effectiveD100Roll, lastD100Roll, addActionLogEntry]);

  const handleGetWeapon = useCallback(async () => {
    const rollToUse = effectiveD100Roll ?? lastD100Roll;
    if (rollToUse === null) return;
    setIsFetchingWeapon(true);
    setWeaponError(null);
    try {
      const weapon = await get<Weapon>(`/weapons/roll/${rollToUse}`);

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
  }, [effectiveD100Roll, lastD100Roll, addActionLogEntry]);

  const handleGetItem = useCallback(async () => {
    const rollToUse = effectiveD100Roll ?? lastD100Roll;
    if (rollToUse === null) return;
    setIsFetchingItem(true);
    setItemError(null);
    try {
      const item = await get<Item>(`/items/roll/${rollToUse}`);
      setRolledItem(item);
      addActionLogEntry(`Found Item: ${item.name} (roll ${rollToUse})`, "info");
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg = apiErr.detail ?? apiErr.message ?? "Failed to fetch item";
      setItemError(msg);
      setRolledItem(null);
      addActionLogEntry(msg, "error");
    } finally {
      setIsFetchingItem(false);
    }
  }, [effectiveD100Roll, lastD100Roll, addActionLogEntry]);

  const handleGetQuest = useCallback(async () => {
    const rollToUse = effectiveD100Roll ?? lastD100Roll;
    if (rollToUse === null) return;
    setIsFetchingQuest(true);
    setQuestError(null);
    setRolledQuest(null);
    try {
      const quest = await get<Quest>(`/quests/roll/${rollToUse}`);
      setRolledQuest(quest);
      addActionLogEntry(
        `Quest: ${quest.quest_name} (roll ${rollToUse})`,
        "info",
      );
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg = apiErr.detail ?? apiErr.message ?? "Failed to fetch quest";
      setQuestError(msg);
      addActionLogEntry(msg, "error");
    } finally {
      setIsFetchingQuest(false);
    }
  }, [effectiveD100Roll, lastD100Roll, addActionLogEntry]);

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

  const handleCombatEnd = useCallback(
    (outcome: string, monsterName: string) => {
      const killOptions = activeCombatEncounter?.kill_options ?? [];
      // Hide the combat panel immediately; modal takes over
      setIsCombatActive(false);
      setActiveCombatEncounter(null);
      // Clear persisted combat state
      try {
        const keys = Object.keys(localStorage);
        const combatKeyPrefix = `combat-state-${adventurer.id}-`;
        keys.forEach((key) => {
          if (key.startsWith(combatKeyPrefix)) {
            localStorage.removeItem(key);
          }
        });
      } catch {
        // ignore storage errors
      }
      // Show the end-of-combat modal (action log entry written on dismiss)
      setCombatEndData({
        outcome: outcome as
          | "victory"
          | "defeat"
          | "escaped"
          | "monster_escaped",
        monsterName,
        killOptions: outcome === "victory" ? killOptions : [],
      });
    },
    [activeCombatEncounter, adventurer.id],
  );

  const handleModalDismiss = useCallback(
    (logMessages: string[]) => {
      logMessages.forEach((msg) => addActionLogEntry(msg, "info"));
      setCombatEndData(null);
      onAdventurerUpdate();
    },
    [addActionLogEntry, onAdventurerUpdate],
  );
  const hasRecentRoll = effectiveD100Roll !== null;

  // ── Handle pending combat from Dungeon Map ──────────────────────────────
  useEffect(() => {
    if (!pendingCombatFromDungeon) return;

    const { encounter, roll } = pendingCombatFromDungeon;

    // Set the d100 roll and start combat
    setLastD100Roll(roll);
    setActiveCombatEncounter(encounter);
    setIsCombatActive(true);
    addActionLogEntry(
      `⚔️ Combat started against ${encounter.monster_name} (from dungeon, roll ${roll})`,
      "info",
    );

    onAdventurerUpdate();
    onClearPendingCombatFromDungeon?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCombatFromDungeon]);

  const handleEffectiveResultChange = useCallback((effectiveResult: number) => {
    setEffectiveD100Roll(effectiveResult);
  }, []);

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
          <QuickBeltSlots
            adventurerId={adventurer.id}
            beltItems={adventurer.belt_items}
            onRefresh={onAdventurerUpdate}
          />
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
          <QuickItemBackpack
            adventurerId={adventurer.id}
            slots={adventurer.item_backpack ?? []}
            onRefresh={onAdventurerUpdate}
          />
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

        {/* Combat Panel — active when combat is running */}
        {isCombatActive && activeCombatEncounter && (
          <CombatPanel
            adventurer={adventurer}
            encounter={activeCombatEncounter}
            lastD100Roll={lastD100Roll}
            lastD10Roll={lastD10Roll}
            lastD6Roll={lastD6Roll}
            onCombatEnd={handleCombatEnd}
            onAdventurerUpdate={onAdventurerUpdate}
            addToActionLog={addActionLogEntry}
          />
        )}
      </div>

      <div className="gameplay-dice">
        <DiceRollerPanel
          adventurerId={adventurer.id}
          fate={adventurer.fate}
          onFateUpdated={onAdventurerUpdate}
          onRollComplete={handleRollComplete}
          onEffectiveResultChange={handleEffectiveResultChange}
        />

        {/* Action buttons row */}
        <div
          style={{
            marginTop: "1.5rem",
            display: "flex",
            gap: "0.75rem",
            flexWrap: "wrap",
            justifyContent: "flex-start",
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
            {isFetchingArmor ? "Fetching..." : "🛡️"}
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
            {isFetchingEncounter ? "Fetching..." : "👹"}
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
            {isFetchingWeapon ? "Fetching..." : "⚔️"}
          </button>

          <button
            className="game-button primary"
            onClick={handleGetItem}
            disabled={!hasRecentRoll || isFetchingItem}
            title={
              hasRecentRoll
                ? `Get item for d100 roll ${lastD100Roll}`
                : "Roll d100 first to enable"
            }
          >
            {isFetchingItem ? "Fetching..." : "🎒"}
          </button>

          <button
            className="game-button primary"
            onClick={handleGetQuest}
            disabled={!hasRecentRoll || isFetchingQuest}
            title={
              hasRecentRoll
                ? `Get quest for d100 roll ${lastD100Roll}`
                : "Roll d100 first to enable"
            }
          >
            {isFetchingQuest ? "Fetching..." : "📜"}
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

            {/* Begin Combat Button */}
            <div
              style={{
                padding: "0.75rem 1rem",
                background: "var(--surface-raised)",
                borderTop: "1px solid var(--border-light)",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <button
                className="game-button primary"
                style={{
                  width: "100%",
                  maxWidth: "250px",
                  fontWeight: 700,
                  fontSize: "0.95rem",
                }}
                onClick={async () => {
                  if (lastD100Roll === null) {
                    addActionLogEntry(
                      "No valid d100 roll available for combat",
                      "error",
                    );
                    return;
                  }
                  try {
                    await post(`/adventurers/${adventurer.id}/combat-track`, {
                      d100_roll: lastD100Roll,
                    });
                    setActiveCombatEncounter(rolledEncounter);
                    setIsCombatActive(true);
                    setRolledEncounter(null);
                    addActionLogEntry(
                      `⚔️ Combat started against ${rolledEncounter.monster_name}`,
                      "info",
                    );
                    onAdventurerUpdate();
                  } catch {
                    addActionLogEntry(
                      "Failed to initialize combat session",
                      "error",
                    );
                  }
                }}
              >
                ⚔️ Begin Combat
              </button>
            </div>
          </div>
        )}

        {/* Item result card */}
        {itemError && (
          <div className="dice-error" style={{ marginTop: "0.75rem" }}>
            {itemError}
          </div>
        )}

        {rolledItem && (
          <div
            draggable
            onDragStart={(e) => {
              const dragData = {
                id: rolledItem.id,
                name: rolledItem.name,
                gold_value: rolledItem.gold_value,
                itemType: "item" as const,
              };
              e.dataTransfer.setData(
                "application/json",
                JSON.stringify(dragData),
              );
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragEnd={() => setRolledItem(null)}
            style={{
              marginTop: "1rem",
              padding: "1rem",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              backgroundColor: "rgba(234, 179, 8, 0.05)",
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
                  background: "var(--int-bg)",
                  color: "var(--int-color)",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                Drag to Item Backpack
              </span>
            </div>
            <h3 style={{ margin: "0 0 0.5rem 0", color: "var(--int-color)" }}>
              ✨ {rolledItem.name}
            </h3>
            <p
              style={{
                margin: "0 0 0.75rem 0",
                fontSize: "0.9rem",
                color: "var(--text-secondary)",
              }}
            >
              {rolledItem.description}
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
                <strong>Gold Value:</strong> {rolledItem.gold_value}
              </div>
              <div>
                <strong>Modifier:</strong> +{rolledItem.modifier_number}
              </div>
              <div>
                <strong>Effect:</strong> {rolledItem.modified_area}
              </div>
            </div>

            {rolledItem.damage_tracks !== undefined &&
              rolledItem.damage_tracks > 0 && (
                <div style={{ marginTop: "0.75rem" }}>
                  <div
                    style={{
                      fontSize: "0.7rem",
                      color: "var(--text-secondary)",
                      marginBottom: "0.25rem",
                    }}
                  >
                    DAMAGE TRACKS ({rolledItem.damage_tracks}/3)
                  </div>
                  <StarRating
                    totalStars={6}
                    initialShaded={rolledItem.damage_tracks}
                    compact
                    color="var(--health)"
                  />
                </div>
              )}
          </div>
        )}

        {/* Quest result card */}
        {questError && (
          <div className="dice-error" style={{ marginTop: "0.75rem" }}>
            {questError}
          </div>
        )}

        {rolledQuest && (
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
                background: "var(--accent)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  flex: 1,
                  minWidth: 0,
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    color: "white",
                    fontSize: "1rem",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  📜 {rolledQuest.quest_name}
                </h3>
                {confirmQuestRemove ? (
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.3rem",
                      marginLeft: "0.5rem",
                      fontSize: "0.7rem",
                    }}
                  >
                    <span style={{ color: "rgba(255,255,255,0.85)" }}>
                      Remove?
                    </span>
                    <button
                      onClick={() => {
                        setRolledQuest(null);
                        setQuestError(null);
                        setConfirmQuestRemove(false);
                      }}
                      style={{
                        background: "rgba(255,255,255,0.2)",
                        border: "none",
                        color: "white",
                        borderRadius: "3px",
                        padding: "1px 6px",
                        cursor: "pointer",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        lineHeight: "1.4",
                      }}
                      title="Confirm remove quest"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => setConfirmQuestRemove(false)}
                      style={{
                        background: "rgba(255,255,255,0.15)",
                        border: "none",
                        color: "rgba(255,255,255,0.85)",
                        borderRadius: "3px",
                        padding: "1px 6px",
                        cursor: "pointer",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        lineHeight: "1.4",
                      }}
                      title="Cancel"
                    >
                      ✗
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmQuestRemove(true)}
                    style={{
                      background: "rgba(0,0,0,0.15)",
                      border: "none",
                      color: "rgba(255,255,255,0.75)",
                      cursor: "pointer",
                      borderRadius: "4px",
                      width: "22px",
                      height: "22px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      lineHeight: 1,
                      flexShrink: 0,
                      transition: "background 0.15s ease",
                    }}
                    title="Remove quest"
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "rgba(0,0,0,0.35)";
                      e.currentTarget.style.color = "white";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "rgba(0,0,0,0.15)";
                      e.currentTarget.style.color = "rgba(255,255,255,0.75)";
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
              <span
                style={{
                  fontSize: "0.7rem",
                  color: "rgba(255,255,255,0.85)",
                  fontFamily: "var(--mono)",
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                Roll {rolledQuest.d100_min}–{rolledQuest.d100_max}
              </span>
            </div>

            {/* Description */}
            <div
              style={{
                padding: "0.75rem 1rem",
                background: "var(--surface)",
                borderBottom: "1px solid var(--border-light)",
              }}
            >
              <p
                style={{
                  margin: 0,
                  color: "var(--text-secondary)",
                  fontSize: "0.85rem",
                }}
              >
                {rolledQuest.quest_description}
              </p>
            </div>

            {/* Details */}
            {rolledQuest.quest_details.length > 0 && (
              <div
                style={{
                  padding: "0.75rem 1rem",
                  background: "var(--surface-raised)",
                }}
              >
                <div
                  style={{
                    fontSize: "0.7rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    fontWeight: 700,
                    color: "var(--accent)",
                    marginBottom: "0.5rem",
                  }}
                >
                  Quest Details
                </div>
                {rolledQuest.quest_details.map((detail, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: "0.5rem",
                      marginBottom: "0.5rem",
                      border: "1px solid var(--border-light)",
                      borderRadius: "6px",
                      background: "var(--surface)",
                      fontSize: "0.8rem",
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        color: "var(--text-h)",
                        marginBottom: "0.25rem",
                      }}
                    >
                      {detail.quest_type}
                    </div>
                    <div style={{ color: "var(--text-secondary)" }}>
                      {detail.quantity && (
                        <span>Quantity: {detail.quantity}</span>
                      )}
                      {detail.success_gold > 0 && (
                        <span>
                          {" "}
                          — 🪙 {detail.success_gold} gold
                          {detail.success_rep
                            ? `, ⭐ +${detail.success_rep} rep`
                            : ""}
                        </span>
                      )}
                      {detail.table && <span> — Table: {detail.table}</span>}
                      {detail.min_roll && (
                        <span> — Min roll: {detail.min_roll}</span>
                      )}
                      {detail.area_type && (
                        <span> — Areas: {detail.area_type.join(", ")}</span>
                      )}
                      {detail.treasure_table && (
                        <span>
                          {" "}
                          — Treasure: {detail.treasure_table.join(", ")}
                        </span>
                      )}
                      {detail.encounter_marker && (
                        <span> — Marker: {detail.encounter_marker}</span>
                      )}
                      {detail.item_rarity && (
                        <span> — Rarity: {detail.item_rarity}</span>
                      )}
                      {detail.monster_roll_min !== undefined &&
                        detail.monster_roll_max !== undefined && (
                          <span>
                            {" "}
                            — Monster roll: {detail.monster_roll_min}–
                            {detail.monster_roll_max}
                          </span>
                        )}
                      {detail.special_rules &&
                        detail.special_rules.length > 0 && (
                          <div style={{ marginTop: "0.25rem" }}>
                            <span
                              style={{
                                fontWeight: 600,
                                color: "var(--health)",
                              }}
                            >
                              Special:{" "}
                            </span>
                            {detail.special_rules.join(", ")}
                          </div>
                        )}
                      {detail.failure_gold && (
                        <div
                          style={{
                            marginTop: "0.25rem",
                            color: "var(--health)",
                          }}
                        >
                          ❌ Failure: {detail.failure_gold}
                          {detail.failure_dex
                            ? `, -${detail.failure_dex} DEX`
                            : ""}
                          {detail.failure_str
                            ? `, -${detail.failure_str} STR`
                            : ""}
                          {detail.failure_int
                            ? `, -${detail.failure_int} INT`
                            : ""}
                          {detail.failure_rep
                            ? `, -${detail.failure_rep} rep`
                            : ""}
                          {detail.failure_skill
                            ? `, -${detail.failure_skill} skill`
                            : ""}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Encounter modifier */}
            {rolledQuest.encounter_modifier !== 0 && (
              <div
                style={{
                  padding: "0.5rem 1rem",
                  background: "var(--surface)",
                  borderTop: "1px solid var(--border-light)",
                  fontSize: "0.75rem",
                  color: "var(--text-secondary)",
                }}
              >
                Encounter Modifier:{" "}
                <span style={{ fontWeight: 700, color: "var(--str-color)" }}>
                  {rolledQuest.encounter_modifier > 0 ? "+" : ""}
                  {rolledQuest.encounter_modifier}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
      {combatEndData && (
        <CombatEndModal
          outcome={combatEndData.outcome}
          monsterName={combatEndData.monsterName}
          killOptions={combatEndData.killOptions}
          adventurerId={adventurer.id}
          currentEquipmentBackpack={adventurer.equipment_backpack ?? []}
          onDismiss={handleModalDismiss}
          onAdventurerUpdate={onAdventurerUpdate}
        />
      )}
    </div>
  );
};
