import React, { useState } from "react";
import ItemInfo from "./ItemInfo";
import { post, put, del } from "../api/client";
import { isConsumable } from "../local/consumables";
import { errorText, drinkItem } from "./useItem";

interface BeltItem {
  id: string;
  slot: number;
  item_name: string;
  d10_range: string;
}

interface BeltSectionProps {
  beltItems: BeltItem[];
  adventurerId: string;
  onBeltChange?: () => void;
}

const D10_RANGES = ["1–2", "3–4", "5–6", "7–8", "9–10"];

export const BeltSection: React.FC<BeltSectionProps> = ({
  beltItems,
  adventurerId,
  onBeltChange,
}) => {
  const [itemInput, setItemInput] = useState("");
  const [selectedSlot, setSelectedSlot] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const handleUse = async (itemId: string) => {
    try {
      setNotice({ text: await drinkItem(adventurerId, { source: "belt", belt_item_id: itemId }) });
      onBeltChange?.();
    } catch (err) {
      setNotice({ text: errorText(err, "Could not use that item."), error: true });
    }
  };

  const handleAddItem = async () => {
    if (!itemInput.trim()) return;

    setIsAdding(true);
    try {
      await post(`/adventurers/${adventurerId}/belt-items`, {
        slot: selectedSlot,
        item_name: itemInput,
      });
      setItemInput("");
      onBeltChange?.();
    } catch (error) {
      console.error("Error adding belt item:", error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    try {
      await del(`/adventurers/${adventurerId}/belt-items/${itemId}`);
      onBeltChange?.();
    } catch (error) {
      console.error("Error removing belt item:", error);
    }
  };

  const handleMoveItem = async (itemId: string, newSlot: number) => {
    setIsMoving(true);
    try {
      await put(`/adventurers/${adventurerId}/belt-items/${itemId}`, {
        slot: newSlot,
      });
      onBeltChange?.();
    } catch (error) {
      console.error("Error moving belt item:", error);
    } finally {
      setIsMoving(false);
    }
  };

  const handleDragStart = (e: React.DragEvent, item: BeltItem) => {
    e.dataTransfer.setData("text/plain", item.id);
    e.dataTransfer.setData("application/x-belt-item", item.id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, slot: number) => {
    e.preventDefault();
    const itemInSlot = beltItems.find((b) => b.slot === slot);
    if (!itemInSlot) {
      setDragOverSlot(slot);
      e.dataTransfer.dropEffect = "move";
    }
  };

  const handleDragLeave = () => {
    setDragOverSlot(null);
  };

  const handleDrop = async (e: React.DragEvent, slot: number) => {
    e.preventDefault();
    setDragOverSlot(null);
    const itemInSlot = beltItems.find((b) => b.slot === slot);

    if (itemInSlot) {
      return;
    }

    // First check if we're dropping an item from Item Backpack (JSON format)
    const jsonData = e.dataTransfer.getData("application/json");
    if (jsonData) {
      try {
        const data = JSON.parse(jsonData);
        if (data.itemType === "item") {
          // Add new item to belt from backpack
          setIsAdding(true);
          await post(`/adventurers/${adventurerId}/belt-items`, {
            slot: slot,
            item_name: data.name,
          });
          const newQty = data.currentQuantity - 1;
          if (newQty < 1) {
            await del(`/adventurers/${adventurerId}/item-backpack/${data.slot}`);
          } else {
            await put(`/adventurers/${adventurerId}/item-backpack/${data.slot}`, {
              quantity: newQty,
            });
          }
          onBeltChange?.();
          setIsAdding(false);
          return;
        }
      } catch (error) {
        console.error("Error parsing drag data:", error);
      }
    }

    // Otherwise check for moving existing belt item (plain text format)
    const itemId = e.dataTransfer.getData("text/plain");
    if (itemId) {
      handleMoveItem(itemId, slot);
    }
  };

  return (
    <div
      className="belt-section"
      style={{
        background: "var(--surface)",
        borderRadius: "12px",
        border: "1px solid var(--border-light)",
        padding: "20px",
        boxShadow: "var(--shadow)",
        opacity: isMoving ? 0.6 : 1,
        transition: "opacity 0.2s ease",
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
        Belt Slots
      </h3>
      {notice && (
        <div
          role="status"
          style={{
            margin: "0 0 12px",
            padding: "8px 12px",
            borderRadius: "6px",
            fontSize: "0.85rem",
            background: notice.error ? "var(--health-bg)" : "rgba(34,197,94,0.15)",
            color: notice.error ? "var(--health)" : "var(--text-h)",
          }}
        >
          {notice.text}
        </div>
      )}

      {/* Belt visualization */}
      <div
        style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        {Array.from({ length: 5 }).map((_, i) => {
          const slot = i + 1;
          const item = beltItems.find((b) => b.slot === slot);
          const d10Range = D10_RANGES[i];
          const isDragOver = dragOverSlot === slot && !item;

          return (
            <div
              key={slot}
              draggable={!!item}
              onDragStart={(e) => item && handleDragStart(e, item)}
              onDragOver={(e) => handleDragOver(e, slot)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, slot)}
              style={{
                flex: 1,
                minWidth: "140px",
                background: item
                  ? "var(--surface-raised)"
                  : isDragOver
                    ? "var(--surface-raised)"
                    : "transparent",
                border: `2px solid ${
                  isDragOver
                    ? "var(--accent)"
                    : item
                      ? "var(--border)"
                      : "var(--border-light)"
                }`,
                borderRadius: "10px",
                padding: "14px",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                borderStyle: item ? "solid" : isDragOver ? "solid" : "dashed",
                transition: "all 0.2s ease",
                position: "relative",
                overflow: "hidden",
                cursor: item ? "grab" : "default",
              }}
            >
              {/* Top accent */}
              {item && (
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    height: "3px",
                    background: "var(--accent)",
                  }}
                />
              )}

              {/* Slot header */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    color: "var(--text-secondary)",
                  }}
                >
                  Slot {slot}
                </span>
                <span
                  style={{
                    fontSize: "0.65rem",
                    padding: "2px 6px",
                    borderRadius: "4px",
                    background: "var(--surface-raised)",
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                    fontFamily: "var(--mono)",
                  }}
                >
                  {d10Range}
                </span>
              </div>

              {/* Item content */}
              {item ? (
                <>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: "0.9rem",
                      color: "var(--text-h)",
                      lineHeight: 1.3,
                    }}
                  >
                    {item.item_name}
                    <ItemInfo name={item.item_name} />
                  </div>
                  {isConsumable(item.item_name) && (
                    <button
                      onClick={() => handleUse(item.id)}
                      style={{
                        marginTop: "4px",
                        padding: "4px 10px",
                        background: "transparent",
                        border: "1px solid var(--accent)",
                        borderRadius: "4px",
                        color: "var(--accent)",
                        fontSize: "0.7rem",
                        fontWeight: 600,
                        cursor: "pointer",
                        alignSelf: "flex-start",
                      }}
                    >
                      🧪 Drink
                    </button>
                  )}
                  <button
                    onClick={() => handleRemoveItem(item.id)}
                    style={{
                      marginTop: "4px",
                      padding: "4px 10px",
                      background: "transparent",
                      border: "1px solid var(--health)",
                      borderRadius: "4px",
                      color: "var(--health)",
                      fontSize: "0.7rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                      alignSelf: "flex-start",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "var(--health-bg)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                    }}
                  >
                    Remove
                  </button>
                </>
              ) : (
                <div
                  style={{
                    fontStyle: "italic",
                    color: isDragOver
                      ? "var(--accent)"
                      : "var(--text-secondary)",
                    fontSize: "0.85rem",
                    textAlign: "center",
                    padding: "8px 0",
                    fontWeight: isDragOver ? 700 : 400,
                  }}
                >
                  {isDragOver ? "Drop here" : "Empty"}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add item form */}
      <div
        style={{
          padding: "14px",
          background: "var(--surface-raised)",
          borderRadius: "8px",
          border: "1px solid var(--border-light)",
        }}
      >
        <div
          style={{
            fontSize: "0.75rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.5px",
            color: "var(--text-secondary)",
            marginBottom: "10px",
          }}
        >
          Add Item to Belt
        </div>
        <div
          style={{
            display: "flex",
            gap: "8px",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <select
            value={selectedSlot}
            onChange={(e) => setSelectedSlot(parseInt(e.target.value))}
            style={{
              padding: "8px 12px",
              border: "1px solid var(--border-light)",
              borderRadius: "6px",
              fontSize: "0.85rem",
              background: "var(--surface)",
              color: "var(--text)",
              cursor: "pointer",
            }}
          >
            {Array.from({ length: 5 }).map((_, i) => {
              const slot = i + 1;
              const occupied = beltItems.find((b) => b.slot === slot);
              return (
                <option key={slot} value={slot}>
                  Slot {slot} {occupied ? "(Occupied)" : ""}
                </option>
              );
            })}
          </select>
          <input
            type="text"
            value={itemInput}
            onChange={(e) => setItemInput(e.target.value)}
            placeholder="Item name"
            onKeyPress={(e) => e.key === "Enter" && handleAddItem()}
            style={{
              flex: 1,
              minWidth: "150px",
              padding: "8px 12px",
              border: "1px solid var(--border-light)",
              borderRadius: "6px",
              fontSize: "0.85rem",
              background: "var(--surface)",
              color: "var(--text)",
            }}
          />
          <button
            onClick={handleAddItem}
            disabled={isAdding || !itemInput.trim()}
            style={{
              padding: "8px 18px",
              background:
                isAdding || !itemInput.trim()
                  ? "var(--border-light)"
                  : "var(--accent)",
              color:
                isAdding || !itemInput.trim()
                  ? "var(--text-secondary)"
                  : "white",
              border: "none",
              borderRadius: "6px",
              cursor: isAdding || !itemInput.trim() ? "not-allowed" : "pointer",
              fontSize: "0.85rem",
              fontWeight: 700,
              transition: "all 0.2s ease",
            }}
          >
            {isAdding ? "Adding..." : "Add"}
          </button>
        </div>
      </div>
    </div>
  );
};
