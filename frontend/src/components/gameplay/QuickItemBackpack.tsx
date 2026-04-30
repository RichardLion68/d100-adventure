import React, { useState } from "react";
import { post } from "../../api/client";
import type { DragItem } from "../../types/drag-item";

interface ItemBackpackSlot {
  id: string;
  slot: number;
  item_template_id: number;
  item_name: string;
  quantity: number;
  gold_value: number;
}

interface ItemDragData {
  id: number;
  name: string;
  gold_value: number;
  itemType: "item";
}

interface QuickItemBackpackProps {
  adventurerId: string;
  slots: ItemBackpackSlot[];
  onRefresh: () => void;
}

export const QuickItemBackpack: React.FC<QuickItemBackpackProps> = ({
  adventurerId,
  slots,
  onRefresh,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const showNotif = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    try {
      const data = JSON.parse(
        e.dataTransfer.getData("application/json"),
      ) as ItemDragData;
      if (data.itemType !== "item") {
        showNotif("Only non-equipment items can be stored here.");
        return;
      }
      await post(`/adventurers/${adventurerId}/item-backpack`, {
        item_template_id: data.id,
        quantity: 1,
      });
      onRefresh();
    } catch {
      showNotif("Failed to add item to backpack.");
    }
  };

  const itemBySlot = (slot: number) =>
    slots.find((s) => s.slot === slot) ?? null;
  const occupiedCount = slots.length;

  return (
    <div
      className="gameplay-panel"
      style={{
        border: isDragOver ? "2px dashed var(--int-color)" : undefined,
        transition: "border 0.15s",
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
    >
      <h3>Item Backpack</h3>
      <div
        style={{
          fontSize: "0.72rem",
          color: "var(--text-secondary)",
          marginBottom: "6px",
        }}
      >
        {occupiedCount}/15 slots used
      </div>

      {notification && (
        <div
          style={{
            marginBottom: "8px",
            padding: "6px 8px",
            borderRadius: "4px",
            background: "rgba(196,30,58,0.1)",
            color: "var(--health)",
            fontSize: "0.7rem",
            fontWeight: 600,
          }}
        >
          {notification}
        </div>
      )}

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
                background: item
                  ? "var(--surface-raised)"
                  : isDragOver
                    ? "rgba(234, 179, 8, 0.05)"
                    : "transparent",
                borderBottom: "1px solid var(--border-light)",
                fontSize: "0.78rem",
                minHeight: "26px",
              }}
            >
              <span
                style={{
                  color: "var(--text-secondary)",
                  fontFamily: "var(--mono)",
                  fontWeight: 700,
                  fontSize: "0.68rem",
                }}
              >
                {slot}
              </span>
              <span
                draggable={!!item}
                onDragStart={(e) => {
                  if (item) {
                    const dragData: DragItem = {
                      itemType: "item",
                      item_template_id: item.item_template_id,
                      name: item.item_name,
                      gold_value: item.gold_value,
                      quantity: item.quantity,
                      _backpackSlot: item.slot,
                    } as DragItem;
                    e.dataTransfer.setData(
                      "application/json",
                      JSON.stringify(dragData),
                    );
                    e.dataTransfer.effectAllowed = "move";
                  }
                }}
                style={{
                  color: item
                    ? "var(--text-h)"
                    : isDragOver
                      ? "var(--int-color)"
                      : "var(--text-secondary)",
                  fontStyle: item ? "normal" : "italic",
                  fontWeight: item ? 600 : 400,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  cursor: item ? "grab" : "default",
                  userSelect: item ? "none" : "auto",
                }}
              >
                {item ? item.item_name : isDragOver ? "Drop item here" : "—"}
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
