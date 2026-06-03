import React from "react";
import StarRating from "./StarRating";

interface DiseasePoisonPanelProps {
  poisonCount: number;
  diseaseCount: number;
  onPoisonChange?: (value: number) => void;
  onDiseaseChange?: (value: number) => void;
}

export const DiseasePoisonPanel: React.FC<DiseasePoisonPanelProps> = ({
  poisonCount,
  diseaseCount,
  onPoisonChange,
  onDiseaseChange,
}) => {
  return (
    <div
      className="disease-poison-panel"
      style={{
        background: "var(--surface)",
        borderRadius: "12px",
        border: "1px solid var(--border-light)",
        padding: "12px",
        boxShadow: "var(--shadow)",
      }}
    >
      <h3
        style={{
          margin: "0 0 10px",
          fontSize: "0.75rem",
          textTransform: "uppercase",
          letterSpacing: "1px",
          color: "var(--accent)",
          fontWeight: 700,
          borderBottom: "1px solid var(--border-light)",
          paddingBottom: "6px",
        }}
      >
        Disease & Poison Tracks
      </h3>

      <div
        style={{
          display: "flex",
          gap: "8px",
          flexWrap: "nowrap",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: "4px",
            padding: "8px",
            background: "rgba(85, 107, 47, 0.06)",
            border: "1px solid rgba(85, 107, 47, 0.25)",
            borderRadius: "8px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span style={{ fontSize: "1rem", lineHeight: 1 }}>☠️</span>
            <span
              style={{
                fontSize: "0.65rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.3px",
                color: "#556b2f",
              }}
            >
              Poison
            </span>
          </div>
          <StarRating
            totalStars={10}
            initialShaded={poisonCount}
            onChange={onPoisonChange}
            compact
            color="#556b2f"
          />
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: "4px",
            padding: "8px",
            background: "rgba(139, 0, 139, 0.06)",
            border: "1px solid rgba(139, 0, 139, 0.25)",
            borderRadius: "8px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span style={{ fontSize: "1rem", lineHeight: 1 }}>🦠</span>
            <span
              style={{
                fontSize: "0.65rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.3px",
                color: "#8b008b",
              }}
            >
              Disease
            </span>
          </div>
          <StarRating
            totalStars={10}
            initialShaded={diseaseCount}
            onChange={onDiseaseChange}
            compact
            color="#8b008b"
          />
        </div>
      </div>
    </div>
  );
};
