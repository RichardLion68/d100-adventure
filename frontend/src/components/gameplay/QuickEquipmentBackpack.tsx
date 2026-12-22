import React, { useState } from "react";
import { post, del } from "../../api/client";

interface EquipmentBackpackItem {
  id: string;
  slot: number;
  name: string;
  item_category: string;
  damage_modifier: number;
  as_value: number;
  mods?: unknown;
  mods_text?: string;
  damage_tracks: number;
  armor_slot?: string;
}

interface QuickEquipmentBackpackProps {
  adventurerId: string;
  items: EquipmentBackpackItem[];
  onRefresh: () => void;
  onEquip?: (itemName: string, slotLabel: string, itemType?: string) => void;
}

const TYPE_LABEL: Record<string, string> = {
  weapon: "W",
  shield: "S",
  armor: "A",
};
const TYPE_COLOR: Record<string, string> = {
  weapon: "var(--str-color)",
  shield: "var(--dex-color)",
  armor: "var(--dex-color)",
};
const TYPE_BG: Record<string, string> = {
  weapon: "var(--str-bg)",
  shield: "var(--dex-bg)",
  armor: "var(--dex-bg)",
};

const INTERNAL_DRAG_TYPE = "application/x-backpack-slot";

export const QuickEquipmentBackpack: React.FC<QuickEquipmentBackpackProps> = ({
  adventurerId,
  items,
  onRefresh,
  onEquip,
}) => {
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [internalDragSlot, setInternalDragSlot] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const itemBySlot = (slot: number) =>
    items.find((i) => i.slot === slot) ?? null;

  const showError = (msg: string) => {
    setError(msg);
    setTimeout(() => setError(null), 3000);
  };

  const handleRowDragStart = (e: React.DragEvent, slot: number) => {
    setInternalDragSlot(slot);
    e.dataTransfer.setData(INTERNAL_DRAG_TYPE, String(slot));
    const item = itemBySlot(slot)!;

    // Create DragItem format expected by equipment slots
    const dragItem = {
      ...item,
      slot:
        item.armor_slot ||
        (item.item_category === "weapon" ? "Main Hand" : item.item_category),
      as_type: item.item_category === "weapon" ? "weapon" : "armor",
      itemType: item.item_category === "weapon" ? "weapon" : "armor",
      hands: "one", // Default to one-handed for backpack items
      _backpackSlot: slot,
    };

    e.dataTransfer.setData("application/json", JSON.stringify(dragItem));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleRowDragEnd = () => {
    setInternalDragSlot(null);
    setDragOverSlot(null);
  };

  const handleDrop = async (e: React.DragEvent, targetSlot: number) => {
    e.preventDefault();
    setDragOverSlot(null);

    const fromSlotRaw = e.dataTransfer.getData(INTERNAL_DRAG_TYPE);
    const isInternal = fromSlotRaw !== "";

    if (isInternal) {
      const fromSlot = Number(fromSlotRaw);
      if (fromSlot === targetSlot) return;
      try {
        await post(`/adventurers/${adventurerId}/equipment-backpack/reorder`, {
          from_slot: fromSlot,
          to_slot: targetSlot,
        });
        onRefresh();
      } catch {
        showError("Failed to move item.");
      }
      return;
    }

    // External drop from Equipment & Armor section
    if (itemBySlot(targetSlot)) {
      showError(`Slot ${targetSlot} is already occupied.`);
      return;
    }
    try {
      const data = JSON.parse(e.dataTransfer.getData("application/json"));
      if (data.itemType === "item") {
        // From the Item Backpack: only weapons and armor can move over
        await post(`/adventurers/${adventurerId}/item-backpack/${data.slot}/to-equipment`, {
          equipment_slot: targetSlot,
        });
        onRefresh();
        return;
      }
      const body: Record<string, unknown> = { slot: targetSlot };
      if (data.as_type === "weapon") {
        body.weapon_template_id = data.id;
      } else {
        body.armor_template_id = data.id;
      }
      // Preserve damage tracks when moving item to backpack
      if (data.damage_tracks !== undefined) {
        body.damage_tracks = data.damage_tracks;
      }
      if (data.mods) body.mods = data.mods;
      await post(`/adventurers/${adventurerId}/equipment-backpack`, body);
      if (data._equippedSlot) {
        await del(
          `/adventurers/${adventurerId}/equipment/${encodeURIComponent(data._equippedSlot)}`,
        );
      }
      onRefresh();
      onEquip?.(data.name, `Backpack Slot ${targetSlot}`, data.as_type);
    } catch (err) {
      const e = err as { detail?: string };
      showError(e.detail ?? "Failed to add item to backpack.");
    }
  };

  return (
    <div className="gameplay-panel">
      <h3>Equipment Backpack</h3>
      <div
        style={{
          fontSize: "0.72rem",
          color: "var(--text-secondary)",
          marginBottom: "6px",
        }}
      >
        {items.length}/10 slots used
      </div>

      {error && (
        <div
          style={{
            marginBottom: "6px",
            padding: "5px 8px",
            borderRadius: "4px",
            background: "rgba(196,30,58,0.1)",
            color: "var(--health)",
            fontSize: "0.75rem",
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((slot) => {
          const item = itemBySlot(slot);
          const isOver = dragOverSlot === slot;
          const isDraggingThis = internalDragSlot === slot;
          const showSwap =
            isOver &&
            internalDragSlot !== null &&
            internalDragSlot !== slot &&
            !!item;
          const showDrop = isOver && !showSwap;

          return (
            <div
              key={slot}
              draggable={!!item}
              onDragStart={
                item ? (e) => handleRowDragStart(e, slot) : undefined
              }
              onDragEnd={handleRowDragEnd}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverSlot(slot);
              }}
              onDragLeave={() => setDragOverSlot(null)}
              onDrop={(e) => handleDrop(e, slot)}
              style={{
                display: "grid",
                gridTemplateColumns: "20px 1fr auto auto",
                gap: "6px",
                alignItems: "center",
                padding: "4px 6px",
                borderRadius: "4px",
                background: isOver
                  ? showSwap
                    ? "rgba(99,102,241,0.1)"
                    : "var(--accent-bg)"
                  : item
                    ? "var(--surface-raised)"
                    : "transparent",
                outline: isOver
                  ? showSwap
                    ? "2px dashed #6366f1"
                    : "2px dashed var(--accent)"
                  : "none",
                borderBottom: "1px solid var(--border-light)",
                fontSize: "0.78rem",
                minHeight: "26px",
                opacity: isDraggingThis ? 0.4 : 1,
                cursor: item ? "grab" : "default",
                transition: "background 0.12s",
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
                style={{
                  color: item ? "var(--text-h)" : "var(--text-secondary)",
                  fontStyle: item ? "normal" : "italic",
                  fontWeight: item ? 600 : 400,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {item ? item.name : showDrop ? "Drop here" : "—"}
                {item?.mods_text ? ` (${item.mods_text})` : ""}
                {showSwap && (
                  <span
                    style={{
                      marginLeft: "5px",
                      fontSize: "0.62rem",
                      color: "#6366f1",
                      fontWeight: 700,
                    }}
                  >
                    ↔ Swap
                  </span>
                )}
              </span>
              {item ? (
                <>
                  <span
                    style={{
                      padding: "1px 5px",
                      borderRadius: "3px",
                      fontSize: "0.62rem",
                      fontWeight: 700,
                      background:
                        TYPE_BG[item.item_category] ?? "var(--surface-raised)",
                      color:
                        TYPE_COLOR[item.item_category] ??
                        "var(--text-secondary)",
                      textTransform: "uppercase",
                    }}
                  >
                    {TYPE_LABEL[item.item_category] ?? "?"}
                  </span>
                  <span
                    style={{
                      fontFamily: "var(--mono)",
                      fontWeight: 700,
                      color:
                        item.item_category === "weapon"
                          ? "var(--str-color)"
                          : "var(--dex-color)",
                      fontSize: "0.72rem",
                    }}
                  >
                    {item.item_category === "weapon"
                      ? `+${item.damage_modifier}`
                      : item.as_value}
                  </span>
                </>
              ) : (
                <>
                  <span />
                  <span />
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
