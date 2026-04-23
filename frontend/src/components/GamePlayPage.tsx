import React from "react";
import { PartyPanel } from "./gameplay/PartyPanel";
import { QuickCharacteristics } from "./gameplay/QuickCharacteristics";
import { QuickEquipment } from "./gameplay/QuickEquipment";
import { QuickBeltSlots } from "./gameplay/QuickBeltSlots";
import { QuickSkills } from "./gameplay/QuickSkills";
import { QuickInventory } from "./gameplay/QuickInventory";
import { CollapsiblePanel } from "./CollapsiblePanel";

interface Adventurer {
  id: string;
  first_name: string;
  last_name?: string;
  strength: number;
  dexterity: number;
  intelligence: number;
  armor_head?: { name: string };
  armor_back?: { name: string };
  armor_torso?: { name: string };
  armor_arms?: { name: string };
  armor_hands?: { name: string };
  armor_main_hand?: { name: string };
  armor_off_hand?: { name: string };
  armor_waist?: { name: string };
  armor_legs?: { name: string };
  armor_feet?: { name: string };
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
}

export const GamePlayPage: React.FC<GamePlayPageProps> = ({ adventurer }) => {
  return (
    <div className="gameplay-page">
      <div className="gameplay-sidebar">
        <PartyPanel adventurer={adventurer} />

        <CollapsiblePanel title="Characteristics">
          <QuickCharacteristics
            strength={adventurer.strength}
            dexterity={adventurer.dexterity}
            intelligence={adventurer.intelligence}
          />
        </CollapsiblePanel>

        <CollapsiblePanel title="Equipment">
          <QuickEquipment adventurer={adventurer} />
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
      </div>

      <div className="gameplay-main">
        <h1>Game Play</h1>
        <p>Main game play area coming soon...</p>
      </div>
    </div>
  );
};
