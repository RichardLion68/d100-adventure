import React from "react";

export interface InventoryItem {
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
  poison_count: number;
  disease_count: number;
}

interface InventoryDisplayProps {
  inventory: InventoryItem;
}

export const InventoryDisplay: React.FC<InventoryDisplayProps> = ({
  inventory,
}) => {
  return (
    <div className="stat-card inventory-card">
      <h3>Inventory</h3>
      <div className="stat-row">
        <span className="stat-label">Oil:</span>
        <span className="stat-value">{inventory.oil_count}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Food:</span>
        <span className="stat-value">{inventory.food_count}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Picks:</span>
        <span className="stat-value">{inventory.picks_count}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Keys:</span>
        <span className="stat-value">{inventory.keys_count}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Levers:</span>
        <span className="stat-value">{inventory.levers_count}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Poison:</span>
        <span className="stat-value">{inventory.poison_count}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">Disease:</span>
        <span className="stat-value">{inventory.disease_count}</span>
      </div>
    </div>
  );
};
