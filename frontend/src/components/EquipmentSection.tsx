import React from "react";
import StarRating from "./StarRating";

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

interface EquipmentSectionProps {
  adventurer: AdventurerEquipment & {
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

const DMG_MOD_VALUES = ["+3", "+2", "+1", "—", "—", "—", "—", "BC", "—1", "—1"];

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
}) => {
  const getArmorForSlot = (slot: ArmorSlot): Armor | undefined => {
    const fieldName =
      `armor_${slot.toLowerCase().replace(" ", "_")}` as keyof AdventurerEquipment;
    return adventurer[fieldName];
  };

  const getDamageTracksForSlot = (slot: ArmorSlot): number => {
    const fieldName = `armor_${slot.toLowerCase().replace(" ", "_")}_damage_tracks`;
    return damageTracksState[fieldName] ?? 0;
  };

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

          return (
            <div
              key={slot}
              style={{
                background: hasItem ? "var(--surface-raised)" : "transparent",
                border: `2px solid ${hasItem ? "var(--border)" : "var(--border-light)"}`,
                borderRadius: "10px",
                padding: "14px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                borderStyle: hasItem ? "solid" : "dashed",
                transition: "all 0.2s ease",
                position: "relative",
                overflow: "hidden",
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
            </div>
          );
        })}
      </div>
    </div>
  );
};
