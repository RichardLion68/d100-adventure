import React, { useState, useCallback } from "react";
import ItemInfo from "./ItemInfo";
import StarRating from "./StarRating";
import { post } from "../api/client";

export type ArmorSlot =
  | "Head"
  | "Back"
  | "Torso"
  | "Arms"
  | "Hands"
  | "Main Hand"
  | "Off Hand"
  | "Waist"
  | "Legs"
  | "Feet";

export interface Armor {
  id: number;
  name: string;
  description: string;
  slot: ArmorSlot;
  as_type: string;
  as_value: number;
  damage_modifier?: number;
  damage_tracks?: number;
  gold_cost: number;
  fix_cost: number;
  hands?: "one" | "two";
  mods?: unknown;
  mods_text?: string;
}

interface DragItem {
  id: number;
  name?: string;
  slot?: ArmorSlot;
  as_type?: string;
  hands?: string;
  item_category?: string;
  armor_slot?: string;
  _backpackSlot?: string;
  _equippedSlot?: ArmorSlot;
  weapon_template_id?: number;
  armor_template_id?: number;
  damage_tracks?: number;
}

interface AdventurerEquipment {
  armor_head?: Armor;
  armor_back?: Armor;
  armor_torso?: Armor;
  armor_arms?: Armor;
  armor_hands?: Armor;
  armor_main_hand?: Armor;
  armor_off_hand?: Armor;
  armor_waist?: Armor;
  armor_legs?: Armor;
  armor_feet?: Armor;
}

interface SellConfirm {
  slot: ArmorSlot;
  itemName: string;
  baseGold: number;
  fixCost: number;
  damageTracks: number;
  effectiveGold: number;
}

interface EquipmentSectionProps {
  adventurer: AdventurerEquipment & {
    id: string | number;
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
  };
  damageTracksState?: Record<string, number>;
  onDamageTracksChange?: (slotName: string, value: number) => void;
  onSellItem?: (
    slot: ArmorSlot,
    itemName: string,
    goldValue: number,
  ) => Promise<void>;
}

const ARMOR_SLOTS: ArmorSlot[] = [
  "Head",
  "Back",
  "Torso",
  "Arms",
  "Hands",
  "Main Hand",
  "Off Hand",
  "Waist",
  "Legs",
  "Feet",
];

const DMG_MOD_VALUES = ["+3", "+2", "+1", "-", "-", "-", "-", "BC", "-1", "-1"];

const SLOT_ICONS: Record<ArmorSlot, string> = {
  Head: "⛑️",
  Back: "🎒",
  Torso: "👕",
  Arms: "💪",
  Hands: "🧤",
  "Main Hand": "⚔️",
  "Off Hand": "🛡️",
  Waist: "🎗️",
  Legs: "👖",
  Feet: "👢",
};

export const EquipmentSection: React.FC<EquipmentSectionProps> = ({
  adventurer,
  damageTracksState = {},
  onDamageTracksChange,
  onSellItem,
}) => {
  const [sellConfirm, setSellConfirm] = useState<SellConfirm | null>(null);
  const [isSelling, setIsSelling] = useState(false);
  const [draggingSlot, setDraggingSlot] = useState<ArmorSlot | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<ArmorSlot | null>(null);
  const [equipError, setEquipError] = useState<string | null>(null);

  const getArmorForSlot = (slot: ArmorSlot): Armor | undefined => {
    const fieldName =
      `armor_${slot.toLowerCase().replace(" ", "_")}` as keyof AdventurerEquipment;
    return adventurer[fieldName];
  };

  const getDamageTracksForSlot = (slot: ArmorSlot): number => {
    const fieldName = `armor_${slot.toLowerCase().replace(" ", "_")}_damage_tracks`;
    return damageTracksState[fieldName] ?? 0;
  };

  const validateDrop = useCallback(
    (item: DragItem, slotLabel: ArmorSlot): boolean => {
      const isBackpackItem = item.item_category !== undefined;

      if (isBackpackItem) {
        if (item.item_category === "weapon") {
          if (slotLabel !== "Main Hand" && slotLabel !== "Off Hand")
            return false;
          if (item.hands === "two") {
            if (slotLabel !== "Main Hand") return false;
            if (adventurer.armor_off_hand?.name) return false;
          }
          return true;
        }

        if (item.item_category === "shield") {
          return slotLabel === "Off Hand";
        }

        if (item.item_category === "armor") {
          if (item.armor_slot) {
            return item.armor_slot === slotLabel;
          }
          return true;
        }
      }

      if (item.slot !== slotLabel) return false;
      if (item.as_type === "shield" && slotLabel !== "Off Hand") return false;
      if (item.as_type === "weapon" && item.hands === "two") {
        if (slotLabel !== "Main Hand") return false;
        if (adventurer.armor_off_hand?.name) return false;
      }

      return true;
    },
    [adventurer],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, slotLabel: ArmorSlot) => {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "move";
      setDragOverSlot(slotLabel);
    },
    [],
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOverSlot(null);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent, slotLabel: ArmorSlot) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOverSlot(null);
      setEquipError(null);

      try {
        const data = e.dataTransfer.getData("application/json");
        const item = JSON.parse(data) as DragItem;

        if (!validateDrop(item, slotLabel)) {
          setEquipError(`Cannot equip ${item.name} to ${slotLabel}`);
          setTimeout(() => setEquipError(null), 3000);
          return;
        }

        const payload: Record<string, unknown> = {
          slot: slotLabel,
        };

        if (item.as_type === "weapon" || item.item_category === "weapon") {
          payload.weapon_id = item.weapon_template_id ?? item.id;
        } else {
          payload.armor_id = item.armor_template_id ?? item.id;
        }

        if (item.damage_tracks !== undefined) {
          payload.damage_tracks = item.damage_tracks;
        }

        if (item._backpackSlot) {
          payload.backpack_slot = item._backpackSlot;
        }
        const mods = (item as { mods?: unknown }).mods;
        if (mods) payload.mods = mods;

        const adventurerId = adventurer.id;
        await post(`/adventurers/${adventurerId}/equip`, payload);

        window.dispatchEvent(new CustomEvent("adventurer-refresh"));
      } catch (err: unknown) {
        const apiErr = err as { detail?: string; message?: string };
        setEquipError(
          apiErr.detail ?? apiErr.message ?? "Failed to equip item",
        );
        setTimeout(() => setEquipError(null), 3000);
      }
    },
    [adventurer, validateDrop],
  );

  return (
    <div
      className="equipment-section"
      style={{
        background: "var(--surface)",
        borderRadius: "12px",
        border: "1px solid var(--border-light)",
        padding: "20px",
        boxShadow: "var(--shadow)",
      }}
    >
      <h3
        style={{
          margin: "0 0 16px",
          fontSize: "0.85rem",
          textTransform: "uppercase",
          letterSpacing: "1.5px",
          color: "var(--accent)",
          fontWeight: 700,
          borderBottom: "1px solid var(--border-light)",
          paddingBottom: "10px",
        }}
      >
        Equipment & Armor
      </h3>

      {equipError && (
        <div
          style={{
            marginBottom: "10px",
            padding: "8px 12px",
            borderRadius: "6px",
            background: "rgba(196,30,58,0.1)",
            color: "var(--health)",
            fontSize: "0.8rem",
            fontWeight: 600,
          }}
        >
          {equipError}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: "12px",
        }}
      >
        {ARMOR_SLOTS.map((slot, index) => {
          const armor = getArmorForSlot(slot);
          const hasItem = !!armor;
          const isWeapon = armor?.as_type === "weapon";
          const isArmor = armor?.as_type === "armor";
          const isShield = armor?.as_type === "shield";
          const damageMod = DMG_MOD_VALUES[index];
          const isDragOver = dragOverSlot === slot;

          return (
            <div
              key={slot}
              draggable={hasItem}
              onDragStart={
                hasItem
                  ? (e) => {
                      setDraggingSlot(slot);
                      e.dataTransfer.setData(
                        "application/json",
                        JSON.stringify({ ...armor, _equippedSlot: slot }),
                      );
                      e.dataTransfer.effectAllowed = "move";
                    }
                  : undefined
              }
              onDragEnd={() => setDraggingSlot(null)}
              onDragOver={(e) => handleDragOver(e, slot)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, slot)}
              style={{
                background: isDragOver
                  ? "var(--surface-raised)"
                  : hasItem
                    ? "var(--surface-raised)"
                    : "transparent",
                border: `2px solid ${
                  isDragOver
                    ? "var(--accent)"
                    : hasItem
                      ? "var(--border)"
                      : "var(--border-light)"
                }`,
                borderRadius: "10px",
                padding: "14px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                borderStyle: hasItem || isDragOver ? "solid" : "dashed",
                transition: "all 0.2s ease",
                position: "relative",
                overflow: "hidden",
                cursor: hasItem ? "grab" : "default",
                opacity: draggingSlot === slot ? 0.5 : 1,
                boxShadow: isDragOver
                  ? "0 0 0 2px var(--accent, #7c6af7)"
                  : "none",
              }}
            >
              {/* Top accent for equipped items */}
              {hasItem && (
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    height: "3px",
                    background: isWeapon
                      ? "var(--str-color)"
                      : isArmor || isShield
                        ? "var(--dex-color)"
                        : "var(--accent)",
                  }}
                />
              )}

              {/* Slot header */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <span style={{ fontSize: "1.1rem" }}>{SLOT_ICONS[slot]}</span>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {slot}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: "4px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.65rem",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      background: "var(--surface-raised)",
                      color: "var(--text-secondary)",
                      fontWeight: 600,
                      fontFamily: "var(--mono)",
                    }}
                  >
                    d{index + 1}
                  </span>
                  <span
                    style={{
                      fontSize: "0.65rem",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      background: "var(--health-bg)",
                      color: "var(--health)",
                      fontWeight: 600,
                      fontFamily: "var(--mono)",
                    }}
                  >
                    {damageMod}
                  </span>
                </div>
              </div>

              {/* Item name */}
              {hasItem ? (
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: "0.95rem",
                    color: "var(--text-h)",
                    lineHeight: 1.3,
                  }}
                >
                  {armor.name}
                  <ItemInfo name={armor.name} />
                  {armor.mods_text && (
                    <div style={{ fontSize: "0.7rem", color: "var(--gold)", fontWeight: 700 }}>
                      {armor.mods_text}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  style={{
                    fontStyle: "italic",
                    color: "var(--text-secondary)",
                    fontSize: "0.85rem",
                    textAlign: "center",
                    padding: "8px 0",
                  }}
                >
                  Empty Slot
                </div>
              )}

              {/* Stats row */}
              {hasItem && (
                <div
                  style={{
                    display: "flex",
                    gap: "6px",
                    flexWrap: "wrap",
                  }}
                >
                  {isWeapon && (
                    <span
                      style={{
                        fontSize: "0.7rem",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "var(--str-bg)",
                        color: "var(--str-color)",
                        fontWeight: 700,
                      }}
                    >
                      DMG {armor.as_value}
                    </span>
                  )}
                  {(isArmor || isShield) && (
                    <span
                      style={{
                        fontSize: "0.7rem",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "var(--dex-bg)",
                        color: "var(--dex-color)",
                        fontWeight: 700,
                      }}
                    >
                      DEF {armor.as_value}
                    </span>
                  )}
                  {armor.gold_cost > 0 && (
                    <span
                      style={{
                        fontSize: "0.7rem",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "rgba(184, 134, 11, 0.1)",
                        color: "var(--gold)",
                        fontWeight: 700,
                      }}
                    >
                      🪙 {armor.gold_cost}
                    </span>
                  )}
                  {isArmor && (
                    <span
                      style={{
                        fontSize: "0.65rem",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "var(--surface-raised)",
                        color: "var(--text-secondary)",
                        fontWeight: 600,
                        textTransform: "uppercase",
                      }}
                    >
                      Armor
                    </span>
                  )}
                  {isShield && (
                    <span
                      style={{
                        fontSize: "0.65rem",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "var(--surface-raised)",
                        color: "var(--text-secondary)",
                        fontWeight: 600,
                        textTransform: "uppercase",
                      }}
                    >
                      Shield
                    </span>
                  )}
                </div>
              )}

              {/* Damage tracks */}
              {hasItem && (
                <div style={{ marginTop: "2px" }}>
                  <StarRating
                    totalStars={6}
                    initialShaded={getDamageTracksForSlot(slot)}
                    onChange={(value) => {
                      const fieldName = `armor_${slot.toLowerCase().replace(" ", "_")}_damage_tracks`;
                      onDamageTracksChange?.(fieldName, value);
                    }}
                    compact
                    color="var(--health)"
                  />
                </div>
              )}

              {/* Sell button */}
              {hasItem && onSellItem && (
                <button
                  onClick={() => {
                    const dt = getDamageTracksForSlot(slot);
                    const base = armor!.gold_cost;
                    const fix = armor!.fix_cost ?? 0;
                    const effective = Math.max(0, base - dt * fix);
                    setSellConfirm({
                      slot,
                      itemName: armor!.name,
                      baseGold: base,
                      fixCost: fix,
                      damageTracks: dt,
                      effectiveGold: effective,
                    });
                  }}
                  style={{
                    marginTop: "6px",
                    width: "100%",
                    padding: "4px 8px",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    border: "1px solid rgba(184, 134, 11, 0.4)",
                    borderRadius: "6px",
                    background: "rgba(184, 134, 11, 0.08)",
                    color: "var(--gold)",
                    cursor: "pointer",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background =
                      "rgba(184, 134, 11, 0.18)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background =
                      "rgba(184, 134, 11, 0.08)";
                  }}
                >
                  {(() => {
                    const dt = getDamageTracksForSlot(slot);
                    const effective = Math.max(
                      0,
                      armor!.gold_cost - dt * armor!.fix_cost,
                    );
                    return `🪙 Sell (${effective}g)`;
                  })()}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Sell confirm modal */}
      {sellConfirm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => !isSelling && setSellConfirm(null)}
        >
          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "14px",
              padding: "28px 32px",
              maxWidth: "360px",
              width: "90%",
              boxShadow: "var(--shadow-lg)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              style={{
                margin: "0 0 8px",
                fontSize: "1rem",
                color: "var(--text-h)",
              }}
            >
              Sell Item
            </h3>
            <p
              style={{
                margin: "0 0 12px",
                fontSize: "0.9rem",
                color: "var(--text-secondary)",
                lineHeight: 1.5,
              }}
            >
              Sell{" "}
              <strong style={{ color: "var(--text-h)" }}>
                {sellConfirm.itemName}
              </strong>{" "}
              from your {sellConfirm.slot} slot?
            </p>
            <div
              style={{
                marginBottom: "20px",
                padding: "10px 14px",
                borderRadius: "8px",
                background: "var(--surface-raised)",
                border: "1px solid var(--border-light)",
                fontSize: "0.82rem",
                lineHeight: 1.8,
                color: "var(--text-secondary)",
              }}
            >
              <div>
                Base value:{" "}
                <span style={{ color: "var(--gold)", fontWeight: 700 }}>
                  🪙 {sellConfirm.baseGold}g
                </span>
              </div>
              {sellConfirm.damageTracks > 0 && (
                <div>
                  Damage deduction:{" "}
                  <span style={{ color: "var(--health)", fontWeight: 700 }}>
                    −{sellConfirm.damageTracks} × {sellConfirm.fixCost}g = −
                    {sellConfirm.damageTracks * sellConfirm.fixCost}g
                  </span>
                </div>
              )}
              <div
                style={{
                  borderTop: "1px solid var(--border-light)",
                  marginTop: "4px",
                  paddingTop: "4px",
                }}
              >
                You receive:{" "}
                <strong style={{ color: "var(--gold)", fontSize: "1rem" }}>
                  🪙 {sellConfirm.effectiveGold}g
                </strong>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                gap: "10px",
                justifyContent: "flex-end",
              }}
            >
              <button
                disabled={isSelling}
                onClick={() => setSellConfirm(null)}
                style={{
                  padding: "8px 18px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                  background: "var(--surface-raised)",
                  color: "var(--text)",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontSize: "0.85rem",
                }}
              >
                Cancel
              </button>
              <button
                disabled={isSelling}
                onClick={async () => {
                  if (!onSellItem) return;
                  setIsSelling(true);
                  try {
                    await onSellItem(
                      sellConfirm.slot,
                      sellConfirm.itemName,
                      sellConfirm.effectiveGold,
                    );
                    setSellConfirm(null);
                  } finally {
                    setIsSelling(false);
                  }
                }}
                style={{
                  padding: "8px 18px",
                  borderRadius: "8px",
                  border: "none",
                  background: isSelling ? "var(--border)" : "var(--gold)",
                  color: "white",
                  fontWeight: 700,
                  cursor: isSelling ? "not-allowed" : "pointer",
                  fontSize: "0.85rem",
                }}
              >
                {isSelling ? "Selling..." : "Confirm Sell"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
