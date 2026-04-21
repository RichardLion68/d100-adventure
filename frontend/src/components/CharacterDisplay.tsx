import React, { useState, useEffect } from "react";
import { EquipmentSection } from "./EquipmentSection";
import { InventoryDisplay } from "./InventoryDisplay";
import { SkillsDisplay } from "./SkillsDisplay";
import { CharacterSheetHeader } from "./CharacterSheetHeader";
import { BeltSection } from "./BeltSection";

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
  belt_items: Array<{
    id: string;
    slot: number;
    item_name: string;
    d10_range: string;
  }>;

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

  // Damage tracks for equipment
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

  // Track experience tracks
  const [strengthXP, setStrengthXP] = useState(
    adventurer.characteristics.strength_experience_tracks,
  );
  const [dexterityXP, setDexterityXP] = useState(
    adventurer.characteristics.dexterity_experience_tracks,
  );
  const [intelligenceXP, setIntelligenceXP] = useState(
    adventurer.characteristics.intelligence_experience_tracks,
  );

  // Track damage tracks for each armor slot
  const [damageTracksState, setDamageTracksState] = useState({
    armor_head_damage_tracks: 0,
    armor_back_damage_tracks: 0,
    armor_torso_damage_tracks: 0,
    armor_arms_damage_tracks: 0,
    armor_hands_damage_tracks: 0,
    armor_main_hand_damage_tracks: 0,
    armor_off_hand_damage_tracks: 0,
    armor_waist_damage_tracks: 0,
    armor_legs_damage_tracks: 0,
    armor_feet_damage_tracks: 0,
  });

  // Track skill experience tracks
  const [skillExperienceTracks, setSkillExperienceTracks] = useState<
    Record<string, number>
  >({});

  const fullName = [adventurer.first_name, adventurer.last_name]
    .filter(Boolean)
    .join(" ");

  const handleDamageTracksChange = (slotName: string, value: number) => {
    setDamageTracksState((prev) => ({
      ...prev,
      [slotName]: value,
    }));
  };

  const handleSkillExperienceChange = (skillName: string, value: number) => {
    setSkillExperienceTracks((prev) => ({
      ...prev,
      [skillName]: value,
    }));
  };

  // Initialize damage tracks, skill experience, and characteristic experience from adventurer data
  useEffect(() => {
    setDamageTracksState({
      armor_head_damage_tracks:
        (adventurer as any).armor_head_damage_tracks ?? 0,
      armor_back_damage_tracks:
        (adventurer as any).armor_back_damage_tracks ?? 0,
      armor_torso_damage_tracks:
        (adventurer as any).armor_torso_damage_tracks ?? 0,
      armor_arms_damage_tracks:
        (adventurer as any).armor_arms_damage_tracks ?? 0,
      armor_hands_damage_tracks:
        (adventurer as any).armor_hands_damage_tracks ?? 0,
      armor_main_hand_damage_tracks:
        (adventurer as any).armor_main_hand_damage_tracks ?? 0,
      armor_off_hand_damage_tracks:
        (adventurer as any).armor_off_hand_damage_tracks ?? 0,
      armor_waist_damage_tracks:
        (adventurer as any).armor_waist_damage_tracks ?? 0,
      armor_legs_damage_tracks:
        (adventurer as any).armor_legs_damage_tracks ?? 0,
      armor_feet_damage_tracks:
        (adventurer as any).armor_feet_damage_tracks ?? 0,
    });

    // Initialize skill experience tracks from skills
    const skillExperienceMap: Record<string, number> = {};
    adventurer.skills?.forEach((skill) => {
      skillExperienceMap[skill.skill] = (skill as any).experience_tracks ?? 0;
    });
    setSkillExperienceTracks(skillExperienceMap);

    setStrengthXP(adventurer.characteristics.strength_experience_tracks);
    setDexterityXP(adventurer.characteristics.dexterity_experience_tracks);
    setIntelligenceXP(
      adventurer.characteristics.intelligence_experience_tracks,
    );
  }, [adventurer]);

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
          characteristics: {
            ...adventurer.characteristics,
            strength_experience_tracks: strengthXP,
            dexterity_experience_tracks: dexterityXP,
            intelligence_experience_tracks: intelligenceXP,
          },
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
          ...damageTracksState,
          skills: adventurer.skills.map((skill) => ({
            skill: skill.skill,
            rank: skill.rank,
            experience_tracks: skillExperienceTracks[skill.skill] ?? 0,
          })),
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

      <CharacterSheetHeader
        firstName={adventurer.first_name}
        lastName={adventurer.last_name}
        heroPath={adventurer.hero_path}
        race={adventurer.race}
        reputation={adventurer.reputation}
        fate={adventurer.fate}
        life={adventurer.life}
        gold={adventurer.gold}
        characteristics={adventurer.characteristics}
        onStrengthExperienceChange={setStrengthXP}
        onDexterityExperienceChange={setDexterityXP}
        onIntelligenceExperienceChange={setIntelligenceXP}
      />

      <div className="action-bar">
        <button
          className="update-button"
          onClick={handleUpdate}
          disabled={isUpdating}
        >
          {isUpdating ? "Updating..." : "Update"}
        </button>
      </div>

      <div className="skills-inventory-row">
        <SkillsDisplay
          skills={adventurer.skills}
          skillExperienceTracks={skillExperienceTracks}
          onSkillExperienceChange={handleSkillExperienceChange}
        />

        <InventoryDisplay inventory={adventurer} />
      </div>

      <EquipmentSection
        adventurer={adventurer}
        damageTracksState={damageTracksState}
        onDamageTracksChange={handleDamageTracksChange}
      />

      <BeltSection
        beltItems={adventurer.belt_items || []}
        adventurerId={adventurer.id}
      />
    </div>
  );
};
