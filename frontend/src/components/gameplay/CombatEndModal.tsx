import React, { useState, useCallback, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { get, post, patch } from "../../api/client";
import { recordLoot } from "../dungeon/recordEncounter";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

import type { DeathKill } from "./deathKill";

interface KillOption {
  table: string;
  modifier: number;
}

interface PartsResult {
  id: number;
  part_name: string;
  part_description: string;
  gp_value: number;
  special_effect?: string;
}

interface ItemResult {
  id: number;
  name: string;
  description: string;
  gold_value: number;
  modifier_number: number;
  modified_area: string;
}

interface WeaponResult {
  id: number;
  name: string;
  description: string;
  one_handed: boolean;
  combat_type?: string;
  damage_modifier: number;
  gold_cost: number;
  fix_cost: number;
}

interface ArmorResult {
  id: number;
  name: string;
  description: string;
  slot: string;
  as_type: string;
  as_value: number;
  gold_cost: number;
  fix_cost: number;
}

interface TreasureResult {
  id: number;
  treasure_name: string;
  treasure_description: string;
  gp_value?: number;
  modifier?: number;
  apply_to?: string;
}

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

interface NeededResult {
  id: number;
  item_name: string;
  details: string;
  gold_value: number;
  details_effects: DetailsEffect[];
}

type KillTableResultData =
  | { kind: "parts"; data: PartsResult }
  | { kind: "item"; data: ItemResult }
  | { kind: "weapon"; data: WeaponResult }
  | { kind: "armor"; data: ArmorResult }
  | { kind: "treasure"; data: TreasureResult }
  | { kind: "needed"; data: NeededResult };

interface KillTableState {
  roll: number | null;
  adjustedRoll: number | null;
  result: KillTableResultData | null;
  isLoading: boolean;
  error: string | null;
  addedToInventory: boolean;
  isAdding: boolean;
  /** Earlier "roll again" parts results (e.g. Scarce), oldest first. `result` is the latest roll. */
  rollAgainChain: PartsResult[];
  /** Raw d100 values of the follow-up rolls. */
  extraRolls: number[];
}

export interface CombatEndModalProps {
  outcome: "victory" | "defeat" | "escaped" | "monster_escaped";
  monsterName: string;
  killOptions: KillOption[];
  /** Table K result of the killing blow: its bonus is added to the kill table roll. */
  deathKill?: DeathKill | null;
  adventurerId: string;
  currentEquipmentBackpack: Array<{ slot: number }>;
  onDismiss: (logMessages: string[]) => void;
  onAdventurerUpdate: () => void;
}

// Quest progress types (mirrors GameHub)
interface QuestDetail {
  quest_type: string;
  item_type?: string[];
  quantity?: number;
}

interface QuestLogEntry {
  id: number;
  quest_details: QuestDetail[];
  quest_progress: number[];
  status: "active" | "completed" | "failed";
}

// Map a loot category (from inventory add) to the item_type values used in quest_details
const LOOT_CATEGORY_ALIASES: Record<string, string[]> = {
  parts: ["parts", "part"],
  weapons: ["weapons", "weapon"],
  armor: ["armor"],
  item: ["item", "items"],
  needed: ["needed"],
  treasure_a: ["treasure_a"],
  treasure_b: ["treasure_b"],
  treasure_c: ["treasure_c"],
};

function questItemTypeMatches(
  itemTypes: string[],
  lootCategory: string,
): boolean {
  const aliases = LOOT_CATEGORY_ALIASES[lootCategory] ?? [lootCategory];
  return itemTypes.some((t) => aliases.includes(t.toLowerCase()));
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const TABLE_LABELS: Record<string, string> = {
  P1: "Parts I",
  P2: "Parts II",
  P3: "Parts III",
  P4: "Parts IV",
  P: "Parts I",
  I: "Items",
  W: "Weapons",
  A: "Armor",
  TA: "Treasure A",
  TB: "Treasure B",
  TC: "Treasure C",
  N: "Needed Items",
};

const TABLE_API: Record<string, string> = {
  P1: "/parts_1/roll",
  P2: "/parts_2/roll",
  P3: "/parts_3/roll",
  P4: "/parts_4/roll",
  P: "/parts_1/roll",
  I: "/items/roll",
  W: "/weapons/roll",
  A: "/armor/roll",
  TA: "/treasure_a/roll",
  TB: "/treasure_b/roll",
  TC: "/treasure_c/roll",
  N: "/needed/roll",
};

function tableKind(table: string): KillTableResultData["kind"] {
  if (table.startsWith("P")) return "parts";
  if (table === "I") return "item";
  if (table === "W") return "weapon";
  if (table === "A") return "armor";
  if (table === "N") return "needed";
  return "treasure";
}

function clampRoll(n: number) {
  return Math.max(1, Math.min(100, n));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseResponse(table: string, data: any): KillTableResultData {
  const kind = tableKind(table);
  if (kind === "parts") return { kind: "parts", data: data as PartsResult };
  if (kind === "item") return { kind: "item", data: data as ItemResult };
  if (kind === "weapon") return { kind: "weapon", data: data as WeaponResult };
  if (kind === "armor") return { kind: "armor", data: data as ArmorResult };
  if (kind === "needed") return { kind: "needed", data: data as NeededResult };
  return { kind: "treasure", data: data as TreasureResult };
}

const isRollAgain = (p: PartsResult) => p.special_effect === "roll_again";

/** Final name/value of a parts find after any roll-again prefixes ("Scarce Gemstone", +200gp). */
function composeParts(chain: PartsResult[], final: PartsResult) {
  return {
    name: [...chain.map((c) => c.part_name), final.part_name].join(" "),
    gp: [...chain, final].reduce((sum, p) => sum + (p.gp_value ?? 0), 0),
  };
}

function nextEquipmentSlot(existing: Array<{ slot: number }>): number | null {
  const used = new Set(existing.map((i) => i.slot));
  for (let i = 1; i <= 10; i++) {
    if (!used.has(i)) return i;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Result display sub-component
// ---------------------------------------------------------------------------

interface ResultCardProps {
  result: KillTableResultData;
  adventurerId: string;
  tableState: KillTableState;
  currentEquipmentBackpack: Array<{ slot: number }>;
  onAdded: (logMsg: string) => void;
  onSetAdding: (v: boolean) => void;
  onSetAddedToInventory: (v: boolean) => void;
  onError: (msg: string) => void;
  onQuestProgress: (lootCategory: string) => void;
  onRollAgain: () => void;
}

const ResultCard: React.FC<ResultCardProps> = ({
  result,
  adventurerId,
  tableState,
  currentEquipmentBackpack,
  onAdded,
  onSetAdding,
  onSetAddedToInventory,
  onError,
  onQuestProgress,
  onRollAgain,
}) => {
  // Add a regular item (items table) to Item Backpack
  const handleAddItem = useCallback(async () => {
    if (result.kind !== "item") return;
    onSetAdding(true);
    try {
      await post(`/adventurers/${adventurerId}/item-backpack`, {
        item_template_id: result.data.id,
        quantity: 1,
      });
      onAdded(`Added ${result.data.name} to Item Backpack`);
      onSetAddedToInventory(true);
      onQuestProgress("item");
    } catch (e: unknown) {
      const err = e as { detail?: string; message?: string };
      onError(err.detail ?? err.message ?? "Failed to add to Item Backpack");
    } finally {
      onSetAdding(false);
    }
  }, [
    result,
    adventurerId,
    onAdded,
    onSetAdding,
    onSetAddedToInventory,
    onError,
    onQuestProgress,
  ]);

  // Add a parts or non-consumable needed item to Item Backpack via custom endpoint
  const handleAddCustomItem = useCallback(
    async (name: string, goldValue: number, sourceTable: string) => {
      onSetAdding(true);
      try {
        await post(`/adventurers/${adventurerId}/item-backpack/custom`, {
          name,
          gold_value: goldValue,
          quantity: 1,
          source_table: sourceTable,
        });
        onAdded(`Added ${name} to Item Backpack`);
        onSetAddedToInventory(true);
        onQuestProgress(sourceTable);
      } catch (e: unknown) {
        const err = e as { detail?: string; message?: string };
        onError(err.detail ?? err.message ?? "Failed to add to Item Backpack");
      } finally {
        onSetAdding(false);
      }
    },
    [
      adventurerId,
      onAdded,
      onSetAdding,
      onSetAddedToInventory,
      onError,
      onQuestProgress,
    ],
  );

  // Increment picks / food / oil on the adventurer
  const handleAddConsumable = useCallback(
    async (type: "picks" | "food" | "oil", label: string) => {
      onSetAdding(true);
      try {
        await patch(`/adventurers/${adventurerId}/consumables`, { [type]: 1 });
        onAdded(`+1 ${label} added to inventory`);
        onSetAddedToInventory(true);
      } catch (e: unknown) {
        const err = e as { detail?: string; message?: string };
        onError(err.detail ?? err.message ?? `Failed to add ${label}`);
      } finally {
        onSetAdding(false);
      }
    },
    [adventurerId, onAdded, onSetAdding, onSetAddedToInventory, onError],
  );

  // Add weapon/armor to Equipment Backpack
  const handleAddEquipment = useCallback(async () => {
    if (result.kind !== "weapon" && result.kind !== "armor") return;
    const slot = nextEquipmentSlot(currentEquipmentBackpack);
    if (slot === null) {
      onError("Equipment Backpack is full (10 slots)");
      return;
    }
    // Roll 1d6 and take half (rounded up) for initial damage tracks
    const d6Roll = Math.floor(Math.random() * 6) + 1;
    const damageTracks = Math.ceil(d6Roll / 2);
    onSetAdding(true);
    try {
      const body =
        result.kind === "weapon"
          ? {
              slot,
              weapon_template_id: result.data.id,
              damage_tracks: damageTracks,
            }
          : {
              slot,
              armor_template_id: result.data.id,
              damage_tracks: damageTracks,
            };
      await post(`/adventurers/${adventurerId}/equipment-backpack`, body);
      const dtLabel =
        damageTracks === 1 ? "1 damage track" : `${damageTracks} damage tracks`;
      onAdded(
        `Added ${result.data.name} to Equipment Backpack (slot ${slot}, ${dtLabel})`,
      );
      onSetAddedToInventory(true);
      onQuestProgress(result.kind === "weapon" ? "weapons" : "armor");
    } catch (e: unknown) {
      const err = e as { detail?: string; message?: string };
      onError(
        err.detail ?? err.message ?? "Failed to add to Equipment Backpack",
      );
    } finally {
      onSetAdding(false);
    }
  }, [
    result,
    adventurerId,
    currentEquipmentBackpack,
    onAdded,
    onSetAdding,
    onSetAddedToInventory,
    onError,
    onQuestProgress,
  ]);

  const cardStyle: React.CSSProperties = {
    marginTop: "0.75rem",
    padding: "0.75rem",
    borderRadius: "8px",
    border: "1px solid var(--border)",
    background: "var(--surface-raised)",
  };

  const nameStyle: React.CSSProperties = {
    fontWeight: 700,
    fontSize: "0.95rem",
    color: "var(--accent)",
    marginBottom: "0.25rem",
  };

  const descStyle: React.CSSProperties = {
    fontSize: "0.8rem",
    color: "var(--text-secondary)",
    marginBottom: "0.5rem",
  };

  const metaStyle: React.CSSProperties = {
    fontSize: "0.8rem",
    color: "var(--text-h)",
    marginBottom: "0.5rem",
  };

  const addedBadge = (
    <div
      style={{ color: "var(--accent)", fontSize: "0.8rem", fontWeight: 600 }}
    >
      ✓ Added to Inventory
    </div>
  );

  if (result.kind === "parts") {
    const d = result.data;
    const chain = tableState.rollAgainChain;
    const needsReroll = isRollAgain(d);
    const composed = composeParts(chain, d);
    return (
      <div style={cardStyle}>
        {chain.length > 0 && (
          <div style={{ ...metaStyle, color: "var(--dex-color)" }}>
            Rolled again after:{" "}
            {chain
              .map((c, i) => `${c.part_name} (+${c.gp_value} gp, roll ${tableState.extraRolls[i - 1] ?? tableState.roll})`)
              .join(" → ")}
          </div>
        )}
        <div style={nameStyle}>{needsReroll ? d.part_name : composed.name}</div>
        <div style={descStyle}>{d.part_description}</div>
        {needsReroll ? (
          <>
            <div style={{ ...metaStyle, color: "var(--dex-color)" }}>
              Roll again to find out what you actually found. Value so far: +
              {composed.gp} gp
            </div>
            <button
              className="game-button primary"
              style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}
              onClick={onRollAgain}
              disabled={tableState.isLoading}
            >
              {tableState.isLoading ? "Rolling..." : "Roll Again (d100)"}
            </button>
          </>
        ) : (
          <>
            {d.special_effect && (
              <div style={{ ...metaStyle, color: "var(--dex-color)" }}>
                Special: {d.special_effect}
              </div>
            )}
            <div style={metaStyle}>Value: {composed.gp} gp</div>
            {tableState.addedToInventory ? (
              addedBadge
            ) : (
              <button
                className="game-button primary"
                style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}
                onClick={() =>
                  handleAddCustomItem(composed.name, composed.gp, "parts")
                }
                disabled={tableState.isAdding}
              >
                {tableState.isAdding ? "Adding..." : "Add to Item Backpack"}
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  if (result.kind === "needed") {
    const d = result.data;
    const fx = d.details_effects[0] ?? {};
    const isLockPick = fx.picks !== undefined;
    const isFood = fx.food !== undefined;
    const isOil = fx.oil !== undefined;
    const isConsumable = isLockPick || isFood || isOil;

    return (
      <div style={cardStyle}>
        <div style={nameStyle}>{d.item_name}</div>
        <div style={descStyle}>{d.details}</div>
        <div style={metaStyle}>Value: {d.gold_value} gp</div>
        {tableState.addedToInventory ? (
          addedBadge
        ) : isConsumable ? (
          <button
            className="game-button primary"
            style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}
            onClick={() =>
              isLockPick
                ? handleAddConsumable("picks", "Lock Pick")
                : isFood
                  ? handleAddConsumable("food", "Food")
                  : handleAddConsumable("oil", "Oil")
            }
            disabled={tableState.isAdding}
          >
            {tableState.isAdding
              ? "Adding..."
              : isLockPick
                ? "+1 Lock Pick"
                : isFood
                  ? "+1 Food"
                  : "+1 Oil"}
          </button>
        ) : (
          <button
            className="game-button primary"
            style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}
            onClick={() =>
              handleAddCustomItem(d.item_name, d.gold_value, "needed")
            }
            disabled={tableState.isAdding}
          >
            {tableState.isAdding ? "Adding..." : "Add to Item Backpack"}
          </button>
        )}
      </div>
    );
  }

  if (result.kind === "item") {
    const d = result.data;
    return (
      <div style={cardStyle}>
        <div style={nameStyle}>✨ {d.name}</div>
        <div style={descStyle}>{d.description}</div>
        <div style={metaStyle}>
          Value: {d.gold_value} gp
          {d.modifier_number !== 0 &&
            ` | Effect: +${d.modifier_number} ${d.modified_area}`}
        </div>
        {tableState.addedToInventory ? (
          addedBadge
        ) : (
          <button
            className="game-button primary"
            style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}
            onClick={handleAddItem}
            disabled={tableState.isAdding}
          >
            {tableState.isAdding ? "Adding..." : "Add to Item Backpack"}
          </button>
        )}
      </div>
    );
  }

  if (result.kind === "weapon") {
    const d = result.data;
    return (
      <div style={cardStyle}>
        <div style={{ ...nameStyle, color: "var(--health)" }}>⚔️ {d.name}</div>
        <div style={descStyle}>{d.description}</div>
        <div style={metaStyle}>
          {d.one_handed ? "One-handed" : "Two-handed"} | DMG +
          {d.damage_modifier} | {d.gold_cost} gp
        </div>
        {tableState.addedToInventory ? (
          addedBadge
        ) : (
          <button
            className="game-button primary"
            style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}
            onClick={handleAddEquipment}
            disabled={tableState.isAdding}
          >
            {tableState.isAdding ? "Adding..." : "Add to Equipment Backpack"}
          </button>
        )}
      </div>
    );
  }

  if (result.kind === "armor") {
    const d = result.data;
    return (
      <div style={cardStyle}>
        <div style={{ ...nameStyle, color: "var(--dex-color)" }}>
          🛡️ {d.name}
        </div>
        <div style={descStyle}>{d.description}</div>
        <div style={metaStyle}>
          Slot: {d.slot} | DEF {d.as_value} | {d.gold_cost} gp
        </div>
        {tableState.addedToInventory ? (
          addedBadge
        ) : (
          <button
            className="game-button primary"
            style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}
            onClick={handleAddEquipment}
            disabled={tableState.isAdding}
          >
            {tableState.isAdding ? "Adding..." : "Add to Equipment Backpack"}
          </button>
        )}
      </div>
    );
  }

  // treasure
  const d = result.data;
  return (
    <div style={cardStyle}>
      <div style={{ ...nameStyle, color: "var(--int-color)" }}>
        💎 {d.treasure_name}
      </div>
      <div style={descStyle}>{d.treasure_description}</div>
      {d.gp_value !== undefined && (
        <div style={metaStyle}>Value: {d.gp_value} gp</div>
      )}
      {d.modifier !== undefined && d.apply_to && (
        <div style={{ ...metaStyle, color: "var(--accent)" }}>
          Effect: {d.modifier > 0 ? "+" : ""}
          {d.modifier} to {d.apply_to}
        </div>
      )}
      <div
        style={{
          fontSize: "0.75rem",
          color: "var(--text-secondary)",
          fontStyle: "italic",
        }}
      >
        Record this on your Adventure Sheet.
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Kill table row
// ---------------------------------------------------------------------------

interface KillTableRowProps {
  killOption: KillOption;
  index: number;
  tableState: KillTableState;
  adventurerId: string;
  currentEquipmentBackpack: Array<{ slot: number }>;
  onRoll: (index: number, roll: number, adjusted: number) => void;
  onResult: (index: number, result: KillTableResultData) => void;
  onRollAgainResult: (index: number, raw: number, next: KillTableResultData) => void;
  onError: (index: number, msg: string) => void;
  onSetLoading: (index: number, v: boolean) => void;
  onAdded: (index: number, msg: string) => void;
  onSetAdding: (index: number, v: boolean) => void;
  onSetAddedToInventory: (index: number, v: boolean) => void;
  onQuestProgress: (lootCategory: string) => void;
  /** Another table was already chosen: only one of the listed tables may be rolled. */
  locked?: boolean;
  /** Death Kill bonus (Table K) added to this table's first roll. */
  deathKillBonus?: number;
}

const KillTableRow: React.FC<KillTableRowProps> = ({
  killOption,
  index,
  tableState,
  adventurerId,
  currentEquipmentBackpack,
  onRoll,
  onResult,
  onRollAgainResult,
  onError,
  onSetLoading,
  onAdded,
  onSetAdding,
  onSetAddedToInventory,
  onQuestProgress,
  locked = false,
  deathKillBonus = 0,
}) => {
  const label = TABLE_LABELS[killOption.table] ?? killOption.table;
  const totalMod = killOption.modifier + deathKillBonus;
  const modStr = totalMod !== 0 ? ` (${totalMod > 0 ? "+" : ""}${totalMod})` : "";

  const handleRollClick = useCallback(async () => {
    const rawRoll = Math.floor(Math.random() * 100) + 1;
    const adjusted = clampRoll(rawRoll + killOption.modifier + deathKillBonus);
    onRoll(index, rawRoll, adjusted);

    const apiPath = TABLE_API[killOption.table];
    if (!apiPath) {
      onError(index, `Unknown table: ${killOption.table}`);
      return;
    }

    onSetLoading(index, true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await get<any>(`${apiPath}/${adjusted}`);
      const parsed = parseResponse(killOption.table, data);
      onResult(index, parsed);
    } catch (e: unknown) {
      const err = e as { detail?: string; message?: string };
      onError(index, err.detail ?? err.message ?? "Failed to fetch result");
    } finally {
      onSetLoading(index, false);
    }
  }, [killOption, index, deathKillBonus, onRoll, onResult, onError, onSetLoading]);

  // "Roll again" results (Uncommon/Scarce/Rare parts): roll the same table again
  // before anything is added, so the final item is the one actually found.
  const handleRollAgainClick = useCallback(async () => {
    const apiPath = TABLE_API[killOption.table];
    if (!apiPath) return;
    const rawRoll = Math.floor(Math.random() * 100) + 1;
    const adjusted = clampRoll(rawRoll + killOption.modifier);
    onSetLoading(index, true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await get<any>(`${apiPath}/${adjusted}`);
      onRollAgainResult(index, rawRoll, parseResponse(killOption.table, data));
    } catch (e: unknown) {
      const err = e as { detail?: string; message?: string };
      onError(index, err.detail ?? err.message ?? "Failed to fetch result");
    } finally {
      onSetLoading(index, false);
    }
  }, [killOption, index, onRollAgainResult, onError, onSetLoading]);

  return (
    <div
      style={{
        padding: "0.75rem",
        border: "1px solid var(--border-light)",
        borderRadius: "8px",
        background: "var(--surface)",
        marginBottom: "0.75rem",
        opacity: locked ? 0.45 : 1,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: tableState.roll !== null ? "0.5rem" : 0,
        }}
      >
        <span
          style={{
            fontWeight: 700,
            color: "var(--text-h)",
            fontSize: "0.9rem",
          }}
        >
          {label}
          {modStr}
        </span>
        {tableState.roll === null ? (
          locked ? (
            <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
              Not chosen
            </span>
          ) : (
            <button
              className="game-button primary"
              style={{ fontSize: "0.8rem" }}
              onClick={handleRollClick}
              disabled={tableState.isLoading}
            >
              {tableState.isLoading ? "Rolling..." : "Roll d100"}
            </button>
          )
        ) : (
          <span
            style={{
              fontFamily: "var(--mono)",
              fontSize: "0.85rem",
              color: "var(--accent)",
              fontWeight: 700,
            }}
          >
            Roll: {tableState.roll}
            {totalMod !== 0 && ` → ${tableState.adjustedRoll}`}
          </span>
        )}
      </div>

      {tableState.isLoading && (
        <div
          style={{
            fontSize: "0.8rem",
            color: "var(--text-secondary)",
            fontStyle: "italic",
          }}
        >
          Looking up result...
        </div>
      )}

      {tableState.error && (
        <div
          style={{
            fontSize: "0.8rem",
            color: "var(--health)",
            marginTop: "0.25rem",
          }}
        >
          {tableState.error}
        </div>
      )}

      {tableState.result && (
        <ResultCard
          result={tableState.result}
          adventurerId={adventurerId}
          tableState={tableState}
          currentEquipmentBackpack={currentEquipmentBackpack}
          onAdded={(msg) => onAdded(index, msg)}
          onSetAdding={(v) => onSetAdding(index, v)}
          onSetAddedToInventory={(v) => onSetAddedToInventory(index, v)}
          onError={(msg) => onError(index, msg)}
          onQuestProgress={onQuestProgress}
          onRollAgain={handleRollAgainClick}
        />
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main modal
// ---------------------------------------------------------------------------

export const CombatEndModal: React.FC<CombatEndModalProps> = ({
  outcome,
  monsterName,
  killOptions,
  deathKill,
  adventurerId,
  currentEquipmentBackpack,
  onDismiss,
  onAdventurerUpdate,
}) => {
  const queryClient = useQueryClient();

  const [tableStates, setTableStates] = useState<KillTableState[]>(() =>
    killOptions.map(() => ({
      roll: null,
      adjustedRoll: null,
      result: null,
      isLoading: false,
      error: null,
      addedToInventory: false,
      isAdding: false,
      rollAgainChain: [],
      extraRolls: [],
    })),
  );

  // Messages collected from add-to-inventory actions, included in dismiss log
  const [inventoryMessages, setInventoryMessages] = useState<string[]>([]);

  // Active quest log — fetched once on mount so we can auto-update progress
  const [activeQuestLog, setActiveQuestLog] = useState<QuestLogEntry[]>([]);
  useEffect(() => {
    get<QuestLogEntry[]>(`/adventurers/${adventurerId}/quest-log`)
      .then((entries) =>
        setActiveQuestLog(entries.filter((e) => e.status === "active")),
      )
      .catch(() => {
        /* non-critical */
      });
  }, [adventurerId]);

  const updateTableState = useCallback(
    (index: number, patch: Partial<KillTableState>) => {
      setTableStates((prev) => {
        const next = [...prev];
        next[index] = { ...next[index], ...patch };
        return next;
      });
    },
    [],
  );

  const handleRoll = useCallback(
    (index: number, roll: number, adjusted: number) => {
      updateTableState(index, {
        roll,
        adjustedRoll: adjusted,
        error: null,
        result: null,
        rollAgainChain: [],
        extraRolls: [],
      });
    },
    [updateTableState],
  );

  const handleResult = useCallback(
    (index: number, result: KillTableResultData) => {
      updateTableState(index, { result });
    },
    [updateTableState],
  );

  const handleRollAgainResult = useCallback(
    (index: number, raw: number, next: KillTableResultData) => {
      setTableStates((prev) => {
        const cur = prev[index];
        if (cur.result?.kind !== "parts") return prev;
        const copy = [...prev];
        copy[index] = {
          ...cur,
          rollAgainChain: [...cur.rollAgainChain, cur.result.data],
          extraRolls: [...cur.extraRolls, raw],
          result: next,
          error: null,
        };
        return copy;
      });
    },
    [],
  );

  const handleError = useCallback(
    (index: number, msg: string) => {
      updateTableState(index, { error: msg });
    },
    [updateTableState],
  );

  const handleSetLoading = useCallback(
    (index: number, v: boolean) => {
      updateTableState(index, { isLoading: v });
    },
    [updateTableState],
  );

  const handleAdded = useCallback(
    (index: number, msg: string) => {
      setInventoryMessages((prev) => [...prev, msg]);
      updateTableState(index, { addedToInventory: true });
      onAdventurerUpdate();
    },
    [updateTableState, onAdventurerUpdate],
  );

  const handleSetAdding = useCallback(
    (index: number, v: boolean) => {
      updateTableState(index, { isAdding: v });
    },
    [updateTableState],
  );

  const handleSetAddedToInventory = useCallback(
    (index: number, v: boolean) => {
      updateTableState(index, { addedToInventory: v });
    },
    [updateTableState],
  );

  // Auto-update quest progress when loot is added to inventory
  const handleQuestProgress = useCallback(
    async (lootCategory: string) => {
      for (const entry of activeQuestLog) {
        const newProgress = [...(entry.quest_progress ?? [])];
        let changed = false;
        entry.quest_details.forEach((detail, i) => {
          if (detail.quest_type === "loot" || detail.quest_type === "collect") {
            const needed = detail.quantity ?? 1;
            const current = newProgress[i] ?? 0;
            if (
              current < needed &&
              questItemTypeMatches(detail.item_type ?? [], lootCategory)
            ) {
              newProgress[i] = current + 1;
              changed = true;
            }
          }
        });
        if (changed) {
          try {
            const updated = await patch<QuestLogEntry>(
              `/adventurers/${adventurerId}/quest-log/${entry.id}/progress`,
              { progress: newProgress },
            );
            // Keep local cache in sync for subsequent loots in the same modal session
            setActiveQuestLog((prev) =>
              prev.map((e) => (e.id === entry.id ? updated : e)),
            );
            // Refresh the GameHub indicator immediately
            queryClient.invalidateQueries({
              queryKey: ["adventurer-quest-log", adventurerId],
            });
          } catch {
            // Non-critical — indicator will sync on next natural refetch
          }
        }
      }
    },
    [activeQuestLog, adventurerId, queryClient],
  );

  const handleDismiss = useCallback(() => {
    const outcomeMessages: Record<string, string> = {
      victory: `🎉 Victory! Defeated ${monsterName}.`,
      defeat: `☠️ Defeated by ${monsterName}.`,
      escaped: `🏃 Escaped from ${monsterName}.`,
      monster_escaped: `🏃 ${monsterName} escaped.`,
    };

    const msgs = [
      outcomeMessages[outcome] ?? `Combat ended vs ${monsterName}.`,
    ];
    const lootEntries: string[] = [];
    if (outcome === "victory" && deathKill) {
      msgs.push(
        `☠️ Death Kill (${deathKill.location}, ${deathKill.excess} excess damage, +${deathKill.bonus} to the loot table): ${deathKill.description}`,
      );
    }

    // Log any kill table results
    tableStates.forEach((ts, i) => {
      const label = TABLE_LABELS[killOptions[i].table] ?? killOptions[i].table;
      if (ts.roll !== null && ts.result) {
        let resultName = "Unknown";
        const r = ts.result;
        if (r.kind === "parts")
          resultName = composeParts(ts.rollAgainChain, r.data).name;
        else if (r.kind === "item") resultName = r.data.name;
        else if (r.kind === "weapon") resultName = r.data.name;
        else if (r.kind === "armor") resultName = r.data.name;
        else if (r.kind === "treasure") resultName = r.data.treasure_name;
        msgs.push(
          `Kill loot (${label}, roll ${[ts.adjustedRoll, ...ts.extraRolls].join(" → ")}): ${resultName}`,
        );
        // Tile Search Results entry, in the same style as Dungeon-page rolls (P2-58 Ear, W58 Sword)
        const code = killOptions[i].table;
        lootEntries.push(
          `${code.startsWith("P") ? `${code === "P" ? "P1" : code}-` : code}${ts.adjustedRoll} ${resultName}`,
        );
      }
    });

    msgs.push(...inventoryMessages);
    // Record the loot on the tile where the fight happened
    recordLoot(adventurerId, monsterName, lootEntries)
      .then((updated) => {
        if (updated) queryClient.invalidateQueries({ queryKey: ["dungeon-map"] });
      })
      .catch(() => {});
    onDismiss(msgs);
  }, [
    outcome,
    monsterName,
    tableStates,
    killOptions,
    deathKill,
    inventoryMessages,
    adventurerId,
    queryClient,
    onDismiss,
  ]);

  const outcomeConfig = {
    victory: {
      icon: "🎉",
      label: "Victory!",
      color: "var(--accent)",
      bg: "rgba(var(--accent-rgb, 250,189,0), 0.12)",
    },
    defeat: {
      icon: "☠️",
      label: "Defeated",
      color: "var(--health)",
      bg: "rgba(196,30,58,0.1)",
    },
    escaped: {
      icon: "🏃",
      label: "You Escaped!",
      color: "var(--dex-color)",
      bg: "rgba(var(--dex-rgb, 0,150,255), 0.08)",
    },
    monster_escaped: {
      icon: "🏃",
      label: "Monster Escaped",
      color: "var(--text-secondary)",
      bg: "var(--surface-raised)",
    },
  };

  const cfg = outcomeConfig[outcome] ?? outcomeConfig.monster_escaped;
  const showKillTables = outcome === "victory" && killOptions.length > 0;
  // The kill table options are alternatives: once one is rolled, the others are closed.
  const chosenKillIndex = tableStates.findIndex((ts) => ts.roll !== null || ts.isLoading);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.65)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1200,
        padding: "1rem",
      }}
      onClick={handleDismiss}
    >
      <div
        style={{
          background: "var(--background)",
          border: `2px solid ${cfg.color}`,
          borderRadius: "12px",
          width: "100%",
          maxWidth: "520px",
          maxHeight: "85vh",
          overflowY: "auto",
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: "1.25rem 1.5rem",
            background: cfg.bg,
            borderBottom: `1px solid ${cfg.color}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "1.5rem",
                fontWeight: 800,
                color: cfg.color,
                lineHeight: 1.2,
              }}
            >
              {cfg.icon} {cfg.label}
            </div>
            <div
              style={{
                fontSize: "0.9rem",
                color: "var(--text-secondary)",
                marginTop: "0.25rem",
              }}
            >
              {outcome === "victory" && `${monsterName} has been slain.`}
              {outcome === "defeat" && `${monsterName} has defeated you.`}
              {outcome === "escaped" && `You fled from ${monsterName}.`}
              {outcome === "monster_escaped" &&
                `${monsterName} fled the battle.`}
            </div>
          </div>
          <button
            onClick={handleDismiss}
            style={{
              background: "transparent",
              border: `1px solid ${cfg.color}`,
              color: cfg.color,
              borderRadius: "6px",
              padding: "4px 12px",
              cursor: "pointer",
              fontSize: "0.8rem",
              fontWeight: 700,
              flexShrink: 0,
              marginLeft: "1rem",
            }}
          >
            Dismiss
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: "1.25rem 1.5rem" }}>
          {outcome === "victory" && deathKill && (
            <div
              style={{
                marginBottom: "1rem",
                padding: "0.75rem 1rem",
                borderRadius: "8px",
                border: "1px solid var(--health)",
                background: "rgba(196,30,58,0.08)",
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: "0.25rem" }}>
                ☠️ Death Kill! — {deathKill.location} ({deathKill.excess} excess
                damage) · +{deathKill.bonus} to the loot table roll
              </div>
              <div style={{ fontStyle: "italic", fontSize: "0.9rem" }}>
                {deathKill.description}
              </div>
            </div>
          )}

          {/* Kill tables section — victory only */}
          {showKillTables && (
            <div>
              <div
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.6px",
                  color: "var(--text-secondary)",
                  marginBottom: "0.75rem",
                }}
              >
                {killOptions.length > 1
                  ? "Kill Table Loot — choose ONE table and roll d100"
                  : "Kill Table Loot — Roll d100"}
              </div>
              {killOptions.map((ko, i) => (
                <KillTableRow
                  key={i}
                  deathKillBonus={deathKill?.bonus ?? 0}
                  locked={
                    killOptions.length > 1 &&
                    chosenKillIndex !== -1 &&
                    chosenKillIndex !== i
                  }
                  killOption={ko}
                  index={i}
                  tableState={tableStates[i]}
                  adventurerId={adventurerId}
                  currentEquipmentBackpack={currentEquipmentBackpack}
                  onRoll={handleRoll}
                  onResult={handleResult}
                  onRollAgainResult={handleRollAgainResult}
                  onError={handleError}
                  onSetLoading={handleSetLoading}
                  onAdded={handleAdded}
                  onSetAdding={handleSetAdding}
                  onSetAddedToInventory={handleSetAddedToInventory}
                  onQuestProgress={handleQuestProgress}
                />
              ))}
            </div>
          )}

          {/* Non-victory / no kill options */}
          {!showKillTables && (
            <div
              style={{
                textAlign: "center",
                padding: "1rem 0",
                color: "var(--text-secondary)",
                fontSize: "0.9rem",
              }}
            >
              {outcome === "defeat" &&
                "Your adventurer has fallen. Rest, recover, and return stronger."}
              {outcome === "escaped" &&
                "You lived to fight another day. The monster returns to its territory."}
              {outcome === "monster_escaped" &&
                "The creature fled before it could be slain. No loot this time."}
              {outcome === "victory" &&
                killOptions.length === 0 &&
                "The enemy carried nothing of value."}
            </div>
          )}

          {/* Dismiss instruction */}
          <div
            style={{
              marginTop: "1rem",
              paddingTop: "1rem",
              borderTop: "1px solid var(--border-light)",
              fontSize: "0.75rem",
              color: "var(--text-secondary)",
              textAlign: "center",
            }}
          >
            Dismiss to record results in the Action Log.
          </div>
        </div>
      </div>
    </div>
  );
};
