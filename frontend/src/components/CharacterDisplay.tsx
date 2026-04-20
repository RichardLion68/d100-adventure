import React from "react";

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
  gold_cost: number;
}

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
  armor_head?: string;
  armor_back?: string;
  armor_torso?: string;
  armor_arms?: string;
  armor_hands?: string;
  armor_main_hand?: string;
  armor_off_hand?: string;
  armor_waist?: string;
  armor_legs?: string;
  armor_feet?: string;
}

interface CharacterDisplayProps {
  adventurer: Adventurer;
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

export const CharacterDisplay: React.FC<CharacterDisplayProps> = ({
  adventurer,
}) => {
  console.log("CharacterDisplay received adventurer object:", adventurer);

  const getArmorForSlot = (slot: ArmorSlot): Armor | undefined => {
    // Convert slot name to snake_case field name matching backend response
    const fieldName = `armor_${slot.toLowerCase().replace(" ", "_")}`;
    const armorName = adventurer[fieldName as keyof Adventurer] as
      | string
      | undefined;

    if (!armorName) return undefined;

    // For now return simplified armor object (this will be improved when full armor objects are fetched)
    return {
      id: 0,
      name: armorName,
      description: "",
      slot: slot,
      as_type: slot === "Off Hand" ? "shield" : "armor",
      as_value: 0,
      gold_cost: 0,
    };
  };

  const fullName = [adventurer.first_name, adventurer.last_name]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="character-display">
      <div className="character-header">
        <h2>{fullName}</h2>
        {adventurer.descriptor && (
          <p className="descriptor">{adventurer.descriptor}</p>
        )}
        <div className="character-basics">
          <span className="race">{adventurer.race}</span>
          <span className="hero-path">{adventurer.hero_path}</span>
        </div>
      </div>

      <div className="main-stats-grid">
        <div className="stat-card">
          <h3>Characteristics</h3>
          <div className="stat-row">
            <span className="stat-label">Strength:</span>
            <span className="stat-value">{adventurer.strength}</span>
            <span className="stat-xp">
              {adventurer.characteristics.strength}
            </span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Dexterity:</span>
            <span className="stat-value">{adventurer.dexterity}</span>
            <span className="stat-xp">
              {adventurer.characteristics.dexterity}
            </span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Intelligence:</span>
            <span className="stat-value">{adventurer.intelligence}</span>
            <span className="stat-xp">
              {adventurer.characteristics.intelligence}
            </span>
          </div>
          <div className="stat-row primary">
            <span className="stat-label">Primary:</span>
            <span className="stat-value">
              {adventurer.characteristics.primary_characteristic
                .charAt(0)
                .toUpperCase() +
                adventurer.characteristics.primary_characteristic.slice(1)}
            </span>
          </div>
        </div>

        <div className="stat-card">
          <h3>Vitals</h3>
          <div className="stat-row">
            <span className="stat-label">Health:</span>
            <span className="stat-value">
              {adventurer.characteristics.health_points_adjusted} /{" "}
              {adventurer.characteristics.health_points}
            </span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Gold:</span>
            <span className="stat-value">{adventurer.gold}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Reputation:</span>
            <span className="stat-value">{adventurer.reputation}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Fate:</span>
            <span className="stat-value">{adventurer.fate}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Life:</span>
            <span className="stat-value">{adventurer.life}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Lawless Points:</span>
            <span className="stat-value">{adventurer.lawless_points}</span>
          </div>
        </div>

        <div className="stat-card">
          <h3>Abilities</h3>
          <div
            className={`ability ${adventurer.characteristics.mighty_blow_enabled ? "enabled" : "disabled"}`}
          >
            Mighty Blow:{" "}
            {adventurer.characteristics.mighty_blow_enabled ? "✓" : "✗"}
          </div>
          <div
            className={`ability ${adventurer.characteristics.perfect_aim_enabled ? "enabled" : "disabled"}`}
          >
            Perfect Aim:{" "}
            {adventurer.characteristics.perfect_aim_enabled ? "✓" : "✗"}
          </div>
          <div
            className={`ability ${adventurer.characteristics.spell_caster_enabled ? "enabled" : "disabled"}`}
          >
            Spell Caster:{" "}
            {adventurer.characteristics.spell_caster_enabled ? "✓" : "✗"}
          </div>
          <div
            className={`ability ${adventurer.dual_wield ? "enabled" : "disabled"}`}
          >
            Dual Wield: {adventurer.dual_wield ? "✓" : "✗"}
          </div>
          <div
            className={`ability ${adventurer.guild ? "enabled" : "disabled"}`}
          >
            Guild Member: {adventurer.guild ? "✓" : "✗"}
          </div>
        </div>
      </div>

      <div className="inventory-skills-row">
        <div className="stat-card inventory-card">
          <h3>Inventory</h3>
          <div className="stat-row">
            <span className="stat-label">Oil:</span>
            <span className="stat-value">{adventurer.oil_count}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Food:</span>
            <span className="stat-value">{adventurer.food_count}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Picks:</span>
            <span className="stat-value">{adventurer.picks_count}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Keys:</span>
            <span className="stat-value">{adventurer.keys_count}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Levers:</span>
            <span className="stat-value">{adventurer.levers_count}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Poison:</span>
            <span className="stat-value">{adventurer.poison_count}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Disease:</span>
            <span className="stat-value">{adventurer.disease_count}</span>
          </div>
        </div>

        <div className="skills-section">
          <h3>Skills</h3>
          <div className="skills-grid">
            {[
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
            ].map((skillName) => {
              const skill = adventurer.skills?.find(
                (s) => s.skill === skillName,
              );
              return (
                <div key={skillName} className="skill-item">
                  <span className="skill-name">{skillName}</span>
                  <span className="skill-rank">
                    Rank {skill ? skill.rank : 0}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="equipment-section">
        <h3>Equipment & Armor Slots</h3>
        <div className="armor-slots-grid">
          {ARMOR_SLOTS.map((slot) => {
            const armor = getArmorForSlot(slot);
            return (
              <div
                key={slot}
                className={`armor-slot ${armor ? "filled" : "empty"}`}
              >
                <div className="slot-name">{slot}</div>
                {armor ? (
                  <div className="slot-content">
                    <div className="armor-name">{armor.name}</div>
                    <div className="armor-details">
                      {armor.as_type === "shield" ? "Shield" : "Armor"}:{" "}
                      {armor.as_value}
                    </div>
                  </div>
                ) : (
                  <div className="slot-empty">empty</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
