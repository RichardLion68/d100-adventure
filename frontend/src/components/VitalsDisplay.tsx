import React from "react";

interface VitalsDisplayProps {
  healthPointsAdjusted: number;
  healthPoints: number;
  gold: number;
  reputation: number;
  fate: number;
  life: number;
  lawlessPoints: number;
}

export const VitalsDisplay: React.FC<VitalsDisplayProps> = ({
  healthPointsAdjusted,
  healthPoints,
  gold,
  reputation,
  fate,
  life,
  lawlessPoints,
}) => {
  return (
    <div className="stat-card">
      <h3>Vitals</h3>
      <div className="stat-row">
        <span className="stat-label">Health:</span>
        <span className="stat-value">
          {healthPointsAdjusted} / {healthPoints}
        </span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Gold:</span>
        <span className="stat-value">{gold}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Reputation:</span>
        <span className="stat-value">{reputation}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Fate:</span>
        <span className="stat-value">{fate}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Life:</span>
        <span className="stat-value">{life}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Lawless Points:</span>
        <span className="stat-value">{lawlessPoints}</span>
      </div>
    </div>
  );
};
