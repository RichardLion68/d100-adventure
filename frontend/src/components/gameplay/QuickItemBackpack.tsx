import React from "react";

interface ItemBackpackSlot {
  id: string;
  slot: number;
  item_template_id: number;
  item_name: string;
  quantity: number;
  gold_value: number;
}

interface QuickItemBackpackProps {
  slots: ItemBackpackSlot[];
}

export const QuickItemBackpack: React.FC<QuickItemBackpackProps> = ({ slots }) => {
  const itemBySlot = (slot: number) => slots.find((s) => s.slot === slot) ?? null;
  const occupiedCount = slots.length;

  return (
    <div className="gameplay-panel">
      <h3>Item Backpack</h3>
      <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)", marginBottom: "6px" }}>
        {occupiedCount}/15 slots used
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
        {Array.from({ length: 15 }, (_, i) => i + 1).map((slot) => {
          const item = itemBySlot(slot);
          return (
            <div
              key={slot}
              style={{
                display: "grid",
                gridTemplateColumns: "20px 1fr auto",
                gap: "6px",
                alignItems: "center",
                padding: "4px 6px",
                borderRadius: "4px",
                background: item ? "var(--surface-raised)" : "transparent",
                borderBottom: "1px solid var(--border-light)",
                fontSize: "0.78rem",
                minHeight: "26px",
              }}
            >
              <span style={{ color: "var(--text-secondary)", fontFamily: "var(--mono)", fontWeight: 700, fontSize: "0.68rem" }}>
                {slot}
              </span>
              <span
                style={{
                  color: item ? "var(--text-h)" : "var(--text-secondary)",
                  fontStyle: item ? "normal" : "italic",
                  fontWeight: item ? 600 : 400,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {item ? item.item_name : "—"}
              </span>
              {item ? (
                <span
                  style={{
                    padding: "1px 6px",
                    borderRadius: "3px",
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    background: "var(--int-bg)",
                    color: "var(--int-color)",
                    fontFamily: "var(--mono)",
                  }}
                >
                  ×{item.quantity}
                </span>
              ) : (
                <span />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
