import React from "react";

interface EquippedItem {
  name: string;
  as_value?: number;
  damage_modifier?: number;
}

interface Adventurer {
  armor_head?: EquippedItem;
  armor_back?: EquippedItem;
  armor_torso?: EquippedItem;
  armor_arms?: EquippedItem;
  armor_hands?: EquippedItem;
  armor_main_hand?: EquippedItem;
  armor_off_hand?: EquippedItem;
  armor_waist?: EquippedItem;
  armor_legs?: EquippedItem;
  armor_feet?: EquippedItem;
}

interface QuickEquipmentProps {
  adventurer: Adventurer;
}

export const QuickEquipment: React.FC<QuickEquipmentProps> = ({
  adventurer,
}) => {
  const slots = [
    { key: "armor_head", label: "Head" },
    { key: "armor_back", label: "Back" },
    { key: "armor_torso", label: "Torso" },
    { key: "armor_arms", label: "Arms" },
    { key: "armor_hands", label: "Hands" },
    { key: "armor_main_hand", label: "Main Hand" },
    { key: "armor_off_hand", label: "Off Hand" },
    { key: "armor_waist", label: "Waist" },
    { key: "armor_legs", label: "Legs" },
    { key: "armor_feet", label: "Feet" },
  ];

  return (
    <div className="gameplay-panel equipment-panel">
      <h3>Equipment</h3>
      <div className="equipment-list">
        {slots.map((slot) => {
          const item = adventurer[slot.key as keyof Adventurer] as
            | EquippedItem
            | undefined;
          return (
            <div key={slot.key} className="equipment-row">
              <span className="eq-location">{slot.label}</span>
              <span className="eq-name">{item?.name || "-"}</span>
              {item?.damage_modifier && (
                <span className="eq-dmg">DMG: {item.damage_modifier}</span>
              )}
              {item?.as_value && (
                <span className="eq-def">Def: {item.as_value}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
