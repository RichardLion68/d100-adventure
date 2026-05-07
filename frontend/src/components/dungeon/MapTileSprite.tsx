import type { ColorType } from "@/types/map";

const COLOR_LABELS: Record<ColorType, string> = {
  yellow: "Nothing",
  red: "Encounter",
  green: "Geographic",
  blue: "Objective",
};

const COLOR_BORDER: Record<ColorType, string> = {
  yellow: "#d4a017",
  red: "#c0392b",
  green: "#27ae60",
  blue: "#2980b9",
};

interface MapTileSpriteProps {
  tileNumber: number;
  colorType: ColorType;
  /** Rendered size in px */
  size?: number;
  showLabel?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
}

export const MapTileSprite: React.FC<MapTileSpriteProps> = ({
  tileNumber,
  colorType,
  size = 80,
  showLabel = false,
  className,
  style,
  onClick,
}) => {
  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        overflow: "hidden",
        position: "relative",
        border: `2px solid ${COLOR_BORDER[colorType]}`,
        borderRadius: 3,
        flexShrink: 0,
        cursor: onClick ? "pointer" : undefined,
        ...style,
      }}
      onClick={onClick}
    >
      <img
        src={`/tiles/${tileNumber}.png`}
        alt={`Tile ${tileNumber}`}
        style={{ width: "100%", height: "100%", display: "block" }}
      />
      {showLabel && (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            background: "rgba(0,0,0,0.6)",
            color: "#fff",
            fontSize: 9,
            textAlign: "center",
            padding: "1px 0",
          }}
        >
          {COLOR_LABELS[colorType]}
        </div>
      )}
    </div>
  );
};
