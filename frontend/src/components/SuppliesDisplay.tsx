import React from "react";

export interface SuppliesItem {
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
}

interface SuppliesDisplayProps {
  inventory: SuppliesItem;
}

interface SuppliesSlotProps {
  icon: string;
  label: string;
  count: number;
  color: string;
}

const SuppliesSlot: React.FC<SuppliesSlotProps> = ({
  icon,
  label,
  count,
  color,
}) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "3px",
      padding: "8px 4px",
      background: count > 0 ? `${color}10` : "var(--surface-raised)",
      border: `1.5px solid ${count > 0 ? `${color}40` : "var(--border-light)"}`,
      borderRadius: "8px",
      borderStyle: count > 0 ? "solid" : "dashed",
      transition: "all 0.2s ease",
      minHeight: "56px",
      justifyContent: "center",
    }}
  >
    <span style={{ fontSize: "1.2rem", lineHeight: 1 }}>{icon}</span>
    <span
      style={{
        fontSize: "0.6rem",
        textTransform: "uppercase",
        letterSpacing: "0.3px",
        fontWeight: 600,
        color: "var(--text-secondary)",
        lineHeight: 1,
      }}
    >
      {label}
    </span>
    <span
      style={{
        fontSize: "0.9rem",
        fontWeight: 700,
        color: count > 0 ? color : "var(--text-secondary)",
        fontFamily: "var(--mono)",
        lineHeight: 1,
      }}
    >
      {count > 0 ? count : "—"}
    </span>
  </div>
);

export const SuppliesDisplay: React.FC<SuppliesDisplayProps> = ({
  inventory,
}) => {
  return (
    <div
      className="supplies-section"
      style={{
        background: "var(--surface)",
        borderRadius: "12px",
        border: "1px solid var(--border-light)",
        padding: "12px",
        boxShadow: "var(--shadow)",
      }}
    >
      <h3
        style={{
          margin: "0 0 10px",
          fontSize: "0.75rem",
          textTransform: "uppercase",
          letterSpacing: "1px",
          color: "var(--accent)",
          fontWeight: 700,
          borderBottom: "1px solid var(--border-light)",
          paddingBottom: "6px",
        }}
      >
        Supplies
      </h3>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          gap: "6px",
        }}
      >
        <SuppliesSlot
          icon="🛢️"
          label="Oil"
          count={inventory.oil_count}
          color="#8b4513"
        />
        <SuppliesSlot
          icon="🍖"
          label="Food"
          count={inventory.food_count}
          color="#d2691e"
        />
        <SuppliesSlot
          icon="⛏️"
          label="Picks"
          count={inventory.picks_count}
          color="#696969"
        />
        <SuppliesSlot
          icon="🗝️"
          label="Keys"
          count={inventory.keys_count}
          color="#daa520"
        />
        <SuppliesSlot
          icon="🔧"
          label="Levers"
          count={inventory.levers_count}
          color="#708090"
        />
      </div>
    </div>
  );
};
