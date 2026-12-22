import React, { useState } from "react";
import { put } from "../api/client";

export interface SuppliesItem {
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
}

interface SuppliesDisplayProps {
  inventory: SuppliesItem;
  /** When given, each supply gets − / + buttons that save straight to the adventurer. */
  adventurerId?: string;
  onChange?: () => void | Promise<void>;
}

/** Same limits the Adventure Sheet enforces. */
const MAX: Record<keyof SuppliesItem, number> = {
  oil_count: 20,
  food_count: 10,
  picks_count: 20,
  keys_count: 10,
  levers_count: 10,
};

interface SuppliesSlotProps {
  icon: string;
  label: string;
  count: number;
  color: string;
  max: number;
  onAdjust?: (delta: number) => void;
}

const stepButton = (disabled: boolean): React.CSSProperties => ({
  width: "20px",
  height: "20px",
  padding: 0,
  lineHeight: 1,
  fontSize: "0.85rem",
  fontWeight: 700,
  borderRadius: "4px",
  border: "1px solid var(--border-light)",
  background: "var(--surface)",
  color: "var(--text-h)",
  cursor: disabled ? "not-allowed" : "pointer",
  opacity: disabled ? 0.35 : 1,
});

const SuppliesSlot: React.FC<SuppliesSlotProps> = ({
  icon,
  label,
  count,
  color,
  max,
  onAdjust,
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
    {onAdjust && (
      <div style={{ display: "flex", gap: "4px", marginTop: "2px" }}>
        <button
          aria-label={`Decrease ${label}`}
          disabled={count <= 0}
          onClick={() => onAdjust(-1)}
          style={stepButton(count <= 0)}
        >
          −
        </button>
        <button
          aria-label={`Increase ${label}`}
          disabled={count >= max}
          onClick={() => onAdjust(1)}
          style={stepButton(count >= max)}
        >
          +
        </button>
      </div>
    )}
  </div>
);

export const SuppliesDisplay: React.FC<SuppliesDisplayProps> = ({
  inventory,
  adventurerId,
  onChange,
}) => {
  const [saving, setSaving] = useState(false);

  const adjust = (field: keyof SuppliesItem) =>
    adventurerId
      ? async (delta: number) => {
          if (saving) return;
          const next = Math.min(MAX[field], Math.max(0, inventory[field] + delta));
          if (next === inventory[field]) return;
          setSaving(true);
          try {
            await put(`/adventurers/${adventurerId}`, { [field]: next });
            await onChange?.();
          } catch {
            // leave the count as it was
          } finally {
            setSaving(false);
          }
        }
      : undefined;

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
          max={MAX.oil_count}
          onAdjust={adjust("oil_count")}
          color="#8b4513"
        />
        <SuppliesSlot
          icon="🍖"
          label="Food"
          count={inventory.food_count}
          max={MAX.food_count}
          onAdjust={adjust("food_count")}
          color="#d2691e"
        />
        <SuppliesSlot
          icon="⛏️"
          label="Picks"
          count={inventory.picks_count}
          max={MAX.picks_count}
          onAdjust={adjust("picks_count")}
          color="#696969"
        />
        <SuppliesSlot
          icon="🗝️"
          label="Keys"
          count={inventory.keys_count}
          max={MAX.keys_count}
          onAdjust={adjust("keys_count")}
          color="#daa520"
        />
        <SuppliesSlot
          icon="🔧"
          label="Levers"
          count={inventory.levers_count}
          max={MAX.levers_count}
          onAdjust={adjust("levers_count")}
          color="#708090"
        />
      </div>
    </div>
  );
};
