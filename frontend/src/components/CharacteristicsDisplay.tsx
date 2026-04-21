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

interface CharacteristicsDisplayProps {
  characteristics: Characteristics;
  strength: number;
  dexterity: number;
  intelligence: number;
  onStrengthExperienceChange?: (value: number) => void;
  onDexterityExperienceChange?: (value: number) => void;
  onIntelligenceExperienceChange?: (value: number) => void;
}

export const CharacteristicsDisplay: React.FC<CharacteristicsDisplayProps> = ({
  characteristics,
  strength,
  dexterity,
  intelligence,
  onStrengthExperienceChange,
  onDexterityExperienceChange,
  onIntelligenceExperienceChange,
}) => {
  return (
    <div className="stat-card">
      <h3>Characteristics</h3>
      <div className="stat-row">
        <span className="stat-label">Strength:</span>
        <span className="stat-value">{strength}</span>
        <span className="stat-xp">{characteristics.strength}</span>
      </div>
      <StarRating
        totalStars={10}
        initialShaded={characteristics.strength_experience_tracks}
        onChange={onStrengthExperienceChange}
      />
      <div className="stat-row">
        <span className="stat-label">Dexterity:</span>
        <span className="stat-value">{dexterity}</span>
        <span className="stat-xp">{characteristics.dexterity}</span>
      </div>
      <StarRating
        totalStars={10}
        initialShaded={characteristics.dexterity_experience_tracks}
        onChange={onDexterityExperienceChange}
      />
      <div className="stat-row">
        <span className="stat-label">Intelligence:</span>
        <span className="stat-value">{intelligence}</span>
        <span className="stat-xp">{characteristics.intelligence}</span>
      </div>
      <StarRating
        totalStars={10}
        initialShaded={characteristics.intelligence_experience_tracks}
        onChange={onIntelligenceExperienceChange}
      />
      <div className="stat-row primary">
        <span className="stat-label">Primary:</span>
        <span className="stat-value">
          {characteristics.primary_characteristic.charAt(0).toUpperCase() +
            characteristics.primary_characteristic.slice(1)}
        </span>
      </div>
    </div>
  );
};
