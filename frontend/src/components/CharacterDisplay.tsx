import React, { useState, useEffect } from "react";
import { EquipmentSection } from "./EquipmentSection";
import { SuppliesDisplay } from "./SuppliesDisplay";
import { SkillsDisplay } from "./SkillsDisplay";
import { CharacterSheetHeader } from "./CharacterSheetHeader";
import { BeltSection } from "./BeltSection";
import { EquipmentBackpack } from "./EquipmentBackpack";
import { ItemBackpack } from "./ItemBackpack";
import { DiseasePoisonPanel } from "./DiseasePoisonPanel";
import { del, post, put } from "../api/client";

import type { Armor, ArmorSlot } from "./EquipmentSection";
import type { EquipmentBackpackItem } from "./EquipmentBackpack";
import type { ItemBackpackSlot } from "./ItemBackpack";

export interface AdventurerSkill {
  skill: string;
  rank: number;
  experience_tracks?: number;
}

export interface Adventurer {
  id: string;
  active_effects?: { id: string; name: string; kind: string; value: number; until: string }[];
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
  created_at: string;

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

  // Backpacks
  equipment_backpack?: EquipmentBackpackItem[];
  item_backpack?: ItemBackpackSlot[];
}

interface CharacterDisplayProps {
  adventurer: Adventurer;
  onRefresh?: () => void | Promise<void>;
}

export const CharacterDisplay: React.FC<CharacterDisplayProps> = ({
  adventurer,
  onRefresh,
}) => {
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

  // Track characteristic values (for auto-increment on max XP)
  const [strengthValue, setStrengthValue] = useState(
    adventurer.characteristics.strength,
  );
  const [dexterityValue, setDexterityValue] = useState(
    adventurer.characteristics.dexterity,
  );
  const [intelligenceValue, setIntelligenceValue] = useState(
    adventurer.characteristics.intelligence,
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

  // Track skill ranks (for auto-increment on max XP)
  const [skillRanks, setSkillRanks] = useState<Record<string, number>>({});

  // Track poison and disease star ratings
  const [poisonCount, setPoisonCount] = useState(adventurer.poison_count);
  const [diseaseCount, setDiseaseCount] = useState(adventurer.disease_count);

  const handleDamageTracksChange = (slotName: string, value: number) => {
    setDamageTracksState((prev) => ({
      ...prev,
      [slotName]: value,
    }));
  };

  const handleSkillExperienceChange = (skillName: string, value: number) => {
    if (value >= 10) {
      const currentRank = skillRanks[skillName] ?? 0;
      const newRank = currentRank + 5;
      setSkillRanks((prev) => ({
        ...prev,
        [skillName]: newRank,
      }));
      setSkillExperienceTracks((prev) => ({
        ...prev,
        [skillName]: 0,
      }));
      setNotification({
        type: "success",
        message: `${skillName} increased to ${newRank}! Experience track reset.`,
      });
      setTimeout(() => setNotification(null), 4000);
    } else {
      setSkillExperienceTracks((prev) => ({
        ...prev,
        [skillName]: value,
      }));
    }
  };

  const handleStrengthExperienceChange = (value: number) => {
    if (value >= 10) {
      const newValue = Math.min(strengthValue + 5, 80);
      setStrengthValue(newValue);
      setStrengthXP(0);
      setNotification({
        type: "success",
        message: `Strength increased to ${newValue}! Experience track reset.`,
      });
      setTimeout(() => setNotification(null), 4000);
    } else {
      setStrengthXP(value);
    }
  };

  const handleDexterityExperienceChange = (value: number) => {
    if (value >= 10) {
      const newValue = Math.min(dexterityValue + 5, 80);
      setDexterityValue(newValue);
      setDexterityXP(0);
      setNotification({
        type: "success",
        message: `Dexterity increased to ${newValue}! Experience track reset.`,
      });
      setTimeout(() => setNotification(null), 4000);
    } else {
      setDexterityXP(value);
    }
  };

  const handleIntelligenceExperienceChange = (value: number) => {
    if (value >= 10) {
      const newValue = Math.min(intelligenceValue + 5, 80);
      setIntelligenceValue(newValue);
      setIntelligenceXP(0);
      setNotification({
        type: "success",
        message: `Intelligence increased to ${newValue}! Experience track reset.`,
      });
      setTimeout(() => setNotification(null), 4000);
    } else {
      setIntelligenceXP(value);
    }
  };

  // Initialize damage tracks, skill experience, and characteristic experience from adventurer data
  useEffect(() => {
    setDamageTracksState({
      armor_head_damage_tracks: adventurer.armor_head_damage_tracks ?? 0,
      armor_back_damage_tracks: adventurer.armor_back_damage_tracks ?? 0,
      armor_torso_damage_tracks: adventurer.armor_torso_damage_tracks ?? 0,
      armor_arms_damage_tracks: adventurer.armor_arms_damage_tracks ?? 0,
      armor_hands_damage_tracks: adventurer.armor_hands_damage_tracks ?? 0,
      armor_main_hand_damage_tracks:
        adventurer.armor_main_hand_damage_tracks ?? 0,
      armor_off_hand_damage_tracks:
        adventurer.armor_off_hand_damage_tracks ?? 0,
      armor_waist_damage_tracks: adventurer.armor_waist_damage_tracks ?? 0,
      armor_legs_damage_tracks: adventurer.armor_legs_damage_tracks ?? 0,
      armor_feet_damage_tracks: adventurer.armor_feet_damage_tracks ?? 0,
    });

    // Initialize skill ranks and experience tracks for all possible skills
    const allSkillNames = [
      "Agility",
      "Aware",
      "Bravery",
      "Dodge",
      "Escape",
      "Locks",
      "Lucky",
      "Magic",
      "Strong",
      "Traps",
    ];
    const skillRanksMap: Record<string, number> = {};
    const skillExperienceMap: Record<string, number> = {};
    allSkillNames.forEach((skillName) => {
      const existing = adventurer.skills?.find((s) => s.skill === skillName);
      skillRanksMap[skillName] = existing ? existing.rank : 0;
      skillExperienceMap[skillName] = existing
        ? (existing.experience_tracks ?? 0)
        : 0;
    });
    setSkillRanks(skillRanksMap);
    setSkillExperienceTracks(skillExperienceMap);

    setStrengthXP(adventurer.characteristics.strength_experience_tracks);
    setDexterityXP(adventurer.characteristics.dexterity_experience_tracks);
    setIntelligenceXP(
      adventurer.characteristics.intelligence_experience_tracks,
    );
    setStrengthValue(adventurer.characteristics.strength);
    setDexterityValue(adventurer.characteristics.dexterity);
    setIntelligenceValue(adventurer.characteristics.intelligence);

    setPoisonCount(adventurer.poison_count);
    setDiseaseCount(adventurer.disease_count);
  }, [adventurer]);

  // Listen for adventurer refresh events from equipment drag & drop
  useEffect(() => {
    const handleRefresh = () => {
      onRefresh?.();
    };

    window.addEventListener("adventurer-refresh", handleRefresh);
    return () =>
      window.removeEventListener("adventurer-refresh", handleRefresh);
  }, [onRefresh]);

  const handleUpdate = async () => {
    setIsUpdating(true);
    setNotification(null);

    try {
      await put(`/adventurers/${adventurer.id}`, {
          characteristics: {
            ...adventurer.characteristics,
            strength: strengthValue,
            dexterity: dexterityValue,
            intelligence: intelligenceValue,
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
          poison_count: poisonCount,
          disease_count: diseaseCount,
          ...damageTracksState,
          skills: [
            "Agility",
            "Aware",
            "Bravery",
            "Dodge",
            "Escape",
            "Locks",
            "Lucky",
            "Magic",
            "Strong",
            "Traps",
          ].map((skillName) => ({
            skill: skillName,
            rank: skillRanks[skillName] ?? 0,
            experience_tracks: skillExperienceTracks[skillName] ?? 0,
          })),
      });
      setNotification({
        type: "success",
        message: "Adventurer updated successfully!",
      });
      await onRefresh?.();
    } catch (err) {
      const detail = (err as { message?: string })?.message;
      setNotification({
        type: "error",
        message: detail
          ? `Failed to update adventurer: ${detail}`
          : "Failed to update adventurer.",
      });
    } finally {
      setIsUpdating(false);
      setTimeout(() => setNotification(null), 4000);
    }
  };

  const handleSellItem = async (
    slot: ArmorSlot,
    itemName: string,
    goldValue: number,
  ) => {
    try {
      await del(
        `/adventurers/${adventurer.id}/equipment/${encodeURIComponent(slot)}`,
      );
      setNotification({
        type: "success",
        message: `Sold ${itemName} for 🪙 ${goldValue} gold!`,
      });
      setTimeout(() => setNotification(null), 4000);
      onRefresh?.();
    } catch {
      setNotification({
        type: "error",
        message: "Failed to sell item. Please try again.",
      });
      setTimeout(() => setNotification(null), 4000);
    }
  };

  const equippedItems = [
    adventurer.armor_head,
    adventurer.armor_back,
    adventurer.armor_torso,
    adventurer.armor_arms,
    adventurer.armor_hands,
    adventurer.armor_main_hand,
    adventurer.armor_off_hand,
    adventurer.armor_waist,
    adventurer.armor_legs,
    adventurer.armor_feet,
  ] as (Armor | undefined)[];

  const totalDef = Number(
    equippedItems
      .reduce((sum, item) => {
        return item?.as_type === "armor" ? sum + item.as_value : sum;
      }, 0)
      .toFixed(1),
  );

  const totalShield = equippedItems.reduce((sum, item) => {
    return item?.as_type === "shield" ? sum + item.as_value : sum;
  }, 0);

  const currentCharacteristics = {
    ...adventurer.characteristics,
    strength: strengthValue,
    dexterity: dexterityValue,
    intelligence: intelligenceValue,
    strength_experience_tracks: strengthXP,
    dexterity_experience_tracks: dexterityXP,
    intelligence_experience_tracks: intelligenceXP,
  };

  // Merge original skills with updated ranks and experience tracks for display
  const currentSkills = adventurer.skills.map((skill) => ({
    ...skill,
    rank: skillRanks[skill.skill] ?? skill.rank,
    experience_tracks:
      skillExperienceTracks[skill.skill] ?? skill.experience_tracks ?? 0,
  }));

  return (
    <div
      className="character-display"
      style={{
        maxWidth: "1400px",
        margin: "0 auto",
        padding: "24px",
        backgroundColor: "var(--bg)",
        color: "var(--text)",
        position: "relative",
        minHeight: "100vh",
      }}
    >
      {notification && (
        <div
          className={`toaster ${notification.type}`}
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            padding: "14px 22px",
            borderRadius: "10px",
            color: "white",
            fontWeight: 700,
            zIndex: 1000,
            boxShadow: "var(--shadow-lg)",
            animation: "slideIn 0.3s ease-out",
            backgroundColor:
              notification.type === "success" ? "#2e7d32" : "#c41e3a",
          }}
        >
          {notification.message}
        </div>
      )}

      {(adventurer.active_effects ?? []).length > 0 && (
        <div
          style={{ display: "flex", flexWrap: "wrap", gap: "6px", margin: "8px 0" }}
        >
          {(adventurer.active_effects ?? []).map((e) => (
            <span
              key={e.id}
              title={`Lasts until ${e.until}`}
              style={{
                padding: "3px 10px",
                borderRadius: "12px",
                fontSize: "0.78rem",
                border: "1px solid var(--accent, #888)",
                background: "rgba(120,180,255,0.12)",
              }}
            >
              🧪 {e.name} — until {e.until}{" "}
              <button
                aria-label={`Dismiss ${e.name}`}
                onClick={async () => {
                  await post(`/adventurers/${adventurer.id}/effects/consume`, {
                    id: e.id,
                  }).catch(() => {});
                  onRefresh?.();
                }}
                style={{ background: "none", border: "none", cursor: "pointer" }}
              >
                ✕
              </button>
            </span>
          ))}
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
        def={totalDef}
        shield={totalShield}
        characteristics={currentCharacteristics}
        onStrengthExperienceChange={handleStrengthExperienceChange}
        onDexterityExperienceChange={handleDexterityExperienceChange}
        onIntelligenceExperienceChange={handleIntelligenceExperienceChange}
      />

      {/* Update button - styled as a floating action */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: "24px",
        }}
      >
        <button
          onClick={handleUpdate}
          disabled={isUpdating}
          style={{
            padding: "10px 28px",
            fontSize: "0.9rem",
            fontWeight: 700,
            borderRadius: "8px",
            border: "none",
            background: isUpdating ? "var(--border)" : "var(--accent)",
            color: "white",
            cursor: isUpdating ? "not-allowed" : "pointer",
            transition: "all 0.2s ease",
            boxShadow: isUpdating ? "none" : "var(--shadow)",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}
          onMouseEnter={(e) => {
            if (!isUpdating) {
              e.currentTarget.style.background = "var(--accent-hover)";
              e.currentTarget.style.transform = "translateY(-1px)";
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "var(--accent)";
            e.currentTarget.style.transform = "translateY(0)";
          }}
        >
          {isUpdating ? "Saving..." : "💾 Save Changes"}
        </button>
      </div>

      {/* Skills, Inventory, & Disease/Poison Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "2fr 1fr",
          gap: "12px",
          marginBottom: "12px",
        }}
      >
        <SkillsDisplay
          skills={currentSkills}
          skillExperienceTracks={skillExperienceTracks}
          onSkillExperienceChange={handleSkillExperienceChange}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <SuppliesDisplay
            inventory={adventurer}
            adventurerId={adventurer.id}
            onChange={onRefresh}
          />
          <DiseasePoisonPanel
            poisonCount={poisonCount}
            diseaseCount={diseaseCount}
            onPoisonChange={setPoisonCount}
            onDiseaseChange={setDiseaseCount}
          />
        </div>
      </div>

      {/* Equipment */}
      <div style={{ marginBottom: "20px" }}>
        <EquipmentSection
          adventurer={adventurer}
          damageTracksState={damageTracksState}
          onDamageTracksChange={handleDamageTracksChange}
          onSellItem={handleSellItem}
        />
      </div>

      {/* Belt */}
      <BeltSection
        beltItems={adventurer.belt_items || []}
        adventurerId={adventurer.id}
        onBeltChange={onRefresh}
      />

      {/* Equipment Backpack */}
      <div style={{ marginBottom: "20px", marginTop: "20px" }}>
        <EquipmentBackpack
          adventurerId={adventurer.id}
          items={adventurer.equipment_backpack ?? []}
          onRefresh={() => onRefresh?.()}
        />
      </div>

      {/* Item Backpack */}
      <div style={{ marginBottom: "20px" }}>
        <ItemBackpack
          adventurerId={adventurer.id}
          slots={adventurer.item_backpack ?? []}
          onRefresh={() => onRefresh?.()}
        />
      </div>

      {/* Status badges row */}
      <div
        style={{
          display: "flex",
          gap: "10px",
          justifyContent: "center",
          flexWrap: "wrap",
          marginTop: "24px",
          padding: "16px",
          background: "var(--surface)",
          borderRadius: "10px",
          border: "1px solid var(--border-light)",
        }}
      >
        {adventurer.guild && (
          <span
            style={{
              background: "var(--accent-bg)",
              color: "var(--accent)",
              padding: "5px 14px",
              borderRadius: "20px",
              fontSize: "0.75rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              border: "1px solid var(--accent-border)",
            }}
          >
            🏛️ Guild Member
          </span>
        )}
        {adventurer.dual_wield && (
          <span
            style={{
              background: "var(--str-bg)",
              color: "var(--str-color)",
              padding: "5px 14px",
              borderRadius: "20px",
              fontSize: "0.75rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              border: "1px solid var(--str-color)40",
            }}
          >
            ⚔️ Dual Wield
          </span>
        )}
        {adventurer.lawless_points > 0 && (
          <span
            style={{
              background: "rgba(139, 0, 0, 0.08)",
              color: "#8b0000",
              padding: "5px 14px",
              borderRadius: "20px",
              fontSize: "0.75rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              border: "1px solid rgba(139, 0, 0, 0.3)",
            }}
          >
            ⚠️ Lawless: {adventurer.lawless_points}
          </span>
        )}
      </div>
    </div>
  );
};
