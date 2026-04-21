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

// DMG Mod values in order from Head to Feet
const DMG_MOD_VALUES = ["+3", "+2", "+1", "-", "-", "-", "-", "BC", "-1", "-1"];

export const EquipmentSection: React.FC<EquipmentSectionProps> = ({
  adventurer,
  damageTracksState = {},
  onDamageTracksChange,
}) => {
  const getArmorForSlot = (slot: ArmorSlot): Armor | undefined => {
    // Convert slot name to snake_case field name matching backend response
    const fieldName = `armor_${slot.toLowerCase().replace(" ", "_")}`;
    const armor = adventurer[fieldName as keyof (AdventurerEquipment & Record<string, unknown>)] as
      | Armor
      | undefined;

    return armor;
  };

  const getDamageTracksForSlot = (slot: ArmorSlot): number => {
    const fieldName = `armor_${slot.toLowerCase().replace(" ", "_")}_damage_tracks`;
    return damageTracksState[fieldName] ?? 0;
  };

  return (
    <div className="equipment-section">
      <h3>Equipment & Armor Slots</h3>
      <table className="armor-table">
        <thead>
          <tr>
            <th>Roll d10</th>
            <th>DMG Mod</th>
            <th>Location</th>
            <th>Name</th>
            <th>Str</th>
            <th>Dex</th>
            <th>Int</th>
            <th>HP</th>
            <th>DMG</th>
            <th>Def</th>
            <th>GP</th>
            <th>Fix</th>
            <th>A/S</th>
            <th>Dmg Tracks</th>
          </tr>
        </thead>
        <tbody>
          {ARMOR_SLOTS.map((slot, index) => {
            const rollNumber = index + 1;
            const armor = getArmorForSlot(slot);
            return (
              <tr key={slot}>
                <td>{rollNumber}</td>
                <td>{DMG_MOD_VALUES[index]}</td>
                <td>{slot}</td>
                <td>{armor?.name || ""}</td>
                <td></td>
                <td></td>
                <td></td>
                <td></td>
                <td>
                  {armor &&
                  armor.as_type === "weapon" &&
                  typeof armor.as_value === "number"
                    ? String(armor.as_value)
                    : ""}
                </td>
                <td>
                  {armor && armor.as_type !== "weapon" ? armor.as_value : ""}
                </td>
                <td>{armor?.gold_cost || ""}</td>
                <td>{armor?.fix_cost || ""}</td>
                <td>
                  {armor?.as_type === "armor"
                    ? "A"
                    : armor?.as_type === "shield"
                      ? "S"
                      : ""}
                </td>
                <td>
                  <StarRating
                    totalStars={6}
                    initialShaded={getDamageTracksForSlot(slot)}
                    onChange={(value) => {
                      const fieldName = `armor_${slot.toLowerCase().replace(" ", "_")}_damage_tracks`;
                      onDamageTracksChange?.(fieldName, value);
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
