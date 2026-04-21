import React, { useState } from "react";
import { EquipmentSection } from "./EquipmentSection";
import { InventoryDisplay } from "./InventoryDisplay";
import { SkillsDisplay } from "./SkillsDisplay";
import { AbilitiesDisplay } from "./AbilitiesDisplay";
import { VitalsDisplay } from "./VitalsDisplay";
import { CharacteristicsDisplay } from "./CharacteristicsDisplay";

import type { Armor } from "./EquipmentSection";

export interface AdventurerSkill {
  skill: string;
  rank: number;
}

export interface Adventurer {
  id: string;
  first_name: string;
  last_name?: string;
  descriptor?: string;
  race: string;
  characteristics: {
    strength: number;
    dexterity: number;
    intelligence: number;
    primary_characteristic: "strength" | "dexterity" | "intelligence";
    health_points: number;
    health_points_adjusted: number;
    strength_experience_tracks: number;
    dexterity_experience_tracks: number;
    intelligence_experience_tracks: number;
    mighty_blow_enabled: boolean;
    perfect_aim_enabled: boolean;
    spell_caster_enabled: boolean;
  };
  hero_path: string;
  reputation: number;
  fate: number;
  life: number;
  lawless_points: number;
  guild: boolean;
  dual_wield: boolean;
  gold: number;
  strength: number;
  dexterity: number;
  intelligence: number;
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
  poison_count: number;
  disease_count: number;
  skills: AdventurerSkill[];
  armor: Armor[];

  // Armor slots from backend API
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

interface CharacterDisplayProps {
  adventurer: Adventurer;
}

export const CharacterDisplay: React.FC<CharacterDisplayProps> = ({
  adventurer,
}) => {
  console.log("CharacterDisplay received adventurer object:", adventurer);
  const [isUpdating, setIsUpdating] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const fullName = [adventurer.first_name, adventurer.last_name]
    .filter(Boolean)
    .join(" ");

  const handleUpdate = async () => {
    setIsUpdating(true);
    setNotification(null);

    try {
      const response = await fetch(`/api/adventurers/${adventurer.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          characteristics: adventurer.characteristics,
          reputation: adventurer.reputation,
          fate: adventurer.fate,
          life: adventurer.life,
          lawless_points: adventurer.lawless_points,
          guild: adventurer.guild,
          dual_wield: adventurer.dual_wield,
          gold: adventurer.gold,
          oil_count: adventurer.oil_count,
          food_count: adventurer.food_count,
          picks_count: adventurer.picks_count,
          keys_count: adventurer.keys_count,
          levers_count: adventurer.levers_count,
          poison_count: adventurer.poison_count,
          disease_count: adventurer.disease_count,
        }),
      });

      if (response.ok) {
        setNotification({
          type: "success",
          message: "Adventurer updated successfully!",
        });
      } else {
        setNotification({
          type: "error",
          message: "Failed to update adventurer.",
        });
      }
    } catch (error) {
      setNotification({
        type: "error",
        message: "Network error occurred. Please try again.",
      });
    } finally {
      setIsUpdating(false);
      setTimeout(() => setNotification(null), 4000);
    }
  };

  return (
    <div className="character-display">
      {notification && (
        <div className={`toaster ${notification.type}`}>
          {notification.message}
        </div>
      )}

      <div className="character-header">
        <h2>{fullName}</h2>
        {adventurer.descriptor && (
          <p className="descriptor">{adventurer.descriptor}</p>
        )}
        <div className="character-basics">
          <span className="race">{adventurer.race}</span>
          <span className="hero-path">{adventurer.hero_path}</span>
        </div>
        <button
          className="update-button"
          onClick={handleUpdate}
          disabled={isUpdating}
        >
          {isUpdating ? "Updating..." : "Update"}
        </button>
      </div>

      <div className="main-stats-grid">
        <CharacteristicsDisplay
          characteristics={adventurer.characteristics}
          strength={adventurer.strength}
          dexterity={adventurer.dexterity}
          intelligence={adventurer.intelligence}
        />

        <VitalsDisplay
          healthPointsAdjusted={
            adventurer.characteristics.health_points_adjusted
          }
          healthPoints={adventurer.characteristics.health_points}
          gold={adventurer.gold}
          reputation={adventurer.reputation}
          fate={adventurer.fate}
          life={adventurer.life}
          lawlessPoints={adventurer.lawless_points}
        />

        <AbilitiesDisplay
          mightyBlowEnabled={adventurer.characteristics.mighty_blow_enabled}
          perfectAimEnabled={adventurer.characteristics.perfect_aim_enabled}
          spellCasterEnabled={adventurer.characteristics.spell_caster_enabled}
          dualWield={adventurer.dual_wield}
          guildMember={adventurer.guild}
        />
      </div>

      <div className="inventory-skills-row">
        <InventoryDisplay inventory={adventurer} />
        <SkillsDisplay skills={adventurer.skills} />
      </div>

      <EquipmentSection adventurer={adventurer} />
    </div>
  );
};
