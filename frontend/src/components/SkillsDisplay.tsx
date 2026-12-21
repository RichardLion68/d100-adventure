import React from "react";
import StarRating from "./StarRating";
import InfoTooltip from "./InfoTooltip";
import { SKILL_DESCRIPTIONS, SKILL_RANK_NOTE } from "./skillDescriptions";

export interface AdventurerSkill {
  skill: string;
  rank: number;
}

interface SkillsDisplayProps {
  skills: AdventurerSkill[];
  skillExperienceTracks?: Record<string, number>;
  onSkillExperienceChange?: (skillName: string, value: number) => void;
}

const SKILL_ICONS: Record<string, string> = {
  Agility: "🏃",
  Aware: "👁️",
  Bravery: "🦁",
  Dodge: "💨",
  Escape: "🔓",
  Locks: "🔐",
  Lucky: "🍀",
  Magic: "🔮",
  Strong: "💪",
  Traps: "⚠️",
};

export const SkillsDisplay: React.FC<SkillsDisplayProps> = ({
  skills,
  skillExperienceTracks = {},
  onSkillExperienceChange,
}) => {
  const skillNames = [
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

  return (
    <div
      className="skills-section"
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
        Skills
      </h3>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
          gap: "10px",
        }}
      >
        {skillNames.map((skillName) => {
          const skill = skills?.find((s) => s.skill === skillName);
          const skillRank = skill ? skill.rank : 0;
          const skillXP = skillExperienceTracks[skillName] ?? 0;

          return (
            <div
              key={skillName}
              style={{
                background: "var(--surface-raised)",
                border: "1px solid var(--border)",
                borderRadius: "10px",
                padding: "12px 14px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                transition: "all 0.2s ease",
                opacity: 1,
              }}
            >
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
                    gap: "8px",
                  }}
                >
                  <span style={{ fontSize: "1.1rem" }}>
                    {SKILL_ICONS[skillName] || "📋"}
                  </span>
                  <span
                    style={{
                      fontWeight: 600,
                      fontSize: "0.9rem",
                      color: "var(--text-h)",
                    }}
                  >
                    {skillName}
                  </span>
                  <InfoTooltip
                    title={skillName}
                    size="small"
                    info={
                      <>
                        <p>{SKILL_DESCRIPTIONS[skillName]}</p>
                        <p>{SKILL_RANK_NOTE}</p>
                      </>
                    }
                  />
                </div>
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    background:
                      skillRank > 0
                        ? "var(--accent-bg)"
                        : "var(--surface-raised)",
                    border: `2px solid ${skillRank > 0 ? "var(--accent)" : "var(--border-light)"}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 700,
                    fontSize: "0.9rem",
                    color:
                      skillRank > 0 ? "var(--accent)" : "var(--text-secondary)",
                    fontFamily: "var(--mono)",
                  }}
                >
                  {skillRank}
                </div>
              </div>

              <div style={{ marginTop: "2px" }}>
                <StarRating
                  totalStars={10}
                  initialShaded={skillXP}
                  onChange={(value) => {
                    onSkillExperienceChange?.(skillName, value);
                  }}
                  compact
                  color="var(--gold)"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
