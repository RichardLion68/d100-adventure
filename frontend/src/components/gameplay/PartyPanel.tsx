import React from "react";

interface Adventurer {
  first_name: string;
  last_name?: string;
}

interface PartyPanelProps {
  adventurer: Adventurer;
}

export const PartyPanel: React.FC<PartyPanelProps> = ({ adventurer }) => {
  const fullName = [adventurer.first_name, adventurer.last_name]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="gameplay-panel party-panel">
      <h3>Party</h3>
      <div className="party-member main-character">
        <span className="party-name">{fullName}</span>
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
  );
};
