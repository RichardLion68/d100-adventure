import React from "react";
import type { ColorType } from "@/types/map";

const COLOR_BORDER: Record<ColorType, string> = {
  yellow: "#d4a017",
  red: "#c0392b",
  green: "#27ae60",
  blue: "#2980b9",
};

interface TilePreviewModalProps {
  tileNumber: number;
  colorType: ColorType;
  rotation: number;
  onClose: () => void;
}

export const TilePreviewModal: React.FC<TilePreviewModalProps> = ({
  tileNumber,
  colorType,
  rotation,
  onClose,
}) => {
  const previewSize = 360;

  return (
    <div className="tile-preview-overlay" onClick={onClose}>
      <div className="tile-preview-modal" onClick={(e) => e.stopPropagation()}>
        <button className="tile-preview-close" onClick={onClose} title="Close">
          ×
        </button>
        <div
          className="tile-preview-image-wrapper"
          style={{
            width: previewSize,
            height: previewSize,
            border: `3px solid ${COLOR_BORDER[colorType]}`,
            borderRadius: 6,
            overflow: "hidden",
            position: "relative",
            flexShrink: 0,
          }}
        >
          <img
            src={`/tiles/${tileNumber}.png`}
            alt={`Tile ${tileNumber}`}
            style={{
              width: "100%",
              height: "100%",
              display: "block",
              transform: `rotate(${rotation}deg)`,
              transformOrigin: "center",
            }}
          />
        </div>
        <div className="tile-preview-info">
          <span className="tile-preview-number">Tile #{tileNumber}</span>
          <span
            className="tile-preview-color"
            style={{ color: COLOR_BORDER[colorType] }}
          >
            {colorType.charAt(0).toUpperCase() + colorType.slice(1)}
          </span>
          {rotation !== 0 && (
            <span className="tile-preview-rotation">{rotation}° rotated</span>
          )}
        </div>
      </div>
    </div>
  );
};
