import React from "react";

interface EquippedSlot {
  name: string;
  as_type?: string;
  as_value?: number;
}

interface Adventurer {
  id: string;
  first_name: string;
  last_name?: string;
  descriptor?: string;
  race: string;
  hero_path: string;
  reputation: number;
  fate: number;
  life: number;
  lawless_points: number;
  guild: boolean;
  dual_wield: boolean;
  gold: number;
  characteristics: {
    strength: number;
    dexterity: number;
    intelligence: number;
    primary_characteristic: "strength" | "dexterity" | "intelligence";
    health_points: number;
    health_points_adjusted: number;
  };
  armor_head?: EquippedSlot;
  armor_back?: EquippedSlot;
  armor_torso?: EquippedSlot;
  armor_arms?: EquippedSlot;
  armor_hands?: EquippedSlot;
  armor_main_hand?: EquippedSlot;
  armor_off_hand?: EquippedSlot;
  armor_waist?: EquippedSlot;
  armor_legs?: EquippedSlot;
  armor_feet?: EquippedSlot;
}

interface PartyPanelProps {
  adventurer: Adventurer;
}

/* ── Reusable compact vital badge ── */
const VitalBadge: React.FC<{
  icon: string;
  label: string;
  value: number;
  colorVar: string;
  bgVar: string;
}> = ({ icon, label, value, colorVar, bgVar }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: "6px",
      padding: "6px 10px",
      borderRadius: "8px",
      background: bgVar,
      border: `1px solid ${colorVar}30`,
      minWidth: 0,
      flex: "1 1 auto",
    }}
  >
    <span style={{ fontSize: "1rem" }}>{icon}</span>
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        lineHeight: 1.2,
        minWidth: 0,
      }}
    >
      <span
        style={{
          fontSize: "0.6rem",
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
          fontSize: "0.95rem",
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

/* ── Compact stat pill ── */
const StatPill: React.FC<{
  name: string;
  abbr: string;
  value: number;
  healthPoints: number;
  healthPointsAdjusted: number;
  color: string;
  bgColor: string;
}> = ({
  name,
  abbr,
  value,
  healthPoints,
  healthPointsAdjusted,
  color,
  bgColor,
}) => (
  <div
    style={{
      flex: 1,
      minWidth: "80px",
      background: "var(--surface)",
      borderRadius: "10px",
      border: `2px solid ${color}25`,
      padding: "10px 8px",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "4px",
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
        height: "3px",
        background: `linear-gradient(90deg, ${color}, ${color}80)`,
      }}
    />
    <span
      style={{
        fontSize: "0.6rem",
        textTransform: "uppercase",
        letterSpacing: "1px",
        color: color,
        fontWeight: 700,
      }}
    >
      {name}
    </span>
    <span
      style={{
        fontSize: "1.4rem",
        fontWeight: 700,
        color: "var(--text-h)",
        lineHeight: 1,
        fontFamily: "var(--mono)",
      }}
    >
      {value}
      <span
        style={{
          fontSize: "0.7rem",
          color: "var(--text-secondary)",
          marginLeft: "2px",
          fontWeight: 500,
        }}
      >
        ({abbr})
      </span>
    </span>
    <div
      style={{
        background: bgColor,
        padding: "2px 8px",
        borderRadius: "6px",
        fontSize: "0.6rem",
        fontWeight: 700,
        color: color,
        textTransform: "uppercase",
        letterSpacing: "0.5px",
      }}
    >
      HP {healthPointsAdjusted}/{healthPoints}
    </div>
  </div>
);

export const PartyPanel: React.FC<PartyPanelProps> = ({ adventurer }) => {
  const fullName = [adventurer.first_name, adventurer.last_name]
    .filter(Boolean)
    .join(" ");

  const equippedSlots = [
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
  ];

  const totalDef = Number(
    equippedSlots
      .reduce((sum, item) => {
        return item?.as_type === "armor" ? sum + (item.as_value ?? 0) : sum;
      }, 0)
      .toFixed(1),
  );

  const totalShield = equippedSlots.reduce((sum, item) => {
    return item?.as_type === "shield" ? sum + (item.as_value ?? 0) : sum;
  }, 0);

  const primaryColor =
    adventurer.characteristics.primary_characteristic === "strength"
      ? "var(--str-color)"
      : adventurer.characteristics.primary_characteristic === "dexterity"
        ? "var(--dex-color)"
        : "var(--int-color)";

  return (
    <div className="gameplay-panel party-panel">
      {/* Name Plate */}
      <div
        style={{
          textAlign: "center",
          marginBottom: "12px",
          padding: "14px 10px",
          background: "var(--surface)",
          borderRadius: "10px",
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
            height: "3px",
            background:
              "linear-gradient(90deg, var(--accent), var(--gold), var(--accent))",
          }}
        />
        <h3
          style={{
            margin: "0 0 6px",
            fontSize: "1.1rem",
            color: "var(--text-h)",
            letterSpacing: "0.5px",
            fontFamily: "var(--heading)",
          }}
        >
          {fullName}
        </h3>
        <div
          style={{
            display: "flex",
            gap: "6px",
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              background: "var(--accent-bg)",
              color: "var(--accent)",
              padding: "3px 10px",
              borderRadius: "20px",
              fontSize: "0.7rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              border: "1px solid var(--accent-border)",
            }}
          >
            {adventurer.hero_path}
          </span>
          <span
            style={{
              background: "var(--surface-raised)",
              color: "var(--text-secondary)",
              padding: "3px 10px",
              borderRadius: "20px",
              fontSize: "0.7rem",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              border: "1px solid var(--border-light)",
            }}
          >
            {adventurer.race}
          </span>
        </div>
      </div>

      {/* Vital Badges */}
      <div
        style={{
          display: "flex",
          gap: "6px",
          justifyContent: "center",
          flexWrap: "wrap",
          marginBottom: "12px",
        }}
      >
        <VitalBadge
          icon="❤️"
          label="Health"
          value={adventurer.characteristics.health_points_adjusted}
          colorVar="var(--health)"
          bgVar="var(--health-bg)"
        />
        <VitalBadge
          icon="✨"
          label="Fate"
          value={adventurer.fate}
          colorVar="var(--fate)"
          bgVar="var(--fate-bg)"
        />
        <VitalBadge
          icon="🛡️"
          label="Life"
          value={adventurer.life}
          colorVar="var(--life)"
          bgVar="var(--life-bg)"
        />
        <VitalBadge
          icon="🪙"
          label="Gold"
          value={adventurer.gold}
          colorVar="var(--gold)"
          bgVar="rgba(184, 134, 11, 0.1)"
        />
        <VitalBadge
          icon="⭐"
          label="Reputation"
          value={adventurer.reputation}
          colorVar="var(--reputation)"
          bgVar="var(--reputation-bg)"
        />
        <VitalBadge
          icon="🛡️"
          label="DEF"
          value={totalDef}
          colorVar="var(--dex-color)"
          bgVar="var(--dex-bg)"
        />
        {totalShield > 0 && (
          <VitalBadge
            icon="🔰"
            label="Shield"
            value={totalShield}
            colorVar="var(--int-color)"
            bgVar="var(--int-bg)"
          />
        )}
      </div>

      {/* Characteristic Stat Pills */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          flexWrap: "wrap",
          marginBottom: "12px",
        }}
      >
        <StatPill
          name="Strength"
          abbr="Str"
          value={adventurer.characteristics.strength}
          healthPoints={adventurer.characteristics.health_points}
          healthPointsAdjusted={
            adventurer.characteristics.health_points_adjusted
          }
          color="var(--str-color)"
          bgColor="var(--str-bg)"
        />
        <StatPill
          name="Dexterity"
          abbr="Dex"
          value={adventurer.characteristics.dexterity}
          healthPoints={adventurer.characteristics.health_points}
          healthPointsAdjusted={
            adventurer.characteristics.health_points_adjusted
          }
          color="var(--dex-color)"
          bgColor="var(--dex-bg)"
        />
        <StatPill
          name="Intelligence"
          abbr="Int"
          value={adventurer.characteristics.intelligence}
          healthPoints={adventurer.characteristics.health_points}
          healthPointsAdjusted={
            adventurer.characteristics.health_points_adjusted
          }
          color="var(--int-color)"
          bgColor="var(--int-bg)"
        />
      </div>

      {/* Primary characteristic indicator */}
      <div
        style={{
          textAlign: "center",
          marginBottom: "12px",
          fontSize: "0.65rem",
          color: "var(--text-secondary)",
          textTransform: "uppercase",
          letterSpacing: "1px",
          fontWeight: 600,
        }}
      >
        Primary:{" "}
        <span style={{ color: primaryColor, fontWeight: 700 }}>
          {adventurer.characteristics.primary_characteristic
            .charAt(0)
            .toUpperCase() +
            adventurer.characteristics.primary_characteristic.slice(1)}
        </span>
      </div>

      {/* Status badges row */}
      <div
        style={{
          display: "flex",
          gap: "6px",
          justifyContent: "center",
          flexWrap: "wrap",
          marginBottom: "12px",
        }}
      >
        {adventurer.guild && (
          <span
            style={{
              background: "var(--accent-bg)",
              color: "var(--accent)",
              padding: "4px 10px",
              borderRadius: "20px",
              fontSize: "0.65rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              border: "1px solid var(--accent-border)",
            }}
          >
            🏛️ Guild
          </span>
        )}
        {adventurer.dual_wield && (
          <span
            style={{
              background: "var(--str-bg)",
              color: "var(--str-color)",
              padding: "4px 10px",
              borderRadius: "20px",
              fontSize: "0.65rem",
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
              padding: "4px 10px",
              borderRadius: "20px",
              fontSize: "0.65rem",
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

      {/* Party / Companion Slots */}
      <div
        style={{
          borderTop: "1px solid var(--border-light)",
          paddingTop: "12px",
        }}
      >
        <div
          style={{
            fontSize: "0.7rem",
            textTransform: "uppercase",
            letterSpacing: "1px",
            fontWeight: 700,
            color: "var(--accent)",
            marginBottom: "8px",
            textAlign: "center",
          }}
        >
          Companions
        </div>
        <div className="party-slots">
          <div className="party-slot empty">
            <span className="slot-label">Companion 1</span>
          </div>
          <div className="party-slot empty">
            <span className="slot-label">Companion 2</span>
          </div>
          <div className="party-slot empty">
            <span className="slot-label">Companion 3</span>
          </div>
        </div>
      </div>
    </div>
  );
};
