import React from "react";

interface BeltItem {
  id: string;
  slot: number;
  item_name: string;
  d10_range: string;
}

interface QuickBeltSlotsProps {
  beltItems: BeltItem[];
}

export const QuickBeltSlots: React.FC<QuickBeltSlotsProps> = ({ beltItems }) => {
  return (
    <div className="gameplay-panel belt-panel">
      <h3>Belt Slots</h3>
      <div className="belt-list">
        {Array.from({ length: 5 }).map((_, i) => {
          const slot = i + 1;
          const item = beltItems.find((b) => b.slot === slot);
          const d10Range = [`1-2`, `3-4`, `5-6`, `7-8`, `9-10`][i];

          return (
            <div key={slot} className="belt-row">
              <span className="belt-slot">{slot}</span>
              <span className="belt-range">{d10Range}</span>
              <span className="belt-item">{item?.item_name || "-"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
