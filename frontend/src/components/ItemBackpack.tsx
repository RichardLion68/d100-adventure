import React, { useState } from "react";
import ItemInfo from "./ItemInfo";
import { post, put, del } from "../api/client";
import { isConsumable } from "../local/consumables";
import { errorText, drinkItem } from "./useItem";

export interface ItemBackpackSlot {
  id: string;
  slot: number;
  item_template_id: number;
  item_name: string;
  quantity: number;
  gold_value: number;
}

// Drag data shape for items from the Items table
export interface ItemDragData {
  id: number; // item_template_id
  name: string;
  gold_value: number;
  itemType: "item";
  slot: number;
  currentQuantity: number;
}

interface ItemBackpackProps {
  adventurerId: string;
  slots: ItemBackpackSlot[];
  onRefresh: () => void;
}

export const ItemBackpack: React.FC<ItemBackpackProps> = ({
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
    const beltId = e.dataTransfer.getData("application/x-belt-item");
    if (beltId) {
      try {
        await post(`/adventurers/${adventurerId}/belt-items/${beltId}/to-item-backpack`, {});
        onRefresh();
      } catch (err) {
        const er = err as { detail?: string; message?: string };
        showNotif(er.detail ?? er.message ?? "Failed to move belt item.");
      }
      return;
    }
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

  const adjustQty = async (slot: number, delta: number, currentQty: number) => {
    const newQty = currentQty + delta;
    if (newQty < 1) {
      await del(`/adventurers/${adventurerId}/item-backpack/${slot}`);
    } else {
      await put(`/adventurers/${adventurerId}/item-backpack/${slot}`, {
        quantity: newQty,
      });
    }
    onRefresh();
  };

  const handleRemove = async (slot: number) => {
    await del(`/adventurers/${adventurerId}/item-backpack/${slot}`);
    onRefresh();
  };

  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const handleUse = async (slot: number) => {
    try {
      setNotice({ text: await drinkItem(adventurerId, { source: "backpack", slot }) });
      onRefresh();
    } catch (err) {
      setNotice({ text: errorText(err, "Could not use that item."), error: true });
    }
  };

  const usedSlots = slots.length;

  return (
    <div
      style={{
        background: "var(--surface)",
        borderRadius: "12px",
        border: isDragOver
          ? "2px dashed var(--accent)"
          : "1px solid var(--border-light)",
        padding: "20px",
        boxShadow: "var(--shadow)",
        transition: "border 0.15s",
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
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
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span>🎒 Item Backpack</span>
        <span
          style={{
            fontSize: "0.7rem",
            color: "var(--text-secondary)",
            textTransform: "none",
            fontWeight: 500,
          }}
        >
          {usedSlots}/15 slots used
        </span>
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

      {notification && (
        <div
          style={{
            marginBottom: "10px",
            padding: "8px 12px",
            borderRadius: "6px",
            background: "rgba(196,30,58,0.1)",
            color: "var(--health)",
            fontSize: "0.8rem",
            fontWeight: 600,
          }}
        >
          {notification}
        </div>
      )}

      {slots.length === 0 ? (
        <div
          style={{
            padding: "32px",
            textAlign: "center",
            color: "var(--text-secondary)",
            fontSize: "0.85rem",
            fontStyle: "italic",
            border: "2px dashed var(--border-light)",
            borderRadius: "8px",
          }}
        >
          {isDragOver ? "Release to add item" : "Drag items here to store them"}
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "0.8rem",
            }}
          >
            <thead>
              <tr
                style={{
                  color: "var(--text-secondary)",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  fontSize: "0.65rem",
                }}
              >
                <th
                  style={{
                    padding: "6px 8px",
                    textAlign: "left",
                    fontWeight: 700,
                  }}
                >
                  Qty
                </th>
                <th
                  style={{
                    padding: "6px 8px",
                    textAlign: "left",
                    fontWeight: 700,
                  }}
                >
                  Item Name
                </th>
                <th
                  style={{
                    padding: "6px 8px",
                    textAlign: "left",
                    fontWeight: 700,
                  }}
                >
                  GP Each
                </th>
                <th
                  style={{
                    padding: "6px 8px",
                    textAlign: "left",
                    fontWeight: 700,
                  }}
                ></th>
              </tr>
            </thead>
            <tbody>
              {slots.map((s) => (
                <tr
                  key={s.id}
                  draggable
                  onDragStart={(e) => {
                    const dragData: ItemDragData = {
                      id: s.item_template_id,
                      name: s.item_name,
                      gold_value: s.gold_value,
                      itemType: "item",
                      slot: s.slot,
                      currentQuantity: s.quantity,
                    };
                    e.dataTransfer.setData(
                      "application/json",
                      JSON.stringify(dragData),
                    );
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  style={{
                    borderTop: "1px solid var(--border-light)",
                    background: "var(--surface-raised)",
                    cursor: "grab",
                  }}
                >
                  <td
                    style={{
                      padding: "8px",
                      fontFamily: "var(--mono)",
                      fontWeight: 700,
                      color: "var(--text-h)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <button
                        onClick={() => adjustQty(s.slot, -1, s.quantity)}
                        style={qtyBtnStyle}
                      >
                        −
                      </button>
                      <span style={{ minWidth: "24px", textAlign: "center" }}>
                        {s.quantity}
                      </span>
                      <button
                        onClick={() => adjustQty(s.slot, 1, s.quantity)}
                        style={qtyBtnStyle}
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td
                    style={{
                      padding: "8px",
                      fontWeight: 600,
                      color: "var(--text-h)",
                    }}
                  >
                    {s.item_name}
                    <ItemInfo name={s.item_name} />
                  </td>
                  <td
                    style={{
                      padding: "8px",
                      color: "var(--gold)",
                      fontFamily: "var(--mono)",
                    }}
                  >
                    {s.gold_value}
                  </td>
                  <td style={{ padding: "8px", whiteSpace: "nowrap" }}>
                    {isConsumable(s.item_name) && (
                      <button
                        onClick={() => handleUse(s.slot)}
                        title="Drink / use"
                        style={{
                          padding: "2px 8px",
                          marginRight: "4px",
                          fontSize: "0.65rem",
                          fontWeight: 700,
                          border: "1px solid var(--accent)",
                          borderRadius: "4px",
                          background: "transparent",
                          color: "var(--accent)",
                          cursor: "pointer",
                        }}
                      >
                        🧪 Drink
                      </button>
                    )}
                    <button
                      onClick={() => handleRemove(s.slot)}
                      style={{
                        padding: "2px 8px",
                        fontSize: "0.65rem",
                        fontWeight: 700,
                        border: "1px solid var(--border)",
                        borderRadius: "4px",
                        background: "transparent",
                        color: "var(--text-secondary)",
                        cursor: "pointer",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = "var(--health)";
                        e.currentTarget.style.borderColor = "var(--health)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = "var(--text-secondary)";
                        e.currentTarget.style.borderColor = "var(--border)";
                      }}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p
        style={{
          margin: "12px 0 0",
          fontSize: "0.7rem",
          color: "var(--text-secondary)",
          fontStyle: "italic",
        }}
      >
        Drag items (potions, food, keys, etc.) here to store them. Up to 15
        unique item types.
      </p>
    </div>
  );
};

const qtyBtnStyle: React.CSSProperties = {
  width: "20px",
  height: "20px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid var(--border)",
  borderRadius: "4px",
  background: "var(--surface)",
  color: "var(--text-secondary)",
  cursor: "pointer",
  fontSize: "0.75rem",
  fontWeight: 700,
  padding: 0,
};
