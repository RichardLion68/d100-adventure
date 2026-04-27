import React from "react";
import StarRating from "./StarRating";

interface Characteristics {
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
}

interface CharacterSheetHeaderProps {
  firstName: string;
  lastName?: string;
  heroPath: string;
  race: string;
  reputation: number;
  fate: number;
  life: number;
  gold: number;
  def: number;
  shield: number;
  characteristics: Characteristics;
  onStrengthExperienceChange?: (value: number) => void;
  onDexterityExperienceChange?: (value: number) => void;
  onIntelligenceExperienceChange?: (value: number) => void;
}

const VitalBadge: React.FC<{
  icon: string;
  label: string;
  value: number;
  colorVar: string;
  bgVar: string;
}> = ({ icon, label, value, colorVar, bgVar }) => (
  <div
    className="vital-badge"
    style={{
      display: "flex",
      alignItems: "center",
      gap: "8px",
      padding: "8px 14px",
      borderRadius: "8px",
      background: bgVar,
      border: `1px solid ${colorVar}30`,
      minWidth: "fit-content",
    }}
  >
    <span style={{ fontSize: "1.2rem" }}>{icon}</span>
    <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
      <span
        style={{
          fontSize: "0.65rem",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          fontWeight: 700,
          color: colorVar,
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: "1.1rem",
          fontWeight: 700,
          color: "var(--text-h)",
          fontFamily: "var(--mono)",
        }}
      >
        {value}
      </span>
    </div>
  </div>
);

const StatCard: React.FC<{
  name: string;
  abbr: string;
  value: number;
  healthPoints: number;
  healthPointsAdjusted: number;
  experienceTracks: number;
  abilityName: string;
  abilityEnabled: boolean;
  abilityDesc: string;
  color: string;
  bgColor: string;
  onExperienceChange?: (value: number) => void;
}> = ({
  name,
  abbr,
  value,
  healthPoints,
  healthPointsAdjusted,
  experienceTracks,
  abilityName,
  abilityEnabled,
  abilityDesc,
  color,
  bgColor,
  onExperienceChange,
}) => (
  <div
    className="stat-card-large"
    style={{
      flex: 1,
      minWidth: "260px",
      background: "var(--surface)",
      borderRadius: "12px",
      border: `2px solid ${color}25`,
      padding: "20px",
      display: "flex",
      flexDirection: "column",
      gap: "12px",
      boxShadow: "var(--shadow)",
      position: "relative",
      overflow: "hidden",
    }}
  >
    {/* Top accent bar */}
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: "4px",
        background: `linear-gradient(90deg, ${color}, ${color}80)`,
      }}
    />

    {/* Header */}
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
      }}
    >
      <div>
        <h3
          style={{
            margin: 0,
            fontSize: "0.75rem",
            textTransform: "uppercase",
            letterSpacing: "1.5px",
            color: color,
            fontWeight: 700,
          }}
        >
          {name}
        </h3>
        <div
          style={{
            fontSize: "2.8rem",
            fontWeight: 700,
            color: "var(--text-h)",
            lineHeight: 1,
            marginTop: "4px",
            fontFamily: "var(--mono)",
          }}
        >
          {value}
          <span
            style={{
              fontSize: "0.9rem",
              color: "var(--text-secondary)",
              marginLeft: "4px",
              fontWeight: 500,
            }}
          >
            ({abbr})
          </span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: "4px",
        }}
      >
        <div
          style={{
            background: bgColor,
            padding: "4px 10px",
            borderRadius: "6px",
            fontSize: "0.7rem",
            fontWeight: 700,
            color: color,
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}
        >
          HP {healthPointsAdjusted}/{healthPoints}
        </div>
      </div>
    </div>

    {/* Experience Track */}
    <div>
      <div
        style={{
          fontSize: "0.7rem",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          color: "var(--text-secondary)",
          marginBottom: "6px",
          fontWeight: 600,
        }}
      >
        Experience Track
      </div>
      <StarRating
        totalStars={10}
        initialShaded={experienceTracks}
        onChange={onExperienceChange}
        compact
        color={color}
      />
    </div>

    {/* Ability */}
    <div
      style={{
        padding: "10px 12px",
        borderRadius: "8px",
        background: abilityEnabled ? `${color}12` : "var(--surface-raised)",
        border: `1px solid ${abilityEnabled ? `${color}30` : "var(--border-light)"}`,
        display: "flex",
        flexDirection: "column",
        gap: "2px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}
      >
        <div
          style={{
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            background: abilityEnabled ? color : "var(--border)",
            boxShadow: abilityEnabled ? `0 0 6px ${color}80` : "none",
          }}
        />
        <span
          style={{
            fontSize: "0.8rem",
            fontWeight: 700,
            color: abilityEnabled ? color : "var(--text-secondary)",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}
        >
          {abilityName}
        </span>
        {abilityEnabled && (
          <span style={{ fontSize: "0.75rem", marginLeft: "auto" }}>✓</span>
        )}
      </div>
      <span
        style={{
          fontSize: "0.7rem",
          color: "var(--text-secondary)",
          lineHeight: 1.3,
          paddingLeft: "14px",
        }}
      >
        {abilityDesc}
      </span>
    </div>
  </div>
);

export const CharacterSheetHeader: React.FC<CharacterSheetHeaderProps> = ({
  firstName,
  lastName,
  heroPath,
  race,
  reputation,
  fate,
  life,
  gold,
  def,
  shield,
  characteristics,
  onStrengthExperienceChange,
  onDexterityExperienceChange,
  onIntelligenceExperienceChange,
}) => {
  const fullName = [firstName, lastName].filter(Boolean).join(" ");

  return (
    <div className="character-sheet-header" style={{ marginBottom: "24px" }}>
      {/* Name Plate */}
      <div
        style={{
          textAlign: "center",
          marginBottom: "20px",
          padding: "24px 20px",
          background: "var(--surface)",
          borderRadius: "12px",
          border: "1px solid var(--border-light)",
          boxShadow: "var(--shadow)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Decorative top border */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "4px",
            background:
              "linear-gradient(90deg, var(--accent), var(--gold), var(--accent))",
          }}
        />

        <h1
          style={{
            margin: "0 0 8px",
            fontSize: "2.2rem",
            color: "var(--text-h)",
            letterSpacing: "1px",
          }}
        >
          {fullName}
        </h1>
        <div
          style={{
            display: "flex",
            gap: "10px",
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              background: "var(--accent-bg)",
              color: "var(--accent)",
              padding: "5px 14px",
              borderRadius: "20px",
              fontSize: "0.85rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "1px",
              border: "1px solid var(--accent-border)",
            }}
          >
            {heroPath}
          </span>
          <span
            style={{
              background: "var(--surface-raised)",
              color: "var(--text-secondary)",
              padding: "5px 14px",
              borderRadius: "20px",
              fontSize: "0.85rem",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "1px",
              border: "1px solid var(--border-light)",
            }}
          >
            {race}
          </span>
        </div>
      </div>

      {/* Vital Badges */}
      <div
        style={{
          display: "flex",
          gap: "10px",
          justifyContent: "center",
          flexWrap: "wrap",
          marginBottom: "24px",
        }}
      >
        <VitalBadge
          icon="❤️"
          label="Health"
          value={characteristics.health_points_adjusted}
          colorVar="var(--health)"
          bgVar="var(--health-bg)"
        />
        <VitalBadge
          icon="✨"
          label="Fate"
          value={fate}
          colorVar="var(--fate)"
          bgVar="var(--fate-bg)"
        />
        <VitalBadge
          icon="🛡️"
          label="Life"
          value={life}
          colorVar="var(--life)"
          bgVar="var(--life-bg)"
        />
        <VitalBadge
          icon="🪙"
          label="Gold"
          value={gold}
          colorVar="var(--gold)"
          bgVar="rgba(184, 134, 11, 0.1)"
        />
        <VitalBadge
          icon="⭐"
          label="Reputation"
          value={reputation}
          colorVar="var(--reputation)"
          bgVar="var(--reputation-bg)"
        />
        <VitalBadge
          icon="🔰"
          label="DEF"
          value={def}
          colorVar="var(--dex-color)"
          bgVar="var(--dex-bg)"
        />
        {shield > 0 && (
          <VitalBadge
            icon="🛡️"
            label="Shield"
            value={shield}
            colorVar="var(--int-color)"
            bgVar="var(--int-bg)"
          />
        )}
      </div>

      {/* Characteristic Stat Cards */}
      <div
        style={{
          display: "flex",
          gap: "16px",
          flexWrap: "wrap",
        }}
      >
        <StatCard
          name="Strength"
          abbr="Str"
          value={characteristics.strength}
          healthPoints={characteristics.health_points}
          healthPointsAdjusted={characteristics.health_points_adjusted}
          experienceTracks={characteristics.strength_experience_tracks}
          abilityName="Mighty Blow"
          abilityEnabled={characteristics.mighty_blow_enabled}
          abilityDesc="During Combat Dmg Rolls of 6 roll again and add to the roll"
          color="var(--str-color)"
          bgColor="var(--str-bg)"
          onExperienceChange={onStrengthExperienceChange}
        />
        <StatCard
          name="Dexterity"
          abbr="Dex"
          value={characteristics.dexterity}
          healthPoints={characteristics.health_points}
          healthPointsAdjusted={characteristics.health_points_adjusted}
          experienceTracks={characteristics.dexterity_experience_tracks}
          abilityName="Perfect Aim"
          abilityEnabled={characteristics.perfect_aim_enabled}
          abilityDesc="Roll again for Hit Location and choose either result"
          color="var(--dex-color)"
          bgColor="var(--dex-bg)"
          onExperienceChange={onDexterityExperienceChange}
        />
        <StatCard
          name="Intelligence"
          abbr="Int"
          value={characteristics.intelligence}
          healthPoints={characteristics.health_points}
          healthPointsAdjusted={characteristics.health_points_adjusted}
          experienceTracks={characteristics.intelligence_experience_tracks}
          abilityName="Spell Caster"
          abilityEnabled={characteristics.spell_caster_enabled}
          abilityDesc="Can now use Spells from the Spell Book"
          color="var(--int-color)"
          bgColor="var(--int-bg)"
          onExperienceChange={onIntelligenceExperienceChange}
        />
      </div>

      {/* Primary characteristic indicator */}
      <div
        style={{
          textAlign: "center",
          marginTop: "12px",
          fontSize: "0.75rem",
          color: "var(--text-secondary)",
          textTransform: "uppercase",
          letterSpacing: "1px",
          fontWeight: 600,
        }}
      >
        Primary Characteristic:{" "}
        <span
          style={{
            color: "var(--accent)",
            fontWeight: 700,
          }}
        >
          {characteristics.primary_characteristic.charAt(0).toUpperCase() +
            characteristics.primary_characteristic.slice(1)}
        </span>
      </div>
    </div>
  );
};
