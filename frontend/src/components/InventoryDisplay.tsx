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

interface InvSlotProps {
  icon: string;
  label: string;
  count: number;
  color: string;
}

const InvSlot: React.FC<InvSlotProps> = ({ icon, label, count, color }) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "6px",
      padding: "14px 8px",
      background: count > 0 ? `${color}10` : "var(--surface-raised)",
      border: `2px solid ${count > 0 ? `${color}40` : "var(--border-light)"}`,
      borderRadius: "10px",
      borderStyle: count > 0 ? "solid" : "dashed",
      transition: "all 0.2s ease",
      minHeight: "80px",
      justifyContent: "center",
    }}
  >
    <span style={{ fontSize: "1.6rem" }}>{icon}</span>
    <span
      style={{
        fontSize: "0.7rem",
        textTransform: "uppercase",
        letterSpacing: "0.5px",
        fontWeight: 600,
        color: "var(--text-secondary)",
      }}
    >
      {label}
    </span>
    <span
      style={{
        fontSize: "1.1rem",
        fontWeight: 700,
        color: count > 0 ? color : "var(--text-secondary)",
        fontFamily: "var(--mono)",
      }}
    >
      {count > 0 ? count : "—"}
    </span>
  </div>
);

export const InventoryDisplay: React.FC<InventoryDisplayProps> = ({
  inventory,
}) => {
  return (
    <div
      className="inventory-section"
      style={{
        background: "var(--surface)",
        borderRadius: "12px",
        border: "1px solid var(--border-light)",
        padding: "20px",
        boxShadow: "var(--shadow)",
      }}
    >
      <h3
        style={{
          margin: "0 0 16px",
          fontSize: "0.85rem",
          textTransform: "uppercase",
          letterSpacing: "1.5px",
          color: "var(--accent)",
          fontWeight: 700,
          borderBottom: "1px solid var(--border-light)",
          paddingBottom: "10px",
        }}
      >
        Inventory
      </h3>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))",
          gap: "10px",
        }}
      >
        <InvSlot
          icon="🛢️"
          label="Oil"
          count={inventory.oil_count}
          color="#8b4513"
        />
        <InvSlot
          icon="🍖"
          label="Food"
          count={inventory.food_count}
          color="#d2691e"
        />
        <InvSlot
          icon="⛏️"
          label="Picks"
          count={inventory.picks_count}
          color="#696969"
        />
        <InvSlot
          icon="🗝️"
          label="Keys"
          count={inventory.keys_count}
          color="#daa520"
        />
        <InvSlot
          icon="🔧"
          label="Levers"
          count={inventory.levers_count}
          color="#708090"
        />
        <InvSlot
          icon="☠️"
          label="Poison"
          count={inventory.poison_count}
          color="#556b2f"
        />
        <InvSlot
          icon="🦠"
          label="Disease"
          count={inventory.disease_count}
          color="#8b008b"
        />
      </div>
    </div>
  );
};
