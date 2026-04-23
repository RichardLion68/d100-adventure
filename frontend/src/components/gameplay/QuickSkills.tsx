import React from "react";

interface Skill {
  skill: string;
  rank: number;
}

interface QuickSkillsProps {
  skills: Skill[];
}

const ALL_SKILLS = [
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

export const QuickSkills: React.FC<QuickSkillsProps> = ({ skills }) => {
  const skillMap = new Map(skills.map((s) => [s.skill, s.rank]));

  return (
    <div className="gameplay-panel skills-panel">
      <h3>Skills</h3>
      <div className="skills-list">
        {ALL_SKILLS.map((skillName) => (
          <div key={skillName} className="skill-row">
            <span className="skill-name">{skillName}</span>
            <span className="skill-rank">{skillMap.get(skillName) || "-"}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
