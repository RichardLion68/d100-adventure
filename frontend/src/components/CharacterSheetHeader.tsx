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
  characteristics: Characteristics;
  onStrengthExperienceChange?: (value: number) => void;
  onDexterityExperienceChange?: (value: number) => void;
  onIntelligenceExperienceChange?: (value: number) => void;
}

export const CharacterSheetHeader: React.FC<CharacterSheetHeaderProps> = ({
  firstName,
  lastName,
  heroPath,
  race,
  reputation,
  fate,
  life,
  gold,
  characteristics,
  onStrengthExperienceChange,
  onDexterityExperienceChange,
  onIntelligenceExperienceChange,
}) => {
  const fullName = [firstName, lastName].filter(Boolean).join(" ");

  return (
    <div className="character-sheet-header">
      <div className="sheet-top-row">
        <div className="sheet-field">
          <label>NAME:</label>
          <span>{fullName}</span>
        </div>
        <div className="sheet-field">
          <label>HERO PATH:</label>
          <span>{heroPath}</span>
        </div>
        <div className="sheet-field">
          <label>RACE:</label>
          <span>{race}</span>
        </div>
      </div>

      <div className="sheet-vitals-row">
        <div className="sheet-vital">
          <label>REP:</label>
          <span>{reputation}</span>
        </div>
        <div className="sheet-vital">
          <label>FATE:</label>
          <span>{fate}</span>
        </div>
        <div className="sheet-vital">
          <label>LIFE:</label>
          <span>{life}</span>
        </div>
        <div className="sheet-vital">
          <label>GOLD PIECES:</label>
          <span>{gold}</span>
        </div>
      </div>

      <div className="sheet-characteristics">
        <div className="characteristics-table">
          <table>
            <thead>
              <tr>
                <th colSpan={2}></th>
                <th className="health-header">Primary</th>
                <th className="health-header">Adjusted</th>
                <th className="xp-header">Experience Track</th>
                <th className="abilities-header">Unlocks the Abilities below at 50</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="char-name">STRENGTH (Str)</td>
                <td className="char-value">{characteristics.strength}</td>
                <td className="health-col primary">
                  {characteristics.health_points}
                </td>
                <td className="health-col adjusted">
                  {characteristics.health_points_adjusted}
                </td>
                <td className="xp-col">
                  <StarRating
                    totalStars={10}
                    initialShaded={characteristics.strength_experience_tracks}
                    onChange={onStrengthExperienceChange}
                  />
                </td>
                <td className="ability-col">
                  <label>
                    <input
                      type="checkbox"
                      checked={characteristics.mighty_blow_enabled}
                      readOnly
                    />
                    MIGHTY BLOW
                  </label>
                  <span className="ability-desc">
                    During Combat Dmg Rolls of 6 roll again and add to the roll
                  </span>
                </td>
              </tr>
              <tr>
                <td className="char-name">DEXTERITY (Dex)</td>
                <td className="char-value">{characteristics.dexterity}</td>
                <td className="health-col primary">
                  {characteristics.health_points}
                </td>
                <td className="health-col adjusted">
                  {characteristics.health_points_adjusted}
                </td>
                <td className="xp-col">
                  <StarRating
                    totalStars={10}
                    initialShaded={characteristics.dexterity_experience_tracks}
                    onChange={onDexterityExperienceChange}
                  />
                </td>
                <td className="ability-col">
                  <label>
                    <input
                      type="checkbox"
                      checked={characteristics.perfect_aim_enabled}
                      readOnly
                    />
                    PERFECT AIM
                  </label>
                  <span className="ability-desc">
                    Roll again for Hit Location and choose either result
                  </span>
                </td>
              </tr>
              <tr>
                <td className="char-name">INTELLIGENCE (Int)</td>
                <td className="char-value">{characteristics.intelligence}</td>
                <td className="health-col primary">
                  {characteristics.health_points}
                </td>
                <td className="health-col adjusted">
                  {characteristics.health_points_adjusted}
                </td>
                <td className="xp-col">
                  <StarRating
                    totalStars={10}
                    initialShaded={characteristics.intelligence_experience_tracks}
                    onChange={onIntelligenceExperienceChange}
                  />
                </td>
                <td className="ability-col">
                  <label>
                    <input
                      type="checkbox"
                      checked={characteristics.spell_caster_enabled}
                      readOnly
                    />
                    SPELL CASTER
                  </label>
                  <span className="ability-desc">
                    Can now use Spells from the Spell Book
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
