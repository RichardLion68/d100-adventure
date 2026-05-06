import React, { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { mapAreasApi, mapDoorsApi } from "@/api/maps";
import { MapTileSprite } from "./MapTileSprite";
import type { MapArea, ExitState, ColorType } from "@/types/map";

type Direction = "north" | "south" | "east" | "west";

const EXIT_CYCLE: ExitState[] = ["open", "wall", "door"];
const EXIT_LABELS: Record<ExitState, string> = { open: "Open", wall: "Wall", door: "Door" };
const EXIT_ICONS: Record<ExitState, string>  = { open: "↔",   wall: "█",    door: "🚪"  };
const DIRECTIONS: Direction[] = ["north", "south", "east", "west"];
const DIR_ARROWS: Record<Direction, string> = { north: "↑", south: "↓", east: "→", west: "←" };

interface AreaDetailPanelProps {
  area: MapArea;
  mapId: number;
  onClose: () => void;
}

export const AreaDetailPanel: React.FC<AreaDetailPanelProps> = ({ area, mapId, onClose }) => {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState(area.notes ?? "");
  const [encounterRef, setEncounterRef] = useState(area.encounter_ref ?? "");
  const [featureRef, setFeatureRef] = useState(area.feature_ref ?? "");
  const [doorRef, setDoorRef] = useState("");

  useEffect(() => {
    setNotes(area.notes ?? "");
    setEncounterRef(area.encounter_ref ?? "");
    setFeatureRef(area.feature_ref ?? "");
  }, [area]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["dungeon-map", mapId] });

  const updateMutation = useMutation({
    mutationFn: (body: Parameters<typeof mapAreasApi.update>[2]) =>
      mapAreasApi.update(mapId, area.id, body),
    onSuccess: invalidate,
  });

  const removeMutation = useMutation({
    mutationFn: () => mapAreasApi.remove(mapId, area.id),
    onSuccess: () => { invalidate(); onClose(); },
  });

  const addDoorMutation = useMutation({
    mutationFn: (direction: Direction) =>
      mapDoorsApi.add(mapId, area.id, { direction, door_ref: doorRef || undefined }),
    onSuccess: invalidate,
  });

  const toggleDoorMutation = useMutation({
    mutationFn: ({ doorId, isOpened }: { doorId: number; isOpened: boolean }) =>
      mapDoorsApi.update(mapId, area.id, doorId, { is_opened: isOpened }),
    onSuccess: invalidate,
  });

  const removeDoorMutation = useMutation({
    mutationFn: (doorId: number) => mapDoorsApi.remove(mapId, area.id, doorId),
    onSuccess: invalidate,
  });

  const cycleExit = (dir: Direction) => {
    const current = area[`exit_${dir}` as keyof MapArea] as ExitState;
    const next = EXIT_CYCLE[(EXIT_CYCLE.indexOf(current) + 1) % EXIT_CYCLE.length];
    const field = `exit_${dir}` as "exit_north" | "exit_south" | "exit_east" | "exit_west";

    if (next === "door" && !area.doors.find((d) => d.direction === dir)) {
      addDoorMutation.mutate(dir);
    } else if (next !== "door") {
      const existingDoor = area.doors.find((d) => d.direction === dir);
      if (existingDoor) removeDoorMutation.mutate(existingDoor.id);
      updateMutation.mutate({ [field]: next });
    } else {
      updateMutation.mutate({ [field]: next });
    }
  };

  const rotations = [0, 90, 180, 270] as const;

  return (
    <div className="area-detail-panel">
      <div className="area-detail-header">
        <div className="area-detail-title">
          <MapTileSprite tileNumber={area.tile_number} colorType={area.color_type as ColorType} size={48} />
          <div>
            <div className="area-tile-number">Tile #{area.tile_number}</div>
            <div className="area-position">({area.grid_x}, {area.grid_y})</div>
          </div>
        </div>
        <button className="panel-close-btn" onClick={onClose}>×</button>
      </div>

      <div className="area-quick-actions">
        <button
          className={`quick-toggle ${area.is_current_location ? "active" : ""}`}
          onClick={() => updateMutation.mutate({ is_current_location: !area.is_current_location })}
        >
          {area.is_current_location ? "★ Here" : "☆ Set as Current"}
        </button>
        <button
          className={`quick-toggle ${area.is_searched ? "active" : ""}`}
          onClick={() => updateMutation.mutate({ is_searched: !area.is_searched })}
        >
          {area.is_searched ? "S Searched" : "Search Area"}
        </button>
      </div>

      <div className="area-section">
        <div className="area-section-label">Rotation</div>
        <div className="rotation-options">
          {rotations.map((r) => (
            <button
              key={r}
              className={`rotation-btn ${area.rotation === r ? "active" : ""}`}
              onClick={() => updateMutation.mutate({ rotation: r })}
            >
              {r}°
            </button>
          ))}
        </div>
      </div>

      <div className="area-section">
        <div className="area-section-label">Exits — tap to cycle Open → Wall → Door</div>
        <div className="exits-grid">
          {DIRECTIONS.map((dir) => {
            const state = area[`exit_${dir}` as keyof MapArea] as ExitState;
            const doorRecord = area.doors.find((d) => d.direction === dir);
            return (
              <div key={dir} className="exit-row">
                <button
                  className={`exit-btn exit-${state}`}
                  onClick={() => cycleExit(dir)}
                  title={`${dir}: ${EXIT_LABELS[state]} — click to cycle`}
                >
                  <span className="exit-dir-arrow">{DIR_ARROWS[dir]}</span>
                  <span className="exit-icon">{EXIT_ICONS[state]}</span>
                  <span className="exit-label">{EXIT_LABELS[state]}</span>
                </button>
                {state === "door" && doorRecord && (
                  <div className="door-detail">
                    <span className={`door-status ${doorRecord.is_opened ? "opened" : "closed"}`}>
                      {doorRecord.is_opened ? "Opened" : "Closed"}
                    </span>
                    <button
                      className="door-toggle-btn"
                      onClick={() => toggleDoorMutation.mutate({ doorId: doorRecord.id, isOpened: !doorRecord.is_opened })}
                    >
                      {doorRecord.is_opened ? "Close" : "Open"}
                    </button>
                    {doorRecord.door_ref && <span className="door-ref">{doorRecord.door_ref}</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="door-ref-input">
          <input
            type="text"
            placeholder="Door code (e.g. L1, TL1) — optional"
            value={doorRef}
            onChange={(e) => setDoorRef(e.target.value)}
          />
        </div>
      </div>

      <div className="area-section">
        <div className="area-section-label">Encounter</div>
        <div className="area-input-row">
          <input type="text" placeholder="e.g. E58 Imps" value={encounterRef} onChange={(e) => setEncounterRef(e.target.value)} />
          <button onClick={() => updateMutation.mutate({ encounter_ref: encounterRef || null })}>Save</button>
        </div>
        {area.encounter_ref && (
          <label className="area-checkbox">
            <input
              type="checkbox"
              checked={area.encounter_escaped ?? false}
              onChange={(e) => updateMutation.mutate({ encounter_escaped: e.target.checked })}
            />
            Escaped (E)
          </label>
        )}
      </div>

      <div className="area-section">
        <div className="area-section-label">Geographic Feature</div>
        <div className="area-input-row">
          <input type="text" placeholder="e.g. G78 Shrine" value={featureRef} onChange={(e) => setFeatureRef(e.target.value)} />
          <button onClick={() => updateMutation.mutate({ feature_ref: featureRef || null })}>Save</button>
        </div>
        {area.feature_ref && (
          <label className="area-checkbox">
            <input
              type="checkbox"
              checked={area.feature_used ?? false}
              onChange={(e) => updateMutation.mutate({ feature_used: e.target.checked })}
            />
            Used (✓)
          </label>
        )}
      </div>

      <div className="area-section">
        <div className="area-section-label">Notes</div>
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Free notes for this area…" />
        <button onClick={() => updateMutation.mutate({ notes: notes || null })}>Save Notes</button>
      </div>

      <div className="area-section area-danger">
        <button
          className="remove-tile-btn"
          onClick={() => { if (confirm("Remove this tile from the map?")) removeMutation.mutate(); }}
        >
          Remove Tile
        </button>
      </div>
    </div>
  );
};
