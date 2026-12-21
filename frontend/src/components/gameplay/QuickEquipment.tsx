import React, { useState, useCallback } from "react";
import { post, del } from "../../api/client";
import type { DragItem } from "../../types/drag-item";

interface EquippedItem {
  name: string;
  as_value?: number;
  damage_modifier?: number;
}

interface Adventurer {
  id: string;
  armor_head?: EquippedItem;
  armor_back?: EquippedItem;
  armor_torso?: EquippedItem;
  armor_arms?: EquippedItem;
  armor_hands?: EquippedItem;
  armor_main_hand?: EquippedItem;
  armor_off_hand?: EquippedItem;
  armor_waist?: EquippedItem;
  armor_legs?: EquippedItem;
  armor_feet?: EquippedItem;
}

interface QuickEquipmentProps {
  adventurer: Adventurer;
  draggedItem?: DragItem | null;
  onEquip?: (itemName: string, slotLabel: string, itemType?: string) => void;
}

const slots = [
  { key: "armor_head", label: "Head" },
  { key: "armor_back", label: "Back" },
  { key: "armor_torso", label: "Torso" },
  { key: "armor_arms", label: "Arms" },
  { key: "armor_hands", label: "Hands" },
  { key: "armor_main_hand", label: "Main Hand" },
  { key: "armor_off_hand", label: "Off Hand" },
  { key: "armor_waist", label: "Waist" },
  { key: "armor_legs", label: "Legs" },
  { key: "armor_feet", label: "Feet" },
];

export const QuickEquipment: React.FC<QuickEquipmentProps> = ({
  adventurer,
  draggedItem,
  onEquip,
}) => {
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [equipError, setEquipError] = useState<string | null>(null);

  const validateDrop = useCallback(
    (item: DragItem, slotLabel: string): boolean => {
      // Must match item's designated slot
      if (item.slot !== slotLabel) return false;

      // Shield restriction
      if (item.as_type === "shield" && slotLabel !== "Off Hand") return false;

      // Two-handed weapon restriction
      if (item.as_type === "weapon" && item.hands === "two") {
        if (slotLabel !== "Main Hand") return false;
        if (adventurer.armor_off_hand?.name) return false;
      }

      return true;
    },
    [adventurer],
  );

  const isValidDropTarget = useCallback(
    (slotLabel: string): boolean => {
      if (!draggedItem) return false;
      return validateDrop(draggedItem, slotLabel);
    },
    [draggedItem, validateDrop],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, slotLabel: string) => {
      e.preventDefault();
      e.stopPropagation();
      if (draggedItem && validateDrop(draggedItem, slotLabel)) {
        e.dataTransfer.dropEffect = "move";
      } else {
        e.dataTransfer.dropEffect = "none";
      }
      setDragOverSlot(slotLabel);
    },
    [draggedItem, validateDrop],
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOverSlot(null);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent, slotLabel: string) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOverSlot(null);
      setEquipError(null);

      try {
        const data = e.dataTransfer.getData("application/json");
        const item: DragItem = JSON.parse(data);

        if (!validateDrop(item, slotLabel)) {
          setEquipError(`Cannot equip ${item.name} to ${slotLabel}`);
          setTimeout(() => setEquipError(null), 3000);
          return;
        }

        const payload: Record<string, unknown> = {
          slot: slotLabel,
        };

        if (item.itemType === "weapon") {
          payload.weapon_id = item.id;
        } else {
          payload.armor_id = item.id;
        }

        // Include damage tracks if present on the item
        if (item.damage_tracks !== undefined) {
          payload.damage_tracks = item.damage_tracks;
        }

        const mods = (item as { mods?: unknown }).mods;
        if (mods) payload.mods = mods;
        await post(`/adventurers/${adventurer.id}/equip`, payload);

        // Remove from backpack if dragged from there
        if (item._backpackSlot) {
          await del(
            `/adventurers/${adventurer.id}/equipment-backpack/${item._backpackSlot}`,
          );
        }

        onEquip?.(item.name, slotLabel, item.itemType);
      } catch (err: unknown) {
        const apiErr = err as { detail?: string; message?: string };
        setEquipError(
          apiErr.detail ?? apiErr.message ?? "Failed to equip item",
        );
        setTimeout(() => setEquipError(null), 3000);
      }
    },
    [adventurer, validateDrop, onEquip],
  );

  return (
    <div className="gameplay-panel equipment-panel">
      <h3>Equipment</h3>
      {equipError && (
        <div
          className="dice-error"
          style={{ marginBottom: "0.5rem", fontSize: "0.8rem" }}
        >
          {equipError}
        </div>
      )}
      <div className="equipment-list">
        {slots.map((slot) => {
          const item = adventurer[slot.key as keyof Adventurer] as
            | EquippedItem
            | undefined;
          const isDragOver = dragOverSlot === slot.label;
          const isValid = isValidDropTarget(slot.label);

          return (
            <div
              key={slot.key}
              className="equipment-row"
              onDragOver={(e) => handleDragOver(e, slot.label)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, slot.label)}
              style={{
                backgroundColor: isDragOver
                  ? isValid
                    ? "rgba(46, 125, 50, 0.12)"
                    : "rgba(196, 30, 58, 0.12)"
                  : undefined,
                outline: isDragOver
                  ? isValid
                    ? "2px dashed var(--dex-color)"
                    : "2px dashed var(--health)"
                  : "2px solid transparent",
                outlineOffset: "-2px",
                borderRadius: "4px",
                transition: "background-color 0.15s ease, outline 0.15s ease",
                cursor: draggedItem
                  ? isValid
                    ? "copy"
                    : "not-allowed"
                  : undefined,
              }}
              title={
                draggedItem && !isValid
                  ? `Cannot equip ${draggedItem.name} (${draggedItem.slot}) to ${slot.label}`
                  : undefined
              }
            >
              <span className="eq-location">{slot.label}</span>
              <span className="eq-name">{item?.name || "—"}</span>
              {item?.damage_modifier && (
                <span className="eq-dmg">DMG: {item.damage_modifier}</span>
              )}
              {item?.as_value && (
                <span className="eq-def">Def: {item.as_value}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
