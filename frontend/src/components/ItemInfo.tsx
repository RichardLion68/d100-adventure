import React from "react";
import InfoTooltip from "./InfoTooltip";
import { itemInfo } from "../local/itemInfo";

/** An (i) icon that opens the item's description, benefits and value. */
const ItemInfo: React.FC<{ name: string }> = ({ name }) => {
  const info = itemInfo(name);
  return (
    <InfoTooltip
      title={name}
      size="small"
      info={
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", textAlign: "left" }}>
          {info.kind && <div style={{ fontWeight: 700 }}>{info.kind}</div>}
          {info.description && <div style={{ whiteSpace: "pre-line" }}>{info.description}</div>}
          {info.benefits.length > 0 && (
            <div>
              <div style={{ fontWeight: 700 }}>Benefits</div>
              <ul style={{ margin: "2px 0 0 18px", padding: 0 }}>
                {info.benefits.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          )}
          {info.facts.map((f, i) => (
            <div key={i} style={{ fontSize: "0.85em", opacity: 0.8 }}>
              {f}
            </div>
          ))}
        </div>
      }
    />
  );
};

export default ItemInfo;
