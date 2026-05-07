import React from "react";
import { MapTileSprite } from "./MapTileSprite";
import type { MapArea, ColorType, ExitState } from "@/types/map";

const CELL_SIZE = 80;

const EXIT_COLORS: Record<ExitState, string> = {
  open: "#4ade80",
  wall: "#ef4444",
  door: "#f59e0b",
};

const ExitIndicators: React.FC<{ area: MapArea; isFirstTile: boolean }> = ({
  area,
  isFirstTile,
}) => {
  const exits: Array<{
    dir: "north" | "south" | "east" | "west";
    style: React.CSSProperties;
  }> = [
    { dir: "north", style: { top: 0, left: "35%", width: "30%", height: 4 } },
    {
      dir: "south",
      style: { bottom: 0, left: "35%", width: "30%", height: 4 },
    },
    { dir: "east", style: { right: 0, top: "35%", width: 4, height: "30%" } },
    { dir: "west", style: { left: 0, top: "35%", width: 4, height: "30%" } },
  ];

  return (
    <>
      {exits.map(({ dir, style }) => {
        const state = area[`exit_${dir}` as keyof MapArea] as ExitState;
        return (
          <div
            key={dir}
            style={{
              position: "absolute",
              background: EXIT_COLORS[state],
              borderRadius: 2,
              ...style,
            }}
          />
        );
      })}
      {isFirstTile && <div className="surface-indicator">↑ Surface</div>}
    </>
  );
};

interface DungeonGridProps {
  areas: MapArea[];
  pendingTileNumber: number | null;
  selectedAreaId: number | null;
  onCellClick: (x: number, y: number) => void;
  onAreaClick: (area: MapArea) => void;
}

export const DungeonGrid: React.FC<DungeonGridProps> = ({
  areas,
  pendingTileNumber,
  selectedAreaId,
  onCellClick,
  onAreaClick,
}) => {
  const areaMap = new Map<string, MapArea>();
  for (const area of areas) {
    areaMap.set(`${area.grid_x},${area.grid_y}`, area);
  }

  // The tile with the lowest id is the first/original tile placed — it's the surface entrance
  const firstTileId =
    areas.length > 0 ? Math.min(...areas.map((a) => a.id)) : null;

  const xs = areas.map((a) => a.grid_x);
  const ys = areas.map((a) => a.grid_y);
  const hasAreas = areas.length > 0;
  const minX = hasAreas ? Math.min(...xs) - 1 : -3;
  const maxX = hasAreas ? Math.max(...xs) + 1 : 3;
  const minY = hasAreas ? Math.min(...ys) - 1 : -3;
  const maxY = hasAreas ? Math.max(...ys) + 1 : 3;

  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;

  return (
    <div className="dungeon-grid-wrapper">
      <div
        className="dungeon-grid"
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, ${CELL_SIZE}px)`,
          gridTemplateRows: `repeat(${rows}, ${CELL_SIZE}px)`,
          gap: 2,
        }}
      >
        {Array.from({ length: rows }, (_, row) =>
          Array.from({ length: cols }, (_, col) => {
            const gx = minX + col;
            const gy = minY + row;
            const area = areaMap.get(`${gx},${gy}`);
            const isSelected = area?.id === selectedAreaId;
            const isPending = pendingTileNumber !== null && !area;

            if (area) {
              return (
                <div
                  key={`${gx},${gy}`}
                  className={`grid-cell occupied ${isSelected ? "selected" : ""} ${area.is_current_location ? "current-loc" : ""}`}
                  style={{ position: "relative", cursor: "pointer" }}
                  onClick={() => onAreaClick(area)}
                  title={`Tile #${area.tile_number} — ${area.color_type} (${gx},${gy})`}
                >
                  <MapTileSprite
                    tileNumber={area.tile_number}
                    colorType={area.color_type as ColorType}
                    size={CELL_SIZE}
                    style={{
                      transform: `rotate(${area.rotation}deg)`,
                      transformOrigin: "center",
                    }}
                  />
                  <ExitIndicators
                    area={area}
                    isFirstTile={area.id === firstTileId}
                  />
                  {area.is_current_location && (
                    <div className="badge badge-current">★</div>
                  )}
                  {area.is_searched && (
                    <div className="badge badge-searched">S</div>
                  )}
                  {area.encounter_ref && (
                    <div
                      className="badge badge-encounter"
                      title={area.encounter_ref}
                    >
                      E{area.encounter_escaped ? "✓" : ""}
                    </div>
                  )}
                  {area.feature_ref && (
                    <div
                      className="badge badge-feature"
                      title={area.feature_ref}
                    >
                      G{area.feature_used ? "✓" : ""}
                    </div>
                  )}
                  {isSelected && <div className="selected-ring" />}
                </div>
              );
            }

            return (
              <div
                key={`${gx},${gy}`}
                className={`grid-cell empty ${isPending ? "pending-drop" : ""}`}
                onClick={() => onCellClick(gx, gy)}
                title={
                  isPending
                    ? `Place tile here (${gx},${gy})`
                    : `Empty (${gx},${gy})`
                }
              />
            );
          }),
        )}
      </div>
    </div>
  );
};
