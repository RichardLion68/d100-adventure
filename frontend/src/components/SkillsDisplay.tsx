import React from "react";
import StarRating from "./StarRating";

export interface AdventurerSkill {
  skill: string;
  rank: number;
}

interface SkillsDisplayProps {
  skills: AdventurerSkill[];
  skillExperienceTracks?: Record<string, number>;
  onSkillExperienceChange?: (skillName: string, value: number) => void;
}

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
    <div className="skills-section">
      <h3>Skills</h3>
      <table className="skills-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Rank</th>
            <th>Experience Tracks</th>
          </tr>
        </thead>
        <tbody>
          {skillNames.map((skillName) => {
            const skill = skills?.find((s) => s.skill === skillName);
            const skillRank = skill ? skill.rank : 0;
            const skillXP = skillExperienceTracks[skillName] ?? 0;

            return (
              <tr key={skillName}>
                <td>{skillName}</td>
                <td>{skillRank}</td>
                <td>
                  <StarRating
                    totalStars={10}
                    initialShaded={skillXP}
                    onChange={(value) => {
                      onSkillExperienceChange?.(skillName, value);
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
