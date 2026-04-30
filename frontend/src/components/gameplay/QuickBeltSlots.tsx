import React, { useState } from "react";
import { post, del } from "../../api/client";
import type { DragItem } from "../../types/drag-item";

interface BeltItem {
  id: string;
  slot: number;
  item_name: string;
  d10_range: string;
}

interface QuickBeltSlotsProps {
  adventurerId: string;
  beltItems: BeltItem[];
  onRefresh: () => void;
}

export const QuickBeltSlots: React.FC<QuickBeltSlotsProps> = ({
  adventurerId,
  beltItems,
  onRefresh,
}) => {
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const showNotif = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleDrop = async (e: React.DragEvent, slot: number) => {
    e.preventDefault();
    setDragOverSlot(null);

    try {
      const data = JSON.parse(
        e.dataTransfer.getData("application/json"),
      ) as DragItem;

      if (data.itemType !== "item") {
        showNotif("Only regular items can be placed on belt slots.");
        return;
      }

      const existingItem = beltItems.find((b) => b.slot === slot);
      if (existingItem) {
        showNotif("This belt slot is already occupied.");
        return;
      }

      // Add item to belt slot
      await post(`/adventurers/${adventurerId}/belt-items`, {
        slot: slot,
        item_template_id: data.item_template_id,
        item_name: data.name,
      });

      // Remove 1 quantity from backpack slot
      if (data._backpackSlot && data.quantity && data.quantity > 1) {
        // Decrement quantity
        await post(
          `/adventurers/${adventurerId}/item-backpack/${data._backpackSlot}/decrement`,
        );
      } else if (data._backpackSlot) {
        // Remove slot entirely
        await del(
          `/adventurers/${adventurerId}/item-backpack/${data._backpackSlot}`,
        );
      }

      onRefresh();
      showNotif(`Added ${data.name} to belt slot ${slot}`);
    } catch {
      showNotif("Failed to add item to belt.");
    }
  };

  return (
    <div className="gameplay-panel belt-panel">
      <h3>Belt Slots</h3>

      {notification && (
        <div
          style={{
            marginBottom: "8px",
            padding: "6px 8px",
            borderRadius: "4px",
            background: "rgba(234, 179, 8, 0.1)",
            color: "var(--int-color)",
            fontSize: "0.7rem",
            fontWeight: 600,
          }}
        >
          {notification}
        </div>
      )}

      <div className="belt-list">
        {Array.from({ length: 5 }).map((_, i) => {
          const slot = i + 1;
          const item = beltItems.find((b) => b.slot === slot);
          const d10Range = [`1-2`, `3-4`, `5-6`, `7-8`, `9-10`][i];
          const isDragOver = dragOverSlot === slot;

          return (
            <div
              key={slot}
              className="belt-row"
              onDragOver={(e) => {
                e.preventDefault();
                if (!item) {
                  setDragOverSlot(slot);
                }
              }}
              onDragLeave={() => setDragOverSlot(null)}
              onDrop={(e) => handleDrop(e, slot)}
              style={{
                background:
                  isDragOver && !item ? "rgba(234, 179, 8, 0.08)" : undefined,
                border:
                  isDragOver && !item
                    ? "1px dashed var(--int-color)"
                    : undefined,
                transition: "all 0.15s",
              }}
            >
              <span className="belt-slot">{slot}</span>
              <span className="belt-range">{d10Range}</span>
              <span
                className="belt-item"
                style={{
                  fontStyle: !item && isDragOver ? "normal" : undefined,
                  color: !item && isDragOver ? "var(--int-color)" : undefined,
                }}
              >
                {item?.item_name || (isDragOver ? "Drop item here" : "-")}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
