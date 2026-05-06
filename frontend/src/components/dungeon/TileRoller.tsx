import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { mapTilesApi } from "@/api/maps";
import { MapTileSprite } from "./MapTileSprite";
import type { ColorType, MapTile } from "@/types/map";

const COLOR_INFO: Record<ColorType, { label: string; description: string; bg: string }> = {
  yellow: { label: "Yellow — Nothing",    description: "Area is clear. No encounter or feature.", bg: "#fef3c7" },
  red:    { label: "Red — Encounter",     description: "Roll on the Encounter table.",            bg: "#fee2e2" },
  green:  { label: "Green — Geographic",  description: "Roll on the Geographic Feature table.",   bg: "#dcfce7" },
  blue:   { label: "Blue — Objective",    description: "See your Quest — objective area found.",  bg: "#dbeafe" },
};

interface TileRollerProps {
  onSelectTile: (tile: MapTile) => void;
}

export const TileRoller: React.FC<TileRollerProps> = ({ onSelectTile }) => {
  const [inputValue, setInputValue] = useState("");
  const [rolledNumber, setRolledNumber] = useState<number | null>(null);

  const { data: tile, isLoading } = useQuery({
    queryKey: ["map-tile", rolledNumber],
    queryFn: () => mapTilesApi.get(rolledNumber!),
    enabled: rolledNumber !== null,
  });

  const rollRandom = () => {
    const n = Math.floor(Math.random() * 100) + 1;
    setRolledNumber(n);
    setInputValue(String(n));
  };

  const applyManual = () => {
    const n = parseInt(inputValue, 10);
    if (n >= 1 && n <= 100) setRolledNumber(n);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") applyManual();
  };

  const info = tile ? COLOR_INFO[tile.color_type as ColorType] : null;

  return (
    <div className="tile-roller">
      <div className="tile-roller-header">
        <h3>Roll Map Tile</h3>
      </div>

      <div className="tile-roller-controls">
        <button className="roll-btn" onClick={rollRandom}>
          Roll D100
        </button>
        <div className="manual-input">
          <input
            type="number"
            min={1}
            max={100}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="1–100"
          />
          <button onClick={applyManual}>Look up</button>
        </div>
      </div>

      {isLoading && <div className="tile-roller-loading">Loading…</div>}

      {tile && info && (
        <div className="tile-roller-result" style={{ background: info.bg }}>
          <div className="tile-result-top">
            <MapTileSprite
              tileNumber={tile.tile_number}
              colorType={tile.color_type as ColorType}
              size={96}
            />
            <div className="tile-result-info">
              <div className="tile-number">Tile #{tile.tile_number}</div>
              <div className="tile-color-label">{info.label}</div>
              <div className="tile-description">{info.description}</div>
            </div>
          </div>
          <button className="place-btn" onClick={() => onSelectTile(tile)}>
            Place on Map
          </button>
        </div>
      )}
    </div>
  );
};
