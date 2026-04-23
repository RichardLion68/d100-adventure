import React from "react";

interface QuickCharacteristicsProps {
  strength: number;
  dexterity: number;
  intelligence: number;
}

export const QuickCharacteristics: React.FC<QuickCharacteristicsProps> = ({
  strength,
  dexterity,
  intelligence,
}) => {
  return (
    <div className="gameplay-panel characteristics-panel">
      <h3>Characteristics</h3>
      <div className="char-row">
        <span className="char-label">Str:</span>
        <span className="char-value">{strength}</span>
      </div>
      <div className="char-row">
        <span className="char-label">Dex:</span>
        <span className="char-value">{dexterity}</span>
      </div>
      <div className="char-row">
        <span className="char-label">Int:</span>
        <span className="char-value">{intelligence}</span>
      </div>
    </div>
  );
};
