import React, { useState } from "react";

interface BeltItem {
  id: string;
  slot: number;
  item_name: string;
  d10_range: string;
}

interface BeltSectionProps {
  beltItems: BeltItem[];
  adventurerId: string;
}

export const BeltSection: React.FC<BeltSectionProps> = ({
  beltItems,
  adventurerId,
}) => {
  const [itemInput, setItemInput] = useState("");
  const [selectedSlot, setSelectedSlot] = useState(1);
  const [isAdding, setIsAdding] = useState(false);

  const handleAddItem = async () => {
    if (!itemInput.trim()) return;

    setIsAdding(true);
    try {
      const response = await fetch(`/api/adventurers/${adventurerId}/belt-items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          slot: selectedSlot,
          item_name: itemInput,
        }),
      });

      if (response.ok) {
        setItemInput("");
        window.location.reload();
      }
    } catch (error) {
      console.error("Error adding belt item:", error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    try {
      const response = await fetch(
        `/api/adventurers/${adventurerId}/belt-items/${itemId}`,
        {
          method: "DELETE",
        }
      );

      if (response.ok) {
        window.location.reload();
      }
    } catch (error) {
      console.error("Error removing belt item:", error);
    }
  };

  return (
    <div className="belt-section">
      <h3>Belt Slots</h3>
      <table className="belt-table">
        <thead>
          <tr>
            <th>Slot</th>
            <th>D10 Range</th>
            <th>Item</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 5 }).map((_, i) => {
            const slot = i + 1;
            const item = beltItems.find((b) => b.slot === slot);
            const d10Range = [`1-2`, `3-4`, `5-6`, `7-8`, `9-10`][i];

            return (
              <tr key={slot}>
                <td>{slot}</td>
                <td>{d10Range}</td>
                <td>{item?.item_name || "-"}</td>
                <td>
                  {item ? (
                    <button
                      className="remove-btn"
                      onClick={() => handleRemoveItem(item.id)}
                    >
                      Remove
                    </button>
                  ) : (
                    <span>-</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="belt-add-item">
        <h4>Add Item to Belt</h4>
        <div className="belt-form">
          <select
            value={selectedSlot}
            onChange={(e) => setSelectedSlot(parseInt(e.target.value))}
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
          />
          <button
            onClick={handleAddItem}
            disabled={isAdding || !itemInput.trim()}
          >
            {isAdding ? "Adding..." : "Add"}
          </button>
        </div>
      </div>
    </div>
  );
};
