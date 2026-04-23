import React from "react";

interface Adventurer {
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
  poison_count: number;
  disease_count: number;
}

interface QuickInventoryProps {
  adventurer: Adventurer;
}

export const QuickInventory: React.FC<QuickInventoryProps> = ({ adventurer }) => {
  const inventory = [
    { name: "Oil", count: adventurer.oil_count },
    { name: "Food", count: adventurer.food_count },
    { name: "Picks", count: adventurer.picks_count },
    { name: "Keys", count: adventurer.keys_count },
    { name: "Levers", count: adventurer.levers_count },
    { name: "Poison", count: adventurer.poison_count },
    { name: "Disease", count: adventurer.disease_count },
  ];

  return (
    <div className="gameplay-panel inventory-panel">
      <h3>Inventory</h3>
      <div className="inventory-list">
        {inventory.map((item) => (
          <div key={item.name} className="inventory-row">
            <span className="inv-name">{item.name}</span>
            <span className="inv-count">{item.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
