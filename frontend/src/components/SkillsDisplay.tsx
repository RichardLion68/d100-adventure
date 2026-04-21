import React from "react";

export interface AdventurerSkill {
  skill: string;
  rank: number;
}

interface SkillsDisplayProps {
  skills: AdventurerSkill[];
}

export const SkillsDisplay: React.FC<SkillsDisplayProps> = ({ skills }) => {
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
    <div className="skills-section">
      <h3>Skills</h3>
      <div className="skills-grid">
        {skillNames.map((skillName) => {
          const skill = skills?.find((s) => s.skill === skillName);
          return (
            <div key={skillName} className="skill-item">
              <span className="skill-name">{skillName}</span>
              <span className="skill-rank">Rank {skill ? skill.rank : 0}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
