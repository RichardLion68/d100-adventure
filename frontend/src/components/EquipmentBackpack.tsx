import React, { useState } from "react";
import ItemInfo from "./ItemInfo";
import { post, del } from "../api/client";
import StarRating from "./StarRating";

export interface EquipmentBackpackItem {
  id: string;
  slot: number;
  name: string;
  item_category: string; // "armor", "shield", "weapon"
  armor_template_id?: number;
  weapon_template_id?: number;
  damage_modifier: number;
  as_value: number;
  mods?: unknown;
  mods_text?: string;
  gold_cost: number;
  fix_cost: number;
  damage_tracks: number;
  armor_slot?: string;
}

interface SellConfirm {
  slot: number;
  name: string;
  baseGold: number;
  fixCost: number;
  damageTracks: number;
  effectiveGold: number;
}

interface EquipmentBackpackProps {
  adventurerId: string;
  items: EquipmentBackpackItem[];
  onRefresh: () => void;
}

const INTERNAL_DRAG_TYPE = "application/x-backpack-slot";

export const EquipmentBackpack: React.FC<EquipmentBackpackProps> = ({
  adventurerId,
  items,
  onRefresh,
}) => {
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  // Track whether the active drag originated from inside this backpack
  const [internalDragSlot, setInternalDragSlot] = useState<number | null>(null);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [sellConfirm, setSellConfirm] = useState<SellConfirm | null>(null);
  const [isSelling, setIsSelling] = useState(false);

  const showNotif = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3500);
  };

  const itemBySlot = (slot: number) =>
    items.find((i) => i.slot === slot) ?? null;

  // ── Drag start from inside the backpack ──────────────────────────────────
  const handleRowDragStart = (e: React.DragEvent, slot: number) => {
    setInternalDragSlot(slot);
    e.dataTransfer.setData(INTERNAL_DRAG_TYPE, String(slot));
    // Also set the external JSON so external handlers can still read it
    const item = itemBySlot(slot)!;
    e.dataTransfer.setData(
      "application/json",
      JSON.stringify({ ...item, _backpackSlot: slot }),
    );
    e.dataTransfer.effectAllowed = "move";
  };

  const handleRowDragEnd = () => {
    setInternalDragSlot(null);
    setDragOverSlot(null);
  };

  // ── Drop onto a backpack slot ────────────────────────────────────────────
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
        showNotif("error", "Failed to move item.");
      }
      return;
    }

    // External drop (from Equipment & Armor section)
    if (itemBySlot(targetSlot)) {
      showNotif("error", `Slot ${targetSlot} is already occupied.`);
      return;
    }
    // From a Belt slot: only specific weapons/armor can move over
    const beltId = e.dataTransfer.getData("application/x-belt-item");
    if (beltId) {
      try {
        await post(`/adventurers/${adventurerId}/belt-items/${beltId}/to-equipment`, {
          equipment_slot: targetSlot,
        });
        onRefresh();
      } catch (err) {
        const er = err as { detail?: string; message?: string };
        showNotif("error", er.detail ?? er.message ?? "Failed to move belt item.");
      }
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
      if (data.mods) body.mods = data.mods;
      await post(`/adventurers/${adventurerId}/equipment-backpack`, body);

      if (data._equippedSlot) {
        await del(
          `/adventurers/${adventurerId}/equipment/${encodeURIComponent(data._equippedSlot)}`,
        );
      }

      onRefresh();
    } catch (err) {
      const e = err as { detail?: string };
      showNotif("error", e.detail ?? "Failed to add item to backpack.");
    }
  };

  const handleSell = async () => {
    if (!sellConfirm) return;
    setIsSelling(true);
    try {
      await post<{ gold_earned: number; new_gold: number }>(
        `/adventurers/${adventurerId}/equipment-backpack/${sellConfirm.slot}/sell`,
      );
      setSellConfirm(null);
      showNotif(
        "success",
        `Sold ${sellConfirm.name} for 🪙 ${sellConfirm.effectiveGold} gold!`,
      );
      onRefresh();
    } catch {
      showNotif("error", "Failed to sell item.");
    } finally {
      setIsSelling(false);
    }
  };

  const typeBadge = (cat: string) => {
    if (cat === "weapon") return "W";
    if (cat === "shield") return "S";
    return "A";
  };

  return (
    <div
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
        ⚔️ Equipment Backpack
      </h3>

      {notification && (
        <div
          style={{
            marginBottom: "10px",
            padding: "8px 12px",
            borderRadius: "6px",
            background:
              notification.type === "success"
                ? "rgba(46,125,50,0.1)"
                : "rgba(196,30,58,0.1)",
            color:
              notification.type === "success" ? "#2e7d32" : "var(--health)",
            fontSize: "0.8rem",
            fontWeight: 600,
          }}
        >
          {notification.message}
        </div>
      )}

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
              {[
                "Slot",
                "Item Name",
                "DMG",
                "DEF",
                "GP",
                "Fix",
                "Slot Type",
                "Type",
                "Damage Tracks",
                "",
              ].map((h) => (
                <th
                  key={h}
                  style={{
                    padding: "6px 8px",
                    textAlign: "left",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((slot) => {
              const item = itemBySlot(slot);
              const isOver = dragOverSlot === slot;
              const isDraggingThis = internalDragSlot === slot;
              // During an internal drag, occupied target slots show "Swap" cue
              const showSwap =
                isOver &&
                internalDragSlot !== null &&
                internalDragSlot !== slot &&
                !!item;
              const showDrop = isOver && !showSwap;

              return (
                <tr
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
                    borderTop: "1px solid var(--border-light)",
                    background: isOver
                      ? showSwap
                        ? "rgba(99,102,241,0.08)"
                        : "var(--accent-bg)"
                      : item
                        ? "var(--surface-raised)"
                        : "transparent",
                    outline: isOver
                      ? showSwap
                        ? "2px dashed #6366f1"
                        : "2px dashed var(--accent)"
                      : "none",
                    transition: "background 0.15s",
                    opacity: isDraggingThis ? 0.4 : 1,
                    cursor: item ? "grab" : "default",
                  }}
                >
                  <td
                    style={{
                      padding: "8px",
                      fontFamily: "var(--mono)",
                      color: "var(--text-secondary)",
                      fontWeight: 700,
                    }}
                  >
                    {slot}
                  </td>
                  <td
                    style={{
                      padding: "8px",
                      fontWeight: item ? 600 : 400,
                      color: item ? "var(--text-h)" : "var(--text-secondary)",
                      fontStyle: item ? "normal" : "italic",
                    }}
                  >
                    {item ? item.name : showDrop ? "Drop here" : "— empty —"}
                    {item && <ItemInfo name={item.name} />}
                    {item?.mods_text && (
                      <span
                        style={{
                          marginLeft: "6px",
                          fontSize: "0.65rem",
                          color: "var(--gold)",
                          fontWeight: 700,
                        }}
                      >
                        ({item.mods_text})
                      </span>
                    )}
                    {showSwap && (
                      <span
                        style={{
                          marginLeft: "6px",
                          fontSize: "0.65rem",
                          color: "#6366f1",
                          fontWeight: 700,
                        }}
                      >
                        ↔ Swap
                      </span>
                    )}
                  </td>
                  <td
                    style={{
                      padding: "8px",
                      color: "var(--str-color)",
                      fontFamily: "var(--mono)",
                      fontWeight: 700,
                    }}
                  >
                    {item?.item_category === "weapon"
                      ? `+${item.damage_modifier}`
                      : "—"}
                  </td>
                  <td
                    style={{
                      padding: "8px",
                      color: "var(--dex-color)",
                      fontFamily: "var(--mono)",
                      fontWeight: 700,
                    }}
                  >
                    {item && item.item_category !== "weapon"
                      ? item.as_value
                      : "—"}
                  </td>
                  <td
                    style={{
                      padding: "8px",
                      color: "var(--gold)",
                      fontFamily: "var(--mono)",
                    }}
                  >
                    {item ? item.gold_cost : "—"}
                  </td>
                  <td
                    style={{
                      padding: "8px",
                      color: "var(--text-secondary)",
                      fontFamily: "var(--mono)",
                    }}
                  >
                    {item ? item.fix_cost : "—"}
                  </td>
                  <td
                    style={{
                      padding: "8px",
                      color: "var(--text-secondary)",
                      fontSize: "0.7rem",
                      fontWeight: 600,
                      textTransform: "capitalize",
                    }}
                  >
                    {item?.armor_slot ?? "—"}
                  </td>
                  <td style={{ padding: "8px" }}>
                    {item && (
                      <span
                        style={{
                          padding: "2px 6px",
                          borderRadius: "4px",
                          fontSize: "0.65rem",
                          fontWeight: 700,
                          background:
                            item.item_category === "weapon"
                              ? "var(--str-bg)"
                              : "var(--dex-bg)",
                          color:
                            item.item_category === "weapon"
                              ? "var(--str-color)"
                              : "var(--dex-color)",
                          textTransform: "uppercase",
                        }}
                      >
                        {typeBadge(item.item_category)}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: "8px" }}>
                    {item && (
                      <StarRating
                        totalStars={6}
                        initialShaded={item.damage_tracks}
                        compact
                        color="var(--health)"
                      />
                    )}
                  </td>
                  <td style={{ padding: "8px" }}>
                    {item && (
                      <button
                        onClick={() => {
                          const effective = Math.max(
                            0,
                            item.gold_cost - item.damage_tracks * item.fix_cost,
                          );
                          setSellConfirm({
                            slot: item.slot,
                            name: item.name,
                            baseGold: item.gold_cost,
                            fixCost: item.fix_cost,
                            damageTracks: item.damage_tracks,
                            effectiveGold: effective,
                          });
                        }}
                        style={{
                          padding: "3px 10px",
                          fontSize: "0.65rem",
                          fontWeight: 700,
                          border: "1px solid rgba(184,134,11,0.4)",
                          borderRadius: "4px",
                          background: "rgba(184,134,11,0.08)",
                          color: "var(--gold)",
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          transition: "all 0.15s ease",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background =
                            "rgba(184,134,11,0.18)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background =
                            "rgba(184,134,11,0.08)";
                        }}
                      >
                        🪙 Sell
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p
        style={{
          margin: "12px 0 0",
          fontSize: "0.7rem",
          color: "var(--text-secondary)",
          fontStyle: "italic",
        }}
      >
        Drag items from Equipment &amp; Armor above to store them here, or drag
        rows to reorder. 10 slots available.
      </p>

      {/* Sell confirmation modal */}
      {sellConfirm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => !isSelling && setSellConfirm(null)}
        >
          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "14px",
              padding: "28px 32px",
              maxWidth: "360px",
              width: "90%",
              boxShadow: "var(--shadow-lg)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              style={{
                margin: "0 0 8px",
                fontSize: "1rem",
                color: "var(--text-h)",
              }}
            >
              Sell Item
            </h3>
            <p
              style={{
                margin: "0 0 12px",
                fontSize: "0.9rem",
                color: "var(--text-secondary)",
                lineHeight: 1.5,
              }}
            >
              Sell{" "}
              <strong style={{ color: "var(--text-h)" }}>
                {sellConfirm.name}
              </strong>
              ?
            </p>
            <div
              style={{
                marginBottom: "20px",
                padding: "10px 14px",
                borderRadius: "8px",
                background: "var(--surface-raised)",
                border: "1px solid var(--border-light)",
                fontSize: "0.82rem",
                lineHeight: 1.8,
                color: "var(--text-secondary)",
              }}
            >
              <div>
                Base value:{" "}
                <span style={{ color: "var(--gold)", fontWeight: 700 }}>
                  🪙 {sellConfirm.baseGold}g
                </span>
              </div>
              {sellConfirm.damageTracks > 0 && (
                <div>
                  Damage deduction:{" "}
                  <span style={{ color: "var(--health)", fontWeight: 700 }}>
                    −{sellConfirm.damageTracks} × {sellConfirm.fixCost}g = −
                    {sellConfirm.damageTracks * sellConfirm.fixCost}g
                  </span>
                </div>
              )}
              <div
                style={{
                  borderTop: "1px solid var(--border-light)",
                  marginTop: "4px",
                  paddingTop: "4px",
                }}
              >
                You receive:{" "}
                <strong style={{ color: "var(--gold)", fontSize: "1rem" }}>
                  🪙 {sellConfirm.effectiveGold}g
                </strong>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                gap: "10px",
                justifyContent: "flex-end",
              }}
            >
              <button
                disabled={isSelling}
                onClick={() => setSellConfirm(null)}
                style={{
                  padding: "8px 18px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                  background: "var(--surface-raised)",
                  color: "var(--text)",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontSize: "0.85rem",
                }}
              >
                Cancel
              </button>
              <button
                disabled={isSelling}
                onClick={handleSell}
                style={{
                  padding: "8px 18px",
                  borderRadius: "8px",
                  border: "none",
                  background: isSelling ? "var(--border)" : "var(--gold)",
                  color: "white",
                  fontWeight: 700,
                  cursor: isSelling ? "not-allowed" : "pointer",
                  fontSize: "0.85rem",
                }}
              >
                {isSelling ? "Selling..." : "Confirm Sell"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
