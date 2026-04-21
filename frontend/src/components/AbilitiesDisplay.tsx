import React from "react";

interface AbilitiesDisplayProps {
  mightyBlowEnabled: boolean;
  perfectAimEnabled: boolean;
  spellCasterEnabled: boolean;
  dualWield: boolean;
  guildMember: boolean;
}

export const AbilitiesDisplay: React.FC<AbilitiesDisplayProps> = ({
  mightyBlowEnabled,
  perfectAimEnabled,
  spellCasterEnabled,
  dualWield,
  guildMember,
}) => {
  const abilities = [
    { name: "Mighty Blow", enabled: mightyBlowEnabled },
    { name: "Perfect Aim", enabled: perfectAimEnabled },
    { name: "Spell Caster", enabled: spellCasterEnabled },
    { name: "Dual Wield", enabled: dualWield },
    { name: "Guild Member", enabled: guildMember },
  ];

  return (
    <div className="stat-card">
      <h3>Abilities</h3>
      {abilities.map((ability) => (
        <div
          key={ability.name}
          className={`ability ${ability.enabled ? "enabled" : "disabled"}`}
        >
          {ability.name}: {ability.enabled ? "✓" : "✗"}
        </div>
      ))}
    </div>
  );
};
